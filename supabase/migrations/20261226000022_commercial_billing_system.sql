-- 022_commercial_billing_system.sql
-- Phase 10 Commercial SaaS, Subscription, Credit Ledger, Entitlements, Webhooks, Refunds, Coupons, Referrals & Super Admin Infrastructure
-- All monetary amounts stored in integer minor units (paise for INR, cents for USD). No floating-point currency columns.

-- 1. Platform Administration Memberships (strictly separate from customer workspace ownership)
CREATE TABLE IF NOT EXISTS public.platform_admin_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  admin_role text NOT NULL CHECK (admin_role IN ('PLATFORM_OWNER', 'SUPER_ADMIN', 'BILLING_ADMIN', 'SUPPORT_ADMIN', 'OPERATIONS_ADMIN', 'ANALYST')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'revoked')),
  granted_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.platform_admin_memberships ENABLE ROW LEVEL SECURITY;
CREATE POLICY platform_admin_self_read ON public.platform_admin_memberships FOR SELECT TO authenticated
USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION app.is_platform_admin(p_roles text[] DEFAULT NULL)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_admin_memberships pam
    WHERE pam.user_id = auth.uid()
      AND pam.status = 'active'
      AND (p_roles IS NULL OR pam.admin_role = ANY(p_roles))
  );
$$;

-- 2. Billing Customers & Provider Mappings
CREATE TABLE IF NOT EXISTS public.billing_customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE CASCADE,
  billing_email text NOT NULL,
  billing_name text NOT NULL,
  business_name text NULL,
  billing_address jsonb NOT NULL DEFAULT '{}'::jsonb,
  tax_identifier_reference text NULL,
  preferred_currency text NOT NULL DEFAULT 'INR' CHECK (preferred_currency IN ('INR', 'USD')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.billing_customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY billing_customers_select ON public.billing_customers FOR SELECT TO authenticated
USING (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin']) OR app.is_platform_admin(ARRAY['PLATFORM_OWNER', 'SUPER_ADMIN', 'BILLING_ADMIN', 'SUPPORT_ADMIN', 'ANALYST']));

CREATE TABLE IF NOT EXISTS public.billing_provider_customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  billing_customer_id uuid NOT NULL REFERENCES public.billing_customers(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('razorpay', 'stripe', 'test-fixture')),
  provider_customer_id text NOT NULL,
  environment text NOT NULL CHECK (environment IN ('test', 'live')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (billing_customer_id, provider, environment)
);

ALTER TABLE public.billing_provider_customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY billing_provider_cust_admin ON public.billing_provider_customers FOR SELECT TO authenticated
USING (app.is_platform_admin(ARRAY['PLATFORM_OWNER', 'SUPER_ADMIN', 'BILLING_ADMIN']));

-- 3. Product Catalog, Versioned Plans & Regional Prices
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'archived')),
  visibility text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'hidden', 'enterprise_only')),
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY plans_public_select ON public.subscription_plans FOR SELECT TO authenticated
USING (visibility = 'public' OR app.is_platform_admin(NULL));

CREATE TABLE IF NOT EXISTS public.subscription_plan_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES public.subscription_plans(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version >= 1),
  entitlement_configuration jsonb NOT NULL,
  effective_from timestamptz NOT NULL DEFAULT timezone('utc', now()),
  effective_until timestamptz NULL,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  UNIQUE (plan_id, version)
);

ALTER TABLE public.subscription_plan_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY plan_versions_read ON public.subscription_plan_versions FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.subscription_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_version_id uuid NOT NULL REFERENCES public.subscription_plan_versions(id) ON DELETE CASCADE,
  currency text NOT NULL CHECK (currency IN ('INR', 'USD')),
  amount_minor integer NOT NULL CHECK (amount_minor >= 0),
  billing_interval text NOT NULL CHECK (billing_interval IN ('month', 'year', 'custom')),
  provider text NOT NULL CHECK (provider IN ('razorpay', 'stripe', 'test-fixture')),
  provider_price_id text NULL,
  environment text NOT NULL CHECK (environment IN ('test', 'live')),
  active boolean NOT NULL DEFAULT true
);

ALTER TABLE public.subscription_prices ENABLE ROW LEVEL SECURITY;
CREATE POLICY subscription_prices_read ON public.subscription_prices FOR SELECT TO authenticated USING (active = true OR app.is_platform_admin(NULL));

