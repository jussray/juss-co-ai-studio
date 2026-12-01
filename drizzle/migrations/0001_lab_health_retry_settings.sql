DROP POLICY IF EXISTS "Audit decisions are public" ON public.editorial_audit;
REVOKE ALL ON public.editorial_audit FROM anon, authenticated;
GRANT ALL ON public.editorial_audit TO service_role;
GRANT ALL ON public.webhook_deliveries TO service_role;

ALTER TABLE public.webhook_deliveries
  ADD COLUMN status text NOT NULL DEFAULT 'received' CHECK (status IN ('received','processing','processed','ignored','failed')),
  ADD COLUMN commit_count integer NOT NULL DEFAULT 0,
  ADD COLUMN duplicate_count integer NOT NULL DEFAULT 0,
  ADD COLUMN attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN last_error text,
  ADD COLUMN processed_at timestamptz;
UPDATE public.webhook_deliveries SET status = 'processed', processed_at = received_at;

ALTER TABLE public.editorial_audit
  ADD COLUMN internal_hits integer NOT NULL DEFAULT 0,
  ADD COLUMN unverified_hits integer NOT NULL DEFAULT 0,
  ADD COLUMN reader_mentions integer NOT NULL DEFAULT 0,
  ADD COLUMN ghost_status text NOT NULL DEFAULT 'skipped' CHECK (ghost_status IN ('skipped','pending','created','failed','unknown')),
  ADD COLUMN ghost_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN ghost_last_error text;
UPDATE public.editorial_audit SET ghost_status = CASE WHEN ghost_draft_created THEN 'created' WHEN decision = 'passed' THEN 'failed' ELSE 'skipped' END;
CREATE UNIQUE INDEX IF NOT EXISTS editorial_audit_delivery_uidx ON public.editorial_audit (delivery_id);

CREATE TABLE public.editorial_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  min_reader_mentions integer NOT NULL DEFAULT 1 CHECK (min_reader_mentions BETWEEN 0 AND 20),
  max_internal_hits integer NOT NULL DEFAULT 0 CHECK (max_internal_hits BETWEEN 0 AND 20),
  max_unverified_hits integer NOT NULL DEFAULT 0 CHECK (max_unverified_hits BETWEEN 0 AND 20),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.editorial_settings TO service_role;
ALTER TABLE public.editorial_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.editorial_settings (id) VALUES (true);

CREATE OR REPLACE FUNCTION public.record_duplicate_delivery(p_delivery_id text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.webhook_deliveries SET duplicate_count = duplicate_count + 1 WHERE delivery_id = p_delivery_id;
$$;
REVOKE EXECUTE ON FUNCTION public.record_duplicate_delivery(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_duplicate_delivery(text) TO service_role;