-- Every new account gets a profile. The name comes from the sign-up form
-- (`display_name`) or from Google (`full_name` / `name`); the timezone from the browser.

create function private.handle_new_user() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  metadata jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  requested_timezone text := metadata ->> 'timezone';
begin
  insert into public.profiles (user_id, display_name, timezone)
  values (
    new.id,
    left(btrim(coalesce(metadata ->> 'display_name', metadata ->> 'full_name', metadata ->> 'name', '')), 60),
    case
      when requested_timezone is not null and private.is_valid_timezone(requested_timezone) then requested_timezone
      else 'America/Sao_Paulo'
    end
  );
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();