-- 4. Workspace Subscriptions & Lifecycle History
CREATE TABLE IF NOT EXISTS public.workspace_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  billing_customer_id uuid NOT NULL REFERENCES public.billing_customers(id) ON DELETE RESTRICT,
  plan_version_id uuid NOT NULL REFERENCES public.subscription_plan_versions(id) ON DELETE RESTRICT,
  provider text NOT NULL CHECK (provider IN ('razorpay', 'stripe', 'test-fixture', 'free')),
  provider_subscription_id text NULL,
  environment text NOT NULL DEFAULT 'test' CHECK (environment IN ('test', 'live')),
  status text NOT NULL CHECK (status IN ('free', 'pending', 'trialing', 'active', 'past_due', 'grace_period', 'paused', 'cancellation_scheduled', 'cancelled', 'expired', 'unpaid')),
  provider_status text NULL,
  billing_interval text NOT NULL DEFAULT 'month' CHECK (billing_interval IN ('month', 'year', 'custom')),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency IN ('INR', 'USD')),
  unit_amount_minor integer NOT NULL DEFAULT 0 CHECK (unit_amount_minor >= 0),
  current_period_start timestamptz NOT NULL DEFAULT timezone('utc', now()),
  current_period_end timestamptz NULL,
  paid_through timestamptz NULL,
  trial_end timestamptz NULL,
  cancellation_effective_at timestamptz NULL,
  scheduled_plan_version_id uuid NULL REFERENCES public.subscription_plan_versions(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- Enforce single active primary subscription per workspace
CREATE UNIQUE INDEX IF NOT EXISTS uq_workspace_primary_subscription
  ON public.workspace_subscriptions (workspace_id)
  WHERE status IN ('free', 'pending', 'trialing', 'active', 'past_due', 'grace_period', 'cancellation_scheduled');

ALTER TABLE public.workspace_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY workspace_subs_select ON public.workspace_subscriptions FOR SELECT TO authenticated
USING (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'editor', 'viewer']) OR app.is_platform_admin(ARRAY['PLATFORM_OWNER', 'SUPER_ADMIN', 'BILLING_ADMIN', 'SUPPORT_ADMIN', 'ANALYST']));

CREATE TABLE IF NOT EXISTS public.subscription_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL REFERENCES public.workspace_subscriptions(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  previous_state text NULL,
  new_state text NOT NULL,
  provider_event_reference text NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.subscription_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY sub_events_select ON public.subscription_events FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.workspace_subscriptions ws WHERE ws.id = subscription_id AND app.has_workspace_role(ws.workspace_id, ARRAY['owner', 'admin']))
  OR app.is_platform_admin(ARRAY['PLATFORM_OWNER', 'SUPER_ADMIN', 'BILLING_ADMIN'])
);

-- 5. Checkout Sessions, Payments, Invoices, Refunds & Verified Webhooks
CREATE TABLE IF NOT EXISTS public.checkout_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  operation_id text NOT NULL,
  checkout_type text NOT NULL CHECK (checkout_type IN ('subscription', 'credit_topup')),
  provider text NOT NULL CHECK (provider IN ('razorpay', 'stripe', 'test-fixture')),
  provider_session_reference text NULL,
  environment text NOT NULL DEFAULT 'test' CHECK (environment IN ('test', 'live')),
  amount_minor integer NOT NULL CHECK (amount_minor >= 0),
  currency text NOT NULL CHECK (currency IN ('INR', 'USD')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'expired', 'cancelled')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (workspace_id, operation_id)
);

