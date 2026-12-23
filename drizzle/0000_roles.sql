-- Roles belong to the whole database server, so each one is created only when it is missing.
-- Nobody can log in yet: setup gives catalogue_app its password outside the migrations.
do $$
begin
  if not exists (select from pg_roles where rolname = 'catalogue_viewer') then create role catalogue_viewer nologin; end if;
  if not exists (select from pg_roles where rolname = 'catalogue_editor') then create role catalogue_editor nologin; end if;
  if not exists (select from pg_roles where rolname = 'catalogue_app') then create role catalogue_app nologin; end if;
end
$$;
--> statement-breakpoint
-- The app may switch to either role inside a transaction. It inherits nothing from them,
-- so a query that forgets to switch has no access to parts at all.
grant catalogue_viewer, catalogue_editor to catalogue_app with inherit false, set true;
