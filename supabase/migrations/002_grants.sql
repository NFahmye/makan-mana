-- Let signed-in users reach the tables. Newer Supabase projects no longer grant this automatically,
-- which shows up in the app as "permission denied for table restaurants".
-- Row-level security (001_init.sql) still decides which rows each user may see or change.
-- Nothing is granted to `anon`: signed-out visitors get no access. Safe to run more than once.

grant usage on schema public to authenticated;

grant select, insert, update on restaurants to authenticated;
grant select, insert, update, delete on menu_items to authenticated;
grant select, insert, update on profiles to authenticated;
grant select, insert on events to authenticated;
grant usage, select on all sequences in schema public to authenticated;

grant execute on function replace_menu(uuid, jsonb) to authenticated;
grant execute on function save_restaurant(jsonb, jsonb) to authenticated;