ALTER TABLE public.checkout_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY checkout_select ON public.checkout_sessions FOR SELECT TO authenticated
USING (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin']) OR app.is_platform_admin(NULL));

CREATE TABLE IF NOT EXISTS public.billing_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  subscription_id uuid NULL REFERENCES public.workspace_subscriptions(id) ON DELETE SET NULL,
  checkout_session_id uuid NULL REFERENCES public.checkout_sessions(id) ON DELETE SET NULL,
  provider text NOT NULL CHECK (provider IN ('razorpay', 'stripe', 'test-fixture')),
  provider_payment_id text NOT NULL,
  environment text NOT NULL DEFAULT 'test' CHECK (environment IN ('test', 'live')),
  amount_minor integer NOT NULL CHECK (amount_minor >= 0),
  currency text NOT NULL CHECK (currency IN ('INR', 'USD')),
  status text NOT NULL CHECK (status IN ('pending', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded', 'disputed')),
  captured_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (provider, provider_payment_id, environment)
);

ALTER TABLE public.billing_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY payments_select ON public.billing_payments FOR SELECT TO authenticated
USING (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin']) OR app.is_platform_admin(ARRAY['PLATFORM_OWNER', 'SUPER_ADMIN', 'BILLING_ADMIN', 'ANALYST']));

CREATE TABLE IF NOT EXISTS public.billing_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('razorpay', 'stripe', 'test-fixture', 'internal')),
  provider_invoice_id text NULL,
  invoice_number text NOT NULL UNIQUE,
  subtotal_minor integer NOT NULL CHECK (subtotal_minor >= 0),
  discount_minor integer NOT NULL DEFAULT 0 CHECK (discount_minor >= 0),
  tax_minor integer NOT NULL DEFAULT 0 CHECK (tax_minor >= 0),
  total_minor integer NOT NULL CHECK (total_minor >= 0),
  currency text NOT NULL CHECK (currency IN ('INR', 'USD')),
  status text NOT NULL CHECK (status IN ('draft', 'open', 'paid', 'void', 'refunded')),
  issued_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  document_reference text NULL
);

ALTER TABLE public.billing_invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY invoices_select ON public.billing_invoices FOR SELECT TO authenticated
USING (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin']) OR app.is_platform_admin(ARRAY['PLATFORM_OWNER', 'SUPER_ADMIN', 'BILLING_ADMIN', 'ANALYST']));

CREATE TABLE IF NOT EXISTS public.billing_refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.billing_payments(id) ON DELETE RESTRICT,
  provider_refund_id text NULL,
  operation_id text NOT NULL,
  amount_minor integer NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL CHECK (currency IN ('INR', 'USD')),
  reason text NOT NULL,
  status text NOT NULL CHECK (status IN ('requested', 'approved', 'processing', 'succeeded', 'failed', 'cancelled')),
  requested_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  completed_at timestamptz NULL,
  UNIQUE (payment_id, operation_id)
);

ALTER TABLE public.billing_refunds ENABLE ROW LEVEL SECURITY;
CREATE POLICY refunds_select ON public.billing_refunds FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.billing_payments bp WHERE bp.id = payment_id AND app.has_workspace_role(bp.workspace_id, ARRAY['owner', 'admin']))
  OR app.is_platform_admin(ARRAY['PLATFORM_OWNER', 'SUPER_ADMIN', 'BILLING_ADMIN'])
);

CREATE TABLE IF NOT EXISTS public.billing_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL CHECK (provider IN ('razorpay', 'stripe', 'test-fixture')),
  provider_account_reference text NULL,
  provider_event_id text NOT NULL,
  environment text NOT NULL DEFAULT 'test' CHECK (environment IN ('test', 'live')),
  event_type text NOT NULL,
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'processing', 'processed', 'failed', 'dead_letter')),
  received_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  processed_at timestamptz NULL,
  retry_count integer NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  sanitized_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (provider, provider_event_id, environment)
);

ALTER TABLE public.billing_webhook_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY webhook_events_admin_only ON public.billing_webhook_events FOR SELECT TO authenticated
USING (app.is_platform_admin(ARRAY['PLATFORM_OWNER', 'SUPER_ADMIN', 'BILLING_ADMIN', 'OPERATIONS_ADMIN']));

-- 6. Centralized Entitlements & Immutable Credit Ledger
CREATE TABLE IF NOT EXISTS public.workspace_entitlements (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  entitlement_key text NOT NULL,
  entitlement_value jsonb NOT NULL,
  source text NOT NULL,
  effective_from timestamptz NOT NULL DEFAULT timezone('utc', now()),
  effective_until timestamptz NULL,
  PRIMARY KEY (workspace_id, entitlement_key)
);

ALTER TABLE public.workspace_entitlements ENABLE ROW LEVEL SECURITY;
CREATE POLICY entitlements_select ON public.workspace_entitlements FOR SELECT TO authenticated
USING (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'editor', 'viewer']) OR app.is_platform_admin(NULL));

CREATE TABLE IF NOT EXISTS public.credit_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  credit_type text NOT NULL CHECK (credit_type IN ('ai', 'android_build', 'ios_build', 'promotional')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'frozen')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (workspace_id, credit_type)
);

ALTER TABLE public.credit_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY credit_accounts_select ON public.credit_accounts FOR SELECT TO authenticated
USING (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'editor', 'viewer']) OR app.is_platform_admin(NULL));

CREATE TABLE IF NOT EXISTS public.credit_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.credit_accounts(id) ON DELETE CASCADE,
  source_type text NOT NULL CHECK (source_type IN ('free_monthly', 'paid_subscription', 'topup_purchase', 'coupon', 'referral_reward', 'admin_adjustment', 'refund_reversal', 'promotional')),
  source_reference text NOT NULL,
  granted_amount integer NOT NULL CHECK (granted_amount >= 0),
  expires_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (account_id, source_type, source_reference)
);

