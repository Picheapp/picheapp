-- Admin support editor, independent from customer sessions and paid membership.
-- Run only against a reviewed database with the installed Connect migrations.
create function public.connect_admin_save_card(p_actor uuid, p_listing_id text, p_card_id uuid, p_data jsonb)
returns uuid language plpgsql set search_path = pg_catalog, public as $$
declare editor text; owner uuid; entitled uuid; saved uuid;
begin
  select coalesce(email, id::text) into editor
  from public.profiles where id = p_actor and role = 'sysadmin' and not banned for share;
  if editor is null then return null; end if;
  select owner_id into owner from public.listings where id = p_listing_id for share;
  if owner is null then return null; end if;
  select activated_owner_id into entitled from public.connect_accounts where listing_id = p_listing_id and enabled for update;
  if entitled is distinct from owner then return null; end if;

  if p_card_id is null then
    insert into public.connect_cards(listing_id,slug,name,job_title,department,work_email,work_phone,work_whatsapp,is_public)
    values(p_listing_id,p_data->>'slug',p_data->>'name',p_data->>'job_title',p_data->>'department',
      p_data->>'work_email',p_data->>'work_phone',p_data->>'work_whatsapp',false)
    returning id into saved;
  else
    -- Preserve ownership, styling, links, photos, visibility and URL of existing cards.
    update public.connect_cards set name = p_data->>'name', job_title = p_data->>'job_title',
      department = p_data->>'department', work_email = p_data->>'work_email',
      work_phone = p_data->>'work_phone', work_whatsapp = p_data->>'work_whatsapp', updated_at=now()
    where id=p_card_id and listing_id=p_listing_id returning id into saved;
  end if;
  if saved is null then return null; end if;

  insert into public.audit_log(actor,action,target)
    values(editor,case when p_card_id is null then 'connect.admin.card.create_draft' else 'connect.admin.card.edit' end,p_listing_id||'/'||saved::text);
  return saved;
end;
$$;

revoke all on function public.connect_admin_save_card(uuid,text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.connect_admin_save_card(uuid,text,uuid,jsonb) to service_role;
notify pgrst, 'reload schema';
