BEGIN;
CREATE TABLE IF NOT EXISTS public.paystack_payment_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE RESTRICT,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  payer_name text NOT NULL DEFAULT '',
  email text NOT NULL,
  phone_number text NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount >= 1 AND amount <= 150000 AND amount = trunc(amount)),
  purpose text NOT NULL CHECK (purpose IN ('Tithe','Offering','Project','Harambee','Benevolence')),
  reference text NOT NULL UNIQUE,
  idempotency_key text NOT NULL,
  status text NOT NULL DEFAULT 'initiating' CHECK (status IN ('initiating','pending','succeeded','failed','verification_required')),
  provider_status text,
  provider_message text,
  provider_payload jsonb,\n  sms_status text NOT NULL DEFAULT 'not_sent' CHECK (sms_status IN ('not_sent','sent','failed','not_configured')),
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(church_id,idempotency_key)
);
CREATE INDEX IF NOT EXISTS paystack_payment_intents_church_created_idx ON public.paystack_payment_intents(church_id,created_at DESC);
CREATE INDEX IF NOT EXISTS paystack_payment_intents_status_idx ON public.paystack_payment_intents(status,created_at DESC);
ALTER TABLE public.paystack_payment_intents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.paystack_payment_intents FROM PUBLIC,anon,authenticated;
GRANT ALL ON TABLE public.paystack_payment_intents TO service_role;
CREATE OR REPLACE FUNCTION public.set_paystack_payment_intent_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN NEW.updated_at=now(); RETURN NEW; END;
$$;
DROP TRIGGER IF EXISTS set_paystack_payment_intent_updated_at ON public.paystack_payment_intents;
CREATE TRIGGER set_paystack_payment_intent_updated_at BEFORE UPDATE ON public.paystack_payment_intents
FOR EACH ROW EXECUTE FUNCTION public.set_paystack_payment_intent_updated_at();
CREATE UNIQUE INDEX IF NOT EXISTS transactions_integrated_paystack_reference_unique
ON public.transactions(reference) WHERE source='INTEGRATED' AND payment_method='Paystack M-Pesa' AND reference IS NOT NULL;
COMMIT;