ALTER TABLE public.credit_grants ENABLE ROW LEVEL SECURITY;
CREATE POLICY credit_grants_select ON public.credit_grants FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.credit_accounts ca WHERE ca.id = account_id AND app.has_workspace_role(ca.workspace_id, ARRAY['owner', 'admin'])) OR app.is_platform_admin(NULL));

CREATE TABLE IF NOT EXISTS public.credit_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.credit_accounts(id) ON DELETE CASCADE,
  grant_id uuid NULL REFERENCES public.credit_grants(id) ON DELETE SET NULL,
  transaction_type text NOT NULL CHECK (transaction_type IN ('grant', 'reservation', 'settlement', 'release', 'expiration', 'reversal', 'adjustment')),
  quantity integer NOT NULL,
  operation_id text NOT NULL,
  source_reference text NOT NULL,
  created_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (account_id, transaction_type, operation_id)
);

ALTER TABLE public.credit_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY credit_ledger_select ON public.credit_ledger FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.credit_accounts ca WHERE ca.id = account_id AND app.has_workspace_role(ca.workspace_id, ARRAY['owner', 'admin'])) OR app.is_platform_admin(NULL));

CREATE TABLE IF NOT EXISTS public.credit_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.credit_accounts(id) ON DELETE CASCADE,
  operation_id text NOT NULL,
  reserved_amount integer NOT NULL CHECK (reserved_amount > 0),
  settled_amount integer NOT NULL DEFAULT 0 CHECK (settled_amount >= 0),
  status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'settled', 'released', 'expired')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (account_id, operation_id)
);

ALTER TABLE public.credit_reservations ENABLE ROW LEVEL SECURITY;
CREATE POLICY credit_reservations_select ON public.credit_reservations FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.credit_accounts ca WHERE ca.id = account_id AND app.has_workspace_role(ca.workspace_id, ARRAY['owner', 'admin'])) OR app.is_platform_admin(NULL));

-- 7. Credit Packages, Coupons, Referrals, Operational Costs, Audits & Reconciliation
CREATE TABLE IF NOT EXISTS public.credit_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  credit_type text NOT NULL CHECK (credit_type IN ('ai', 'android_build', 'ios_build')),
  quantity integer NOT NULL CHECK (quantity > 0),
  price_configuration jsonb NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived'))
);

ALTER TABLE public.credit_packages ENABLE ROW LEVEL SECURITY;
CREATE POLICY credit_packages_read ON public.credit_packages FOR SELECT TO authenticated USING (status = 'active' OR app.is_platform_admin(NULL));

CREATE TABLE IF NOT EXISTS public.billing_coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  campaign_name text NOT NULL,
  discount_type text NOT NULL CHECK (discount_type IN ('percent', 'fixed_minor', 'bonus_credits')),
  discount_configuration jsonb NOT NULL,
  eligibility_rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  starts_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  expires_at timestamptz NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'expired'))
);

ALTER TABLE public.billing_coupons ENABLE ROW LEVEL SECURITY;
CREATE POLICY coupons_admin_read ON public.billing_coupons FOR SELECT TO authenticated
USING (app.is_platform_admin(ARRAY['PLATFORM_OWNER', 'SUPER_ADMIN', 'BILLING_ADMIN', 'ANALYST']));

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES public.billing_coupons(id) ON DELETE RESTRICT,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  checkout_session_id uuid NULL REFERENCES public.checkout_sessions(id) ON DELETE SET NULL,
  payment_id uuid NULL REFERENCES public.billing_payments(id) ON DELETE SET NULL,
  status text NOT NULL CHECK (status IN ('reserved', 'redeemed', 'released')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY coupon_redemptions_select ON public.coupon_redemptions FOR SELECT TO authenticated
USING (app.has_workspace_role(workspace_id, ARRAY['owner', 'admin']) OR app.is_platform_admin(NULL));

CREATE TABLE IF NOT EXISTS public.customer_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referring_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  referred_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE RESTRICT,
  referral_code text NOT NULL,
  status text NOT NULL CHECK (status IN ('signed_up', 'qualified', 'rewarded', 'reversed')),
  qualified_at timestamptz NULL,
  rewarded_at timestamptz NULL,
  CHECK (referring_user_id <> referred_user_id)
);

ALTER TABLE public.customer_referrals ENABLE ROW LEVEL SECURITY;
CREATE POLICY referrals_self_select ON public.customer_referrals FOR SELECT TO authenticated
USING (referring_user_id = auth.uid() OR referred_user_id = auth.uid() OR app.is_platform_admin(NULL));

