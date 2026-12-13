CREATE TABLE public.client_inquiries (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 100),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254),
  company text NOT NULL DEFAULT '' CHECK (char_length(company) <= 120),
  role text NOT NULL CHECK (role IN ('founder', 'partner', 'other')),
  brief text NOT NULL CHECK (char_length(btrim(brief)) BETWEEN 20 AND 3000),
  budget text NOT NULL CHECK (budget IN ('exploring', 'under-5k', '5k-15k', '15k-plus')),
  timeline text NOT NULL CHECK (timeline IN ('exploring', 'this-month', 'next-quarter')),
  consent boolean NOT NULL CHECK (consent = true),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.client_inquiries TO anon, authenticated;
GRANT ALL ON public.client_inquiries TO service_role;
ALTER TABLE public.client_inquiries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Submit a consented build inquiry" ON public.client_inquiries FOR INSERT TO anon, authenticated WITH CHECK (consent = true);
CREATE INDEX client_inquiries_created_at_idx ON public.client_inquiries (created_at DESC);
COMMENT ON TABLE public.client_inquiries IS 'Private client intake; public callers can insert only. No newsletter enrollment or outbound delivery.';