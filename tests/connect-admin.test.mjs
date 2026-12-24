import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p)=>readFileSync(new URL('../'+p, import.meta.url),'utf8');

test('new Admin listing and action reuse system authentication with the actual actor; no owner impersonation',()=>{
  const page=read('app/sistema/connect/tarjetas/page.tsx');
  const action=read('app/actions/connect-admin.ts');
  assert.match(read('app/admin/page.tsx'),/se\.isSys && process\.env\.PICHEA_CONNECT_ENABLED[\s\S]{0,150}\/sistema\/connect/);
  assert.match(page,/const s=await requireSys\(\), c=db\(\)/);
  assert.match(page,/range\(first,first\+pageSize-1\)/);
  assert.match(action,/const actor = await requireSys\(\)/);
  assert.match(action,/p_actor:actor\.user\.id/);
  assert.doesNotMatch(action,/connect_save_draft|auth\.admin|signIn|stripe|\/panel\/connect\?listing/);
});
test('service-only editor serializes with owner entitlements, creates only private drafts and atomically audits edits',()=>{
  const sql=read('supabase/migrations/20261224110000_connect_admin_card_editor.sql');
  assert.match(sql,/where id = p_actor and role = 'sysadmin' and not banned for share/);
  assert.match(sql,/listing_id = p_listing_id and enabled for update/);
  assert.match(sql,/entitled is distinct from owner/);
  assert.match(sql,/p_data->>'work_whatsapp',false\)/);
  assert.match(sql,/where id=p_card_id and listing_id=p_listing_id returning id/);
  const update=sql.slice(sql.indexOf('update public.connect_cards set'),sql.indexOf('where id=p_card_id'));
  assert.doesNotMatch(update,/slug|is_public|photo|quick_links|owner_id|listing_id/);
  assert.match(sql,/insert into public\.audit_log\(actor,action,target\)/);
  assert.match(sql,/revoke all[\s\S]+from public, anon, authenticated/);
  assert.match(sql,/grant execute[\s\S]+to service_role/);
  assert.doesNotMatch(sql,/update public\.listings|stripe|connect_set_visibility/);
});


test('overview describes manual entitlement without claiming payment; separate catalog and status filters remain visible',()=>{
  const overview=read('app/sistema/connect/page.tsx');
  assert.match(overview,/Kpis items=/);
  assert.match(overview,/listings\.name/);
  assert.match(overview,/name="estado"/);
  assert.match(overview,/El cupo no confirma un plan pagado/);
  assert.match(overview,/id="catalogo"/);
  assert.match(overview,/href="\/admin\?tab=pagos"/);
  assert.match(read('app/sistema/connect/tarjetas/page.tsx'),/cards\.eq\('is_public',estado==='publica'\)/);
});