CREATE TABLE IF NOT EXISTS public.billing_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  workspace_id uuid NULL REFERENCES public.workspaces(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  sanitized_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.billing_audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_logs_admin_only ON public.billing_audit_logs FOR SELECT TO authenticated
USING (app.is_platform_admin(ARRAY['PLATFORM_OWNER', 'SUPER_ADMIN', 'BILLING_ADMIN', 'ANALYST']));

CREATE TABLE IF NOT EXISTS public.operational_cost_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  resource_type text NOT NULL,
  unit text NOT NULL,
  amount_minor integer NOT NULL CHECK (amount_minor >= 0),
  currency text NOT NULL CHECK (currency IN ('INR', 'USD')),
  effective_from timestamptz NOT NULL DEFAULT timezone('utc', now()),
  effective_until timestamptz NULL
);

ALTER TABLE public.operational_cost_rates ENABLE ROW LEVEL SECURITY;
CREATE POLICY op_cost_rates_admin ON public.operational_cost_rates FOR SELECT TO authenticated
USING (app.is_platform_admin(ARRAY['PLATFORM_OWNER', 'SUPER_ADMIN', 'ANALYST']));

CREATE TABLE IF NOT EXISTS public.billing_reconciliation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  environment text NOT NULL CHECK (environment IN ('test', 'live')),
  status text NOT NULL CHECK (status IN ('running', 'completed', 'failed')),
  checked_records integer NOT NULL DEFAULT 0,
  inconsistent_records integer NOT NULL DEFAULT 0,
  started_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  completed_at timestamptz NULL
);

ALTER TABLE public.billing_reconciliation_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY recon_runs_admin ON public.billing_reconciliation_runs FOR SELECT TO authenticated
USING (app.is_platform_admin(ARRAY['PLATFORM_OWNER', 'SUPER_ADMIN', 'BILLING_ADMIN']));

-- Atomic Credit Reservation Function (Row-Locked against Concurrent Overspending)
CREATE OR REPLACE FUNCTION app.reserve_workspace_credits(
  p_workspace_id uuid,
  p_credit_type text,
  p_amount integer,
  p_operation_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_account_id uuid;
  v_existing public.credit_reservations%ROWTYPE;
  v_granted integer;
  v_delta integer;
  v_available integer;
BEGIN
  IF p_amount <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'errorCode', 'INVALID_AMOUNT');
  END IF;

  INSERT INTO public.credit_accounts (workspace_id, credit_type)
  VALUES (p_workspace_id, p_credit_type)
  ON CONFLICT (workspace_id, credit_type) DO NOTHING;

  SELECT id INTO v_account_id
  FROM public.credit_accounts
  WHERE workspace_id = p_workspace_id AND credit_type = p_credit_type
  FOR UPDATE;

  SELECT * INTO v_existing
  FROM public.credit_reservations
  WHERE account_id = v_account_id AND operation_id = p_operation_id;

  IF FOUND THEN
    RETURN jsonb_build_object('ok', true, 'reservationId', v_existing.id, 'deduplicated', true);
  END IF;

  SELECT COALESCE(SUM(granted_amount), 0) INTO v_granted
  FROM public.credit_grants
  WHERE account_id = v_account_id AND (expires_at IS NULL OR expires_at > timezone('utc', now()));

  SELECT COALESCE(SUM(quantity), 0) INTO v_delta
  FROM public.credit_ledger
  WHERE account_id = v_account_id AND transaction_type IN ('reservation', 'settlement', 'release', 'expiration', 'reversal', 'adjustment');

  v_available := v_granted + v_delta;
  IF v_available < p_amount THEN
    RETURN jsonb_build_object('ok', false, 'errorCode', 'INSUFFICIENT_CREDITS', 'available', v_available);
  END IF;

  INSERT INTO public.credit_reservations (account_id, operation_id, reserved_amount, status, expires_at)
  VALUES (v_account_id, p_operation_id, p_amount, 'reserved', timezone('utc', now()) + interval '15 minutes')
  RETURNING * INTO v_existing;

  INSERT INTO public.credit_ledger (account_id, transaction_type, quantity, operation_id, source_reference)
  VALUES (v_account_id, 'reservation', -p_amount, p_operation_id, 'reservation');

  RETURN jsonb_build_object('ok', true, 'reservationId', v_existing.id, 'remainingAvailable', v_available - p_amount);
END;
$$;

REVOKE ALL ON FUNCTION app.reserve_workspace_credits(uuid, text, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.reserve_workspace_credits(uuid, text, integer, text) TO service_role;
