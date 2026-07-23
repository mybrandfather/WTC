-- WonderTales Club — Team Seed v1 (Creative Bible v1.0)
-- Run AFTER schema-v4.sql. Idempotent.
-- Maps the seeded v4 roles to the Creative Bible titles and grants
-- each sibling's responsibilities. Rayhan = Owner.

-- 1) Rename role display names to the Creative Bible titles (keys unchanged)
update public.roles set name = 'Owner'                      where key = 'owner';
update public.roles set name = 'Chief Creative Director'    where key = 'content_admin';        -- Kami
update public.roles set name = 'Educational Story Director' where key = 'content_manager';      -- Ariba
update public.roles set name = 'Art Director'               where key = 'media_designer';       -- Laby
update public.roles set name = 'Publishing Operations'      where key = 'designer';             -- Immo
update public.roles set name = 'Publishing Assistant'       where key = 'publishing_assistant'; -- Sallu

-- 2) Ensure each role's permissions match Creative Bible responsibilities (additive, idempotent)
-- Kami — story universes, quality, review, illustration direction
insert into public.role_permissions(role_id, permission_key)
select r.id, x.k from public.roles r
join (values ('view_dashboard'),('upload_stories'),('edit_stories'),('publish_stories'),
             ('manage_categories'),('manage_collections'),('manage_media')) as x(k) on true
where r.key = 'content_admin' on conflict do nothing;

-- Ariba — writes educational stories, activities
insert into public.role_permissions(role_id, permission_key)
select r.id, x.k from public.roles r
join (values ('view_dashboard'),('upload_stories'),('edit_stories'),('upload_images')) as x(k) on true
where r.key = 'content_manager' on conflict do nothing;

-- Laby — illustrations, covers, visual consistency
insert into public.role_permissions(role_id, permission_key)
select r.id, x.k from public.roles r
join (values ('view_dashboard'),('upload_images'),('upload_videos'),('manage_media'),('manage_theme')) as x(k) on true
where r.key = 'media_designer' on conflict do nothing;

-- Immo — publishing ops: workflow, metadata, QA, scheduling
insert into public.role_permissions(role_id, permission_key)
select r.id, x.k from public.roles r
join (values ('view_dashboard'),('edit_stories'),('publish_stories'),
             ('manage_categories'),('manage_collections')) as x(k) on true
where r.key = 'designer' on conflict do nothing;

-- Sallu — uploads, formatting, audio, story prep
insert into public.role_permissions(role_id, permission_key)
select r.id, x.k from public.roles r
join (values ('view_dashboard'),('upload_stories'),('edit_stories'),
             ('upload_images'),('manage_media')) as x(k) on true
where r.key = 'publishing_assistant' on conflict do nothing;

-- 3) Assign people (run AFTER each person has signed up once).
--    CORRECTED: the real v4 function is assign_role_by_email(email, role_key),
--    not assign_role(...) — the earlier draft of this file had the wrong name
--    and would have failed with "function does not exist".
--    Replace the emails, then uncomment:
-- select public.assign_role_by_email('rayhan@example.com', 'owner');
-- select public.assign_role_by_email('kami@example.com',   'content_admin');
-- select public.assign_role_by_email('ariba@example.com',  'content_manager');
-- select public.assign_role_by_email('laby@example.com',   'media_designer');
-- select public.assign_role_by_email('immo@example.com',   'designer');
-- select public.assign_role_by_email('sallu@example.com',  'publishing_assistant');

-- 4) Friendly avatars (optional — after assignment)
-- update public.profiles set avatar='👑' where email='rayhan@example.com';
-- update public.profiles set avatar='🎨' where email='kami@example.com';
-- update public.profiles set avatar='📚' where email='ariba@example.com';
-- update public.profiles set avatar='🖌️' where email='laby@example.com';
-- update public.profiles set avatar='🗂️' where email='immo@example.com';
-- update public.profiles set avatar='🎧' where email='sallu@example.com';

-- 5) Starter media folders per Creative Bible asset structure
insert into public.media_folders(name) values
  ('stories'),('covers'),('illustrations'),('audio'),('videos'),
  ('activities'),('printables'),('characters'),('logos'),('marketing')
on conflict do nothing;
