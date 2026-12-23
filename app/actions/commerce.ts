'use server';
import { redirect, notFound } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { db } from '@/lib/auth';
import { value, safeEmail, validCardId } from '@/lib/connect-server';
import { siteUrl } from '@/lib/stripe';
import { cents, kinds, modes, quote, secureUrl, stages, type Item } from '@/lib/commerce';
import {
  live,
  manage,
  accountReady,
  panel,
  publicSite,
  stripe,
  settle,
  commerceEvent,
  type Order,
} from '@/lib/commerce-server';
export async function editShop(f: FormData) {
  const v = (k: string, n = 120) => value(f, k, n),
    listing = v('listing'),
    op = v('op'),
    id = v('local');
  const { owner, c, locations, site, ownerId } = await manage(listing);
  const loc = locations.find((l) => l.id === id);
  const url = panel + '?listing=' + encodeURIComponent(listing) + '&local=' + (loc?.id || '');
  let target = op === 'advance' && v('view') === 'cocina' ? url + '&view=cocina' : url;
  if (!owner && !(op === 'advance' && loc)) notFound();
  try {
    const check = (r: { error: unknown; data: unknown }) => {
      if (r.error || !r.data) throw Error();
    };
    const link = (k: string) => {
      const x = v(k, 1000);
      if (x && !secureUrl(x)) throw Error();
      return x;
    };
    if (op === 'site') {
      const fields = {
        headline: v('headline'),
        external_url: link('external'),
        cover: link('cover'),
        published: f.has('published'),
        layout: v('layout') === 'editorial' ? 'editorial' : 'classic',
        color: /^#[a-f0-9]{6}$/i.test(v('color')) ? v('color') : '#F52235',
      };
      check(
        await (
          site
            ? c.from('cc_sites').update(fields).eq('owner_id', ownerId).eq('listing', listing)
            : c.from('cc_sites').insert({ ...fields, listing, owner_id: ownerId })
        )
          .select('listing')
          .single(),
      );
    } else if (op === 'bank') {
      if (!accountReady()) throw Error();
      const { data, error } = await c
        .from('cc_merchants')
        .select('account')
        .eq('owner_id', ownerId)
        .eq('live', live())
        .maybeSingle();
      if (error) throw Error();
      let account = data?.account;
      if (!account) {
        const a = await stripe(
          'accounts',
          {
            type: 'express',
            country: 'US',
            'capabilities[transfers][requested]': 'true',
            'capabilities[card_payments][requested]': 'true',
            'metadata[owner]': ownerId,
          },
          'cc-owner-' + ownerId,
        );
        account = a.id;
        check(
          await c
            .from('cc_merchants')
            .insert({ owner_id: ownerId, live: live(), account })
            .select('account')
            .single(),
        );
      }
      const back = siteUrl() + url;
      const result = await stripe('account_links', {
        account,
        type: 'account_onboarding',
        refresh_url: back,
        return_url: back,
      });
      if (!secureUrl(result.url)) throw Error();
      target = result.url;
    } else if (op === 'location' && site) {
      const staff = v('staff', 2000)
        .toLowerCase()
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      const fields = {
        name: v('name'),
        address: v('address', 300),
        hours: v('hours'),
        tax: cents(v('tax')),
        active: f.has('active'),
        staff,
        modes: modes.filter((m) => f.getAll('mode').includes(m)),
      };
      if (!fields.name || !fields.address || !fields.modes.length || staff.some((x) => !safeEmail(x)))
        throw Error();
      if (id && !loc) throw Error();
      const src = locations.find((l) => l.id === v('copy'));
      const r = await (
        loc
          ? c
              .from('cc_locations')
              .update({ ...fields, revision: randomUUID(), edit_token: randomUUID() })
              .eq('listing', listing)
              .eq('id', id)
              .eq('edit_token', v('revision'))
          : c.from('cc_locations').insert({
              ...fields,
              listing,
              catalog:
                src?.catalog.map((i) => ({ ...i, id: randomUUID(), stock: i.stock === null ? null : 0 })) ||
                [],
            })
      )
        .select('id')
        .single();
      check(r);
      target = panel + '?listing=' + encodeURIComponent(listing) + '&local=' + r.data!.id;
    } else if (loc && op === 'item') {
      const old = loc.catalog.find((i) => i.id === v('item'));
      if (v('item') && !old) throw Error();
      const extras = v('extras', 1200)
        .split('\n')
        .filter((x) => x.trim())
        .map((x) => {
          const [name, p] = x.split('|');
          if (!name.trim()) throw Error();
          return { name: name.trim(), price: cents(p.trim()) };
        });
      const item: Item = {
        id: old?.id || randomUUID(),
        name: v('name'),
        kind: kinds.find((k) => k === v('kind'))!,
        category: v('category'),
        description: v('description', 450),
        price: cents(v('price')),
        stock: v('stock') ? Number(v('stock')) : null,
        photo: link('photo'),
        active: f.has('active'),
        extras,
      };
      if (
        !item.kind ||
        !item.name ||
        item.price < 50 ||
        extras.length > 10 ||
        (item.stock !== null && (!Number.isInteger(item.stock) || item.stock < 0 || item.stock > 1000000))
      )
        throw Error();
      const catalog = old ? loc.catalog.map((i) => (i.id === old.id ? item : i)) : [...loc.catalog, item];
      check(
        await c
          .from('cc_locations')
          .update({ catalog, revision: randomUUID(), edit_token: randomUUID() })
          .eq('listing', listing)
          .eq('id', id)
          .eq('edit_token', v('revision'))
          .select('id')
          .single(),
      );
    } else if (loc && op === 'sync') {
      const { data, error } = await c
        .from('cc_orders')
        .select('checkout')
        .eq('owner_id', ownerId)
        .eq('location', id)
        .eq('live', live())
        .eq('state', 'pending')
        .order('created_at')
        .limit(10);
      if (error) throw Error();
      await Promise.all(
        data.map(async (row) => {
          const session = await stripe('checkout/sessions/' + row.checkout);
          if (session.status === 'expired' || session.payment_status === 'paid')
            await commerceEvent(
              session.status === 'expired' ? 'checkout.session.expired' : 'checkout.session.completed',
              session,
            );
        }),
      );
    } else if (loc && (op === 'advance' || op === 'refund')) {
      const q = () =>
        c
          .from('cc_orders')
          .select('*')
          .eq('id', v('order'))
          .eq('location', id)
          .eq('owner_id', ownerId)
          .eq('live', live())
          .single();
      const o = (await q()).data as Order;
      if (!o || o.state !== v('state')) throw Error();
      if (op === 'refund') {
        if (!o.intent || !Object.keys(stages).slice(0, 5).includes(o.state)) throw Error();
        const refund = await stripe(
          'refunds',
          {
            payment_intent: o.intent,
            reverse_transfer: 'true',
            ...(o.fee ? { refund_application_fee: 'true' } : {}),
          },
          'cc-refund-' + o.id,
        );
        if (refund.status !== 'succeeded') throw Error();
        await settle(o, 'refunded', o.intent);
      } else {
        const next: Record<string, string> = {
          received: 'accepted',
          accepted: 'preparing',
          preparing: 'ready',
          ready: 'delivered',
        };
        if (!next[o.state]) throw Error();
        check(
          await c
            .from('cc_orders')
            .update({ state: next[o.state] })
            .eq('id', o.id)
            .eq('location', id)
            .eq('state', o.state)
            .select('id')
            .single(),
        );
      }
    } else throw Error();
  } catch {
    redirect(url + '&error=1');
  }
  redirect(target);
}

