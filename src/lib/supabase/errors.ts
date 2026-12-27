import type { AppErrorCode } from "@/types/cloud";

export class CloudError extends Error {
  readonly code: AppErrorCode;
  readonly retryable: boolean;
  readonly status?: number;
  readonly serverRevision?: number;

  constructor(
    code: AppErrorCode,
    message: string,
    opts?: { retryable?: boolean; status?: number; serverRevision?: number },
  ) {
    super(message);
    this.name = "CloudError";
    this.code = code;
    this.retryable = opts?.retryable ?? false;
    this.status = opts?.status;
    this.serverRevision = opts?.serverRevision;
  }
}

const KNOWN_CODES: Set<string> = new Set<AppErrorCode>([
  "AUTH_REQUIRED",
  "SESSION_EXPIRED",
  "EMAIL_NOT_VERIFIED",
  "PROFILE_NOT_FOUND",
  "WORKSPACE_NOT_FOUND",
  "WORKSPACE_ACCESS_DENIED",
  "PROJECT_NOT_FOUND",
  "PROJECT_ACCESS_DENIED",
  "DOCUMENT_INVALID",
  "SCHEMA_UNSUPPORTED",
  "REVISION_CONFLICT",
  "CLOUD_SAVE_FAILED",
  "NETWORK_OFFLINE",
  "STORAGE_UPLOAD_FAILED",
  "STORAGE_QUOTA_EXCEEDED",
  "INVITATION_EXPIRED",
  "INVITATION_INVALID",
  "INVITATION_REVOKED",
  "OPERATION_ALREADY_APPLIED",
]);

export function isRetryableErrorCode(code: AppErrorCode): boolean {
  return code === "NETWORK_OFFLINE" || code === "CLOUD_SAVE_FAILED" || code === "STORAGE_UPLOAD_FAILED";
}

export function mapSupabaseError(err: unknown, fallbackMessage = "Cloud operation failed."): CloudError {
  if (err instanceof CloudError) return err;

  const raw = err as { code?: string; message?: string; status?: number } | null;
  const msg = (raw?.message ?? "").toLowerCase();
  const code = (raw?.code ?? "").toUpperCase();

  if (KNOWN_CODES.has(code)) {
    const typed = code as AppErrorCode;
    return new CloudError(typed, raw?.message || fallbackMessage, {
      retryable: isRetryableErrorCode(typed),
      status: raw?.status,
    });
  }

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return new CloudError("NETWORK_OFFLINE", "You appear to be offline. Changes remain safe on this device.", {
      retryable: true,
    });
  }

  if (msg.includes("failed to fetch") || msg.includes("network") || msg.includes("timeout")) {
    return new CloudError("NETWORK_OFFLINE", "Network unreachable. Will retry automatically once connected.", {
      retryable: true,
    });
  }
  if (msg.includes("jwt") || msg.includes("refresh_token") || msg.includes("session") || raw?.status === 401) {
    return new CloudError("SESSION_EXPIRED", "Your session expired. Sign in again to continue syncing.", {
      status: 401,
    });
  }
  if (msg.includes("email not confirmed")) {
    return new CloudError("EMAIL_NOT_VERIFIED", "Please verify your email address before continuing.");
  }
  if (msg.includes("revision_conflict")) {
    return new CloudError("REVISION_CONFLICT", "Another session saved a newer cloud revision of this project.");
  }
  if (msg.includes("row-level security") || msg.includes("permission denied") || raw?.status === 403 || code === "42501") {
    return new CloudError("PROJECT_ACCESS_DENIED", "You do not have permission to perform this action.", {
      status: 403,
    });
  }
  if (msg.includes("quota") || msg.includes("payload too large") || raw?.status === 413) {
    return new CloudError("STORAGE_QUOTA_EXCEEDED", "Storage or document size limit exceeded.");
  }
  if (code === "PGRST116" || msg.includes("not found")) {
    return new CloudError("PROJECT_NOT_FOUND", "Requested cloud record was not found.");
  }

  return new CloudError("CLOUD_SAVE_FAILED", fallbackMessage, { retryable: true, status: raw?.status });
}
