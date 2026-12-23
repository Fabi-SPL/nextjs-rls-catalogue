grant usage on schema public to catalogue_viewer, catalogue_editor, catalogue_app;
--> statement-breakpoint
-- Policies pick the rows, grants pick the verbs and columns. There is no insert and no delete here.
grant select on parts to catalogue_viewer, catalogue_editor;
--> statement-breakpoint
grant update (name, summary, status, version, updated_by, updated_at) on parts to catalogue_editor;
--> statement-breakpoint
-- What sign-in needs. The app cannot change a person's role or password.
grant select on "user", account to catalogue_app;
--> statement-breakpoint
grant select, insert, update, delete on session, verification to catalogue_app;
