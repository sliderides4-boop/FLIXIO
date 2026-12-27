-- The hosted project installed this RLS-enabling event trigger automatically.
-- It must remain installed; remove the unnecessary API-role EXECUTE grant.
-- Older/local projects may not include the provider event trigger.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;
