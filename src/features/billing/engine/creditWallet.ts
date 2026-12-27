import type {
  BillingErrorCode,
  CreditGrantRecord,
  CreditLedgerEntry,
  CreditReservationRecord,
  CreditType,
} from "@/features/billing/types";
import { uid } from "@/utils/misc";

export class AtomicCreditWallet {
  private grants: CreditGrantRecord[] = [];
  private ledger: CreditLedgerEntry[] = [];
  private reservations = new Map<string, CreditReservationRecord>();
  private ledgerOpIndex = new Set<string>();

  public listGrants(workspaceId?: string): CreditGrantRecord[] {
    return workspaceId ? this.grants.filter((g) => g.workspaceId === workspaceId) : [...this.grants];
  }

  public listLedger(workspaceId?: string): CreditLedgerEntry[] {
    const rows = workspaceId ? this.ledger.filter((e) => e.workspaceId === workspaceId) : [...this.ledger];
    return [...rows].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public listReservations(workspaceId?: string): CreditReservationRecord[] {
    const all = Array.from(this.reservations.values());
    return workspaceId ? all.filter((r) => r.workspaceId === workspaceId) : all;
  }

  public getBalanceSummary(
    workspaceId: string,
    creditType: CreditType,
    nowMs = Date.now(),
  ): {
    available: number;
    reserved: number;
    grantedIncluded: number;
    grantedPurchased: number;
    grantedPromotional: number;
    expiringSoon: number;
  } {
    let activeGrantsTotal = 0;
    let grantedIncluded = 0;
    let grantedPurchased = 0;
    let grantedPromotional = 0;
    let expiringSoon = 0;
    const sevenDaysMs = 7 * 86400 * 1000;

    for (const g of this.grants) {
      if (g.workspaceId !== workspaceId || g.creditType !== creditType) continue;
      const expMs = g.expiresAt ? new Date(g.expiresAt).getTime() : null;
      if (expMs !== null && expMs <= nowMs) continue;
      activeGrantsTotal += g.grantedAmount;
      if (g.sourceType === "topup_purchase") grantedPurchased += g.grantedAmount;
      else if (g.sourceType === "free_monthly" || g.sourceType === "paid_subscription") grantedIncluded += g.grantedAmount;
      else grantedPromotional += g.grantedAmount;

      if (expMs !== null && expMs - nowMs <= sevenDaysMs) {
        expiringSoon += g.remainingAmount;
      }
    }

    let delta = 0;
    for (const entry of this.ledger) {
      if (entry.workspaceId !== workspaceId || entry.creditType !== creditType) continue;
      if (entry.transactionType === "grant") continue;
      delta += entry.quantity;
    }

    let reserved = 0;
    for (const r of this.reservations.values()) {
      if (r.workspaceId === workspaceId && r.creditType === creditType && r.status === "reserved") {
        reserved += r.reservedAmount;
      }
    }

    const available = Math.max(0, activeGrantsTotal + delta);
    return {
      available,
      reserved,
      grantedIncluded,
      grantedPurchased,
      grantedPromotional,
      expiringSoon,
    };
  }

  public grantCredits(params: {
    workspaceId: string;
    creditType: CreditType;
    amount: number;
    sourceType: CreditGrantRecord["sourceType"];
    sourceReference: string;
    operationId: string;
    expiresAt?: string | null;
    actorUserId?: string;
  }): { ok: true; grant: CreditGrantRecord; deduplicated: boolean } {
    const qty = Math.max(0, Math.trunc(params.amount));
    const existing = this.grants.find(
      (g) =>
        g.workspaceId === params.workspaceId &&
        g.creditType === params.creditType &&
        g.sourceType === params.sourceType &&
        g.sourceReference === params.sourceReference,
    );
    if (existing) {
      return { ok: true, grant: existing, deduplicated: true };
    }

    const nowIso = new Date().toISOString();
    const grant: CreditGrantRecord = {
      id: uid("grt"),
      workspaceId: params.workspaceId,
      creditType: params.creditType,
      sourceType: params.sourceType,
      sourceReference: params.sourceReference,
      grantedAmount: qty,
      remainingAmount: qty,
      expiresAt: params.expiresAt ?? null,
      createdAt: nowIso,
    };
    this.grants.push(grant);

    this.appendLedger({
      workspaceId: params.workspaceId,
      creditType: params.creditType,
      grantId: grant.id,
      transactionType: "grant",
      quantity: qty,
      operationId: params.operationId,
      sourceReference: params.sourceReference,
      actorUserId: params.actorUserId,
    });

    return { ok: true, grant, deduplicated: false };
  }

  public reserveCredits(params: {
    workspaceId: string;
    creditType: CreditType;
    amount: number;
    operationId: string;
    ttlSeconds?: number;
  }):
    | { ok: true; reservation: CreditReservationRecord; remainingAvailable: number; deduplicated: boolean }
    | { ok: false; errorCode: BillingErrorCode; message: string; available: number } {
    const qty = Math.trunc(params.amount);
    if (qty <= 0) {
      return { ok: false, errorCode: "INVALID_PRICE", message: "Reservation amount must be > 0.", available: 0 };
    }

    const resKey = `${params.workspaceId}:${params.creditType}:${params.operationId}`;
    const existing = this.reservations.get(resKey);
    if (existing) {
      const bal = this.getBalanceSummary(params.workspaceId, params.creditType).available;
      return { ok: true, reservation: existing, remainingAvailable: bal, deduplicated: true };
    }

    const summary = this.getBalanceSummary(params.workspaceId, params.creditType);
    if (summary.available < qty) {
      return {
        ok: false,
        errorCode: "INSUFFICIENT_CREDITS",
        message: `Insufficient ${params.creditType} credits: requested ${qty}, available ${summary.available}.`,
        available: summary.available,
      };
    }

    const now = Date.now();
    const ttlMs = Math.max(30, params.ttlSeconds ?? 900) * 1000;
    const reservation: CreditReservationRecord = {
      id: uid("res"),
      workspaceId: params.workspaceId,
      creditType: params.creditType,
      operationId: params.operationId,
      reservedAmount: qty,
      settledAmount: 0,
      status: "reserved",
      expiresAt: new Date(now + ttlMs).toISOString(),
      createdAt: new Date(now).toISOString(),
    };

    this.reservations.set(resKey, reservation);
    this.appendLedger({
      workspaceId: params.workspaceId,
      creditType: params.creditType,
      transactionType: "reservation",
      quantity: -qty,
      operationId: params.operationId,
      sourceReference: reservation.id,
    });

    return {
      ok: true,
      reservation,
      remainingAvailable: summary.available - qty,
      deduplicated: false,
    };
  }

  public settleReservation(params: {
    workspaceId: string;
    creditType: CreditType;
    operationId: string;
    actualConsumed: number;
  }): { ok: boolean; settledAmount: number; releasedAmount: number; finalBalance: number } {
    const resKey = `${params.workspaceId}:${params.creditType}:${params.operationId}`;
    const res = this.reservations.get(resKey);
    if (!res) {
      const bal = this.getBalanceSummary(params.workspaceId, params.creditType).available;
      return { ok: false, settledAmount: 0, releasedAmount: 0, finalBalance: bal };
    }
    if (res.status !== "reserved") {
      const bal = this.getBalanceSummary(params.workspaceId, params.creditType).available;
      return { ok: true, settledAmount: res.settledAmount, releasedAmount: 0, finalBalance: bal };
    }

    const actual = Math.min(res.reservedAmount, Math.max(0, Math.trunc(params.actualConsumed)));
    const released = res.reservedAmount - actual;

    res.status = "settled";
    res.settledAmount = actual;

    // Settlement is 0 net ledger change against already-deducted reservation; unused difference returns via `release`!
    this.appendLedger({
      workspaceId: params.workspaceId,
      creditType: params.creditType,
      transactionType: "settlement",
      quantity: 0,
      operationId: `${params.operationId}:settle`,
      sourceReference: `settled:${actual}/${res.reservedAmount}`,
    });

    if (released > 0) {
      this.appendLedger({
        workspaceId: params.workspaceId,
        creditType: params.creditType,
        transactionType: "release",
        quantity: released,
        operationId: `${params.operationId}:release`,
        sourceReference: res.id,
      });
    }

    // Consume from active grants in deterministic expiry-first order
    let remainingToConsume = actual;
    const orderedGrants = this.grants
      .filter((g) => g.workspaceId === params.workspaceId && g.creditType === params.creditType && g.remainingAmount > 0)
      .sort((a, b) => {
        if (!a.expiresAt && !b.expiresAt) return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        if (!a.expiresAt) return 1;
        if (!b.expiresAt) return -1;
        return new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime();
      });

    for (const g of orderedGrants) {
      if (remainingToConsume <= 0) break;
      const take = Math.min(g.remainingAmount, remainingToConsume);
      g.remainingAmount -= take;
      remainingToConsume -= take;
    }

    const finalBalance = this.getBalanceSummary(params.workspaceId, params.creditType).available;
    return { ok: true, settledAmount: actual, releasedAmount: released, finalBalance };
  }

  public releaseReservation(params: {
    workspaceId: string;
    creditType: CreditType;
    operationId: string;
    reason?: string;
  }): { ok: boolean; releasedAmount: number; finalBalance: number } {
    const resKey = `${params.workspaceId}:${params.creditType}:${params.operationId}`;
    const res = this.reservations.get(resKey);
    if (!res || res.status !== "reserved") {
      const bal = this.getBalanceSummary(params.workspaceId, params.creditType).available;
      return { ok: false, releasedAmount: 0, finalBalance: bal };
    }
    res.status = "released";
    this.appendLedger({
      workspaceId: params.workspaceId,
      creditType: params.creditType,
      transactionType: "release",
      quantity: res.reservedAmount,
      operationId: `${params.operationId}:abort`,
      sourceReference: params.reason ?? "operation_aborted",
    });
    const finalBalance = this.getBalanceSummary(params.workspaceId, params.creditType).available;
    return { ok: true, releasedAmount: res.reservedAmount, finalBalance };
  }

  public recordAdjustmentOrReversal(params: {
    workspaceId: string;
    creditType: CreditType;
    deltaAmount: number;
    transactionType: "adjustment" | "reversal";
    operationId: string;
    sourceReference: string;
    actorUserId: string;
  }): { ok: true; newBalance: number } {
    const qty = Math.trunc(params.deltaAmount);
    if (qty > 0) {
      this.grantCredits({
        workspaceId: params.workspaceId,
        creditType: params.creditType,
        amount: qty,
        sourceType: "admin_adjustment",
        sourceReference: params.sourceReference,
        operationId: params.operationId,
        actorUserId: params.actorUserId,
      });
    } else if (qty < 0) {
      this.appendLedger({
        workspaceId: params.workspaceId,
        creditType: params.creditType,
        transactionType: params.transactionType,
        quantity: qty,
        operationId: params.operationId,
        sourceReference: params.sourceReference,
        actorUserId: params.actorUserId,
      });
    }
    return { ok: true, newBalance: this.getBalanceSummary(params.workspaceId, params.creditType).available };
  }

  private appendLedger(entry: Omit<CreditLedgerEntry, "id" | "createdAt">): void {
    const uniqueKey = `${entry.workspaceId}:${entry.creditType}:${entry.transactionType}:${entry.operationId}`;
    if (this.ledgerOpIndex.has(uniqueKey)) return;
    this.ledgerOpIndex.add(uniqueKey);
    this.ledger.push({
      ...entry,
      id: uid("led"),
      createdAt: new Date().toISOString(),
    });
  }
}
