import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanItems, filterPanelTabs, fsmStats, isFieldService, isJobStatus, isRestaurant, isoToPrInputs, mapsLink, onMyWayText, osmEmbed,
  panelSections, prDay, prTime, prToIso, quoteTotals, shiftDay, STATUS_INFO, waNumber, weekDays,
} from '../lib/fsm.ts';
import { FSM_SCHEMA } from '../lib/fsm-schema.ts';

test('reconoce proveedores de servicio en campo por categoría, tipo o nombre', () => {
  assert.equal(isFieldService({ category: 'plomero', name: 'Handy Plumbing' }), true);
  assert.equal(isFieldService({ category: 'servicios-digitales', name: 'Jorge Handy Plumbing' }), true);
  assert.equal(isFieldService({ category: 'contratistas', type: 'Contratista' }), true);
  assert.equal(isFieldService({ category: 'compras', type: 'Energía', name: 'Power Solar' }), true);
  assert.equal(isFieldService({ category: '', type: 'Refrigeración', name: 'Technical Refrigeration Services' }), true);
  assert.equal(isFieldService({ category: 'limpieza', name: 'Toro Pinto Cleaning' }), true);
  assert.equal(isFieldService({ category: 'restaurantes', name: 'Dakiti Bar & Bites' }), false);
  assert.equal(isFieldService({ category: 'barberias', name: 'La Barbería' }), false);
  assert.equal(isRestaurant({ category: 'restaurantes', name: 'Cocina 1760' }), true);
  assert.equal(isRestaurant({ category: 'plomero', name: 'Cocina y Baño Plumbing' }), false);
});

test('el menú quita el restaurante solo cuando todos los negocios son de servicio', () => {
  const tabs = [{ key: 'resumen' }, { key: 'servicio' }, { key: 'restaurante' }, { key: 'mesas' }];
  const plumber = panelSections([{ category: 'plomero', name: 'Handy Plumbing' }]);
  assert.deepEqual(plumber, { restaurant: false, fieldService: true });
  assert.deepEqual(filterPanelTabs(tabs, plumber).map((t) => t.key), ['resumen', 'servicio']);
  const mixed = panelSections([{ category: 'plomero' }, { category: 'restaurantes' }]);
  assert.deepEqual(filterPanelTabs(tabs, mixed).map((t) => t.key), ['resumen', 'servicio', 'restaurante', 'mesas']);
  const food = panelSections([{ category: 'restaurantes' }]);
  assert.deepEqual(filterPanelTabs(tabs, food).map((t) => t.key), ['resumen', 'restaurante', 'mesas']);
  assert.deepEqual(panelSections([]), { restaurant: true, fieldService: false });
});

test('estados y su próximo paso', () => {
  assert.equal(isJobStatus('en_route'), true);
  assert.equal(isJobStatus('borrado'), false);
  assert.equal(STATUS_INFO.new.next, 'scheduled');
  assert.equal(STATUS_INFO.scheduled.next, 'en_route');
  assert.equal(STATUS_INFO.en_route.next, 'in_progress');
  assert.equal(STATUS_INFO.in_progress.next, 'done');
  assert.equal(STATUS_INFO.done.next, undefined);
});

test('cotización: limpia líneas y suma el IVU', () => {
  const items = cleanItems([{ name: ' Destape ', qty: '2', price: '$75.50' }, { name: '', price: 9 }, { name: 'Pieza', qty: 0, price: 'abc' }, null]);
  assert.deepEqual(items, [{ name: 'Destape', qty: 2, price: 75.5 }, { name: 'Pieza', qty: 1, price: 0 }]);
  assert.deepEqual(quoteTotals(items, 11.5), { subtotal: 151, tax: 17.37, total: 168.37, taxPct: 11.5 });
  assert.equal(quoteTotals(items, 99).taxPct, 30);
  assert.deepEqual(cleanItems('nada'), []);
});

test('fechas en hora de Puerto Rico', () => {
  assert.equal(prToIso('2026-12-23', '09:30'), '2026-12-23T13:30:00.000Z');
  assert.equal(prToIso('2026-12-23', ''), '2026-12-23T13:00:00.000Z');
  assert.equal(prToIso('mañana', '09:00'), null);
  assert.equal(prDay('2026-12-24T02:00:00.000Z'), '2026-12-23');
  assert.equal(prTime('2026-12-23T13:30:00.000Z'), '9:30 AM');
  assert.equal(prTime('2026-12-23T16:05:00.000Z'), '12:05 PM');
  assert.deepEqual(isoToPrInputs('2026-12-23T13:30:00.000Z'), { date: '2026-12-23', time: '09:30' });
  assert.deepEqual(isoToPrInputs(null), { date: '', time: '' });
  assert.deepEqual(weekDays('2026-12-23'), ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
  assert.equal(weekDays('2026-12-27')[0], '2026-12-21');
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01');
});

test('estadísticas del panel', () => {
  const now = new Date('2026-12-23T16:00:00Z');
  const base = { quote_total: null, quote_status: 'none', invoice_id: null, done_at: null, created_at: '2026-12-01T12:00:00Z', assigned_email: 'tec@x.com' };
  const jobs = [
    { ...base, id: '1', status: 'scheduled', scheduled_at: '2026-12-23T14:00:00Z' },
    { ...base, id: '2', status: 'scheduled', scheduled_at: '2026-12-20T14:00:00Z', assigned_email: null },
    { ...base, id: '3', status: 'done', scheduled_at: '2026-12-10T14:00:00Z', done_at: '2026-12-10T18:00:00Z', quote_status: 'accepted', quote_total: 300 },
    { ...base, id: '4', status: 'new', scheduled_at: null, quote_status: 'sent', quote_total: 120 },
    { ...base, id: '5', status: 'in_progress', scheduled_at: '2026-12-23T12:00:00Z', quote_status: 'rejected', quote_total: 80 },
    { ...base, id: '6', status: 'cancelled', scheduled_at: '2026-12-23T15:00:00Z' },
  ];
  const s = fsmStats(jobs, now);
  assert.equal(s.today, 2);
  assert.equal(s.open, 4);
  assert.equal(s.overdue, 1);
  assert.equal(s.unassigned, 1);
  assert.equal(s.doneMonth, 1);
  assert.equal(s.toInvoice, 1);
  assert.equal(s.winRate, 33);
  assert.equal(s.pipeline, 120);
  assert.equal(s.byStatus.scheduled, 2);
});

test('mapa, WhatsApp y mensajes', () => {
  assert.equal(mapsLink('Calle 1', 'Bayamón'), 'https://www.google.com/maps/dir/?api=1&destination=Calle%201%2C%20Bayam%C3%B3n%2C%20Puerto%20Rico');
  assert.equal(mapsLink('x', 'y', 18.4, -66.1), 'https://www.google.com/maps/dir/?api=1&destination=18.4,-66.1');
  assert.ok(osmEmbed(18.4, -66.15).includes('marker=18.40000%2C-66.15000'));
  assert.equal(waNumber('(787) 555-0102'), '17875550102');
  assert.equal(waNumber(null), '');
  assert.ok(onMyWayText('Handy Plumbing', 'Ana', '9:30 AM').includes('cerca de las 9:30 AM'));
});

test('las tablas nuevas solo se añaden (nada se borra)', () => {
  assert.ok(FSM_SCHEMA.includes('create table if not exists public.service_jobs'));
  assert.ok(FSM_SCHEMA.includes('create table if not exists public.service_job_notes'));
  assert.ok(!/\b(drop|truncate)\b|delete from|alter column/i.test(FSM_SCHEMA));
});
