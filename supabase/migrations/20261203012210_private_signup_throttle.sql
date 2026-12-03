create schema if not exists deephome_private;
revoke all on schema deephome_private from public, anon, authenticated;
grant usage on schema deephome_private to service_role;

create table deephome_private.signup_limits (
  bucket text primary key,
  attempts integer not null check (attempts > 0),
  expires_at timestamptz not null
);
alter table deephome_private.signup_limits enable row level security;
revoke all on deephome_private.signup_limits from public, anon, authenticated;
grant select, insert, update, delete on deephome_private.signup_limits to service_role;

-- Returns 0 on reservation, or the wait in seconds. The admin call consumes this
-- reservation even on failure, keeping concurrent and repeated submissions bounded.
create function public.reserve_private_signup(ip_bucket text)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  reserved_at timestamptz;
  next_slot timestamptz;
begin
  if ip_bucket is null or ip_bucket !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid rate-limit bucket';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(7231100245820231::bigint);
  reserved_at := pg_catalog.clock_timestamp();
  delete from deephome_private.signup_limits where expires_at <= reserved_at;
  select max(expires_at) into next_slot
    from deephome_private.signup_limits
    where (bucket = 'global' and attempts >= 120)
       or (bucket = ip_bucket and attempts >= 5);
  if next_slot is not null then
    return greatest(1, ceil(extract(epoch from next_slot - reserved_at))::integer);
  end if;

  insert into deephome_private.signup_limits as limits (bucket, attempts, expires_at)
    values ('global', 1, reserved_at + interval '1 day'),
           (ip_bucket, 1, reserved_at + interval '1 hour')
    on conflict (bucket) do update set attempts = limits.attempts + 1;
  return 0;
end;
$$;
revoke all on function public.reserve_private_signup(text) from public, anon, authenticated;
grant execute on function public.reserve_private_signup(text) to service_role;
