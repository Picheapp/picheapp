import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('request flow shows review instead of instant activation for the WhatsApp offer',()=>{
 const f=file('app/tarjeta-digital/LeadForm.tsx');
 assert.match(f,/whatsappOffer\s*\?\s*<div/);
 assert.match(f,/Antes de activarla confirmamos que tu negocio es del grupo de WhatsApp/);
 assert.match(f,/whatsappOffer \? 'Pedir mi año gratis'/);
});
test('shared code cannot redeem directly or bypass staff review through lead response',()=>{
 const f=file('app/actions/connect-promo.ts');
 assert.ok(f.indexOf("code === WHATSAPP_OFFER")>=0);
 assert.ok(f.indexOf("code === WHATSAPP_OFFER")<f.indexOf("c.rpc('connect_redeem_promo'"));
 const l=file('app/actions/connect-leads.ts');
 assert.ok(l.indexOf("coupon === WHATSAPP_OFFER")>=0);
 assert.ok(l.indexOf("coupon === WHATSAPP_OFFER")<l.indexOf("c.from('connect_promo_codes')"));
});
test('staff approval provisions two card slots for 365 days without replacing existing accounts',()=>{
 const m=file('supabase/migrations/20261225224000_connect_gratis_group.sql');
 assert.match(m,/make_interval\(days => 365\)/);
 assert.match(m,/connect_accounts[\s\S]+values \(p_listing, current_owner, p_slug, 2, true\)/);
 assert.match(m,/if exists \(select 1 from public.connect_accounts[\s\S]+return 'existing'/);
 assert.match(file('app/actions/connect-gratis-group.ts'),/approveGratisGroup[\s\S]+await requireSys\(\)/);
});
test('the additional member is limited to the assigned card and expires with the offer',()=>{
 const m=file('supabase/migrations/20261225224000_connect_gratis_group.sql');
 assert.match(m,/listing_id text primary key/);
 assert.match(m,/c.id = m.card_id and c.listing_id = m.listing_id/);
 assert.match(m,/m.email = lower\(btrim\(p_email\)\)/);
 assert.match(m,/r.free_until > now\(\)/);
 assert.match(m,/grant execute[\s\S]+to service_role/);
 assert.doesNotMatch(m,/insert into public.listing_team/);
});
