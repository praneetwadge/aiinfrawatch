-- Studio inquiries get their own source value and structured columns,
-- so they can be told apart from legacy cost-audit leads.
alter table public.audit_requests drop constraint if exists audit_requests_source_check;
alter table public.audit_requests
  add constraint audit_requests_source_check
  check (source in ('cost-audit', 'load-balancer', 'studio-inquiry'));

alter table public.audit_requests add column if not exists offering text;
alter table public.audit_requests add column if not exists recommendation text;
alter table public.audit_requests add column if not exists budget text;
alter table public.audit_requests add column if not exists context text;

-- Shared rate-limit window for public POST routes (inquiries, bill extraction).
-- bucket holds a route name plus a hashed client address; no raw IPs are stored.
create table if not exists public.rate_limit_hits (
  id         bigint generated always as identity primary key,
  bucket     text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_limit_hits_bucket_created_idx on public.rate_limit_hits (bucket, created_at desc);

-- Service role only, like the other funnel tables.
alter table public.rate_limit_hits enable row level security;