export async function placeOrder(f: FormData) {
  const v = (k: string, n = 120) => value(f, k, n),
    slug = v('slug'),
    shop = await publicSite(slug);
  if (!shop) notFound();
  const loc = shop.locations.find((l) => l.id === v('local'));
  if (!loc) notFound();
  const back = '/web/' + slug + '?local=' + loc.id;
  let target = '';
  try {
    if (!accountReady() || !shop.merchant || loc.revision !== v('revision')) throw Error();
    const mode = v('mode'),
      where = v('where', 300),
      customer = v('customer'),
      phone = v('phone', 32),
      when = v('when');
    if (
      !customer ||
      !/^\+?[\d ().-]{7,32}$/.test(phone) ||
      phone.replace(/\D/g, '').length < 7 ||
      !loc.modes.includes(mode) ||
      (['Mesa', 'Entrega'].includes(mode) && !where)
    )
      throw Error();
    if (!validCardId(v('cartId'))) throw Error();
    const details = {
      cartId: v('cartId'),
      ...quote(loc, JSON.parse(v('cart', 16000)), cents(v('tip') || '0')),
      customer,
      phone,
      where,
      mode,
      when,
      note: v('note', 450),
    };
    const merchant = await stripe('accounts/' + shop.merchant);
    if (
      !merchant.charges_enabled ||
      !merchant.payouts_enabled ||
      merchant.capabilities?.transfers !== 'active'
    )
      throw Error();
    const bps = Number(process.env.PICHEA_COMMERCE_FEE_BPS || 0);
    if (!Number.isInteger(bps) || bps < 0 || bps > 10000) throw Error();
    const fee = Math.round((details.subtotal * bps) / 10000),
      id = randomUUID();
    const result = await stripe(
      'checkout/sessions',
      {
        mode: 'payment',
        'payment_method_types[0]': 'card',
        client_reference_id: id,
        'metadata[cc_order]': id,
        'metadata[merchant]': shop.merchant,
        'payment_intent_data[transfer_data][destination]': shop.merchant,
        ...(fee ? { 'payment_intent_data[application_fee_amount]': String(fee) } : {}),
        'line_items[0][quantity]': '1',
        'line_items[0][price_data][currency]': 'usd',
        'line_items[0][price_data][unit_amount]': String(details.total),
        'line_items[0][price_data][product_data][name]': (shop.business.name + ' · ' + loc.name).slice(
          0,
          120,
        ),
        expires_at: String(Math.floor(Date.now() / 1000) + 1900),
        success_url: siteUrl() + back + '&order=' + id,
        cancel_url: siteUrl() + back + '&order=' + id,
      },
      'cc-pay-' + id,
    );
    if (!result.id || !secureUrl(result.url) || result.livemode !== live()) throw Error();
    const { error, data } = await db()!.rpc('cc_hold', {
      p_revision: loc.revision,
      p_order: {
        id,
        listing: loc.listing,
        owner_id: shop.site.owner_id,
        location: loc.id,
        live: live(),
        destination: shop.merchant,
        fee,
        total: details.total,
        details,
        checkout: result.id,
      },
    });
    if (error || data !== id) {
      await stripe('checkout/sessions/' + result.id + '/expire', {}).catch(() => {});
      throw Error();
    }
    target = result.url;
  } catch {
    redirect(back + '&error=1');
  }
  redirect(target);
}
