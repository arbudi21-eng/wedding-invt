-- =====================================================================
-- 0007_dev_account.sql -- Dev accounts that may edit published invitations.
--
-- Apply after 0006_payments.sql. Idempotent.
--
-- Why this exists: published invitations are normally immutable. A dev account
-- needs to read & update them (for support / fixes). Email-in-JWT is unreliable
-- (Supabase access tokens may omit `email`), so dev status is keyed by
-- auth.uid() in a small `dev_accounts` table, exposed through the SECURITY
-- DEFINER function `is_dev()` so both RLS and the app agree.
--
-- After applying this migration, register the dev account by running:
--   select public.register_dev_by_email('ekokarto66@gmail.com');
-- (the account must already exist in auth.users — sign up first)
-- =====================================================================

-- ---------- 1. dev_accounts table --------------------------------------
create table if not exists public.dev_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.dev_accounts enable row level security;

-- A dev can read their own row; nobody else can read or write directly.
drop policy if exists dev_accounts_self_read on public.dev_accounts;
create policy dev_accounts_self_read on public.dev_accounts for select to authenticated
  using (user_id = auth.uid());

-- ---------- 2. is_dev() helper -----------------------------------------
create or replace function public.is_dev()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.dev_accounts where user_id = auth.uid());
$$;

revoke all on function public.is_dev() from public;
grant execute on function public.is_dev() to authenticated;

-- ---------- 3. register_dev_by_email() helper ---------------------------
-- SECURITY DEFINER so it can look up auth.users by email even though the
-- caller cannot read auth.users directly. Idempotent.
create or replace function public.register_dev_by_email(p_email text)
returns uuid
language plpgsql security definer set search_path = public, auth
as $$
declare
  v_uid uuid;
begin
  if p_email is null or length(trim(p_email)) = 0 then
    raise exception 'email required';
  end if;
  select id into v_uid from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if v_uid is null then
    raise exception 'no auth user with email %', p_email;
  end if;
  insert into public.dev_accounts (user_id) values (v_uid)
    on conflict (user_id) do nothing;
  return v_uid;
end $$;

revoke all on function public.register_dev_by_email(text) from public;
grant execute on function public.register_dev_by_email(text) to authenticated;

-- ---------- 4. RLS policies for dev access to published weddings -------
-- Read any published wedding.
drop policy if exists weddings_dev_read_published on public.weddings;
create policy weddings_dev_read_published on public.weddings for select to authenticated
  using (status = 'published' and public.is_dev());

-- Update any published wedding (content/design), owner stays intact.
drop policy if exists weddings_dev_update_published on public.weddings;
create policy weddings_dev_update_published on public.weddings for update to authenticated
  using (status = 'published' and public.is_dev())
  with check (owner = owner and status in ('draft', 'published', 'archived'));

-- (end of migration)
