CREATE TABLE public.webhook_deliveries (
  delivery_id text PRIMARY KEY,
  event text NOT NULL,
  repo text,
  received_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.webhook_deliveries TO service_role;
ALTER TABLE public.webhook_deliveries ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.editorial_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id text NOT NULL,
  repo text NOT NULL,
  commit_count int NOT NULL DEFAULT 0,
  decision text NOT NULL CHECK (decision IN ('passed','withheld')),
  reasons text[] NOT NULL DEFAULT '{}',
  ghost_draft_created boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX editorial_audit_created_idx ON public.editorial_audit (created_at DESC);
GRANT SELECT ON public.editorial_audit TO anon, authenticated;
GRANT ALL ON public.editorial_audit TO service_role;
ALTER TABLE public.editorial_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Audit decisions are public" ON public.editorial_audit FOR SELECT TO anon, authenticated USING (true);