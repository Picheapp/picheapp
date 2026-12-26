import { NextResponse } from 'next/server';
import { db, getSession } from '@/lib/auth';

// Trabajo largo: no depende del límite corto del resto del sitio.
export const maxDuration = 300;

const OK = new Set(['listings', 'profiles', 'bookings', 'reviews', 'orders', 'invoices', 'payments', 'events', 'tickets', 'classifieds']);

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Respaldo en CSV de una tabla (solo admin del sistema). */
export async function GET(req: Request) {
  const se = await getSession();
  if (!se?.isSys) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const t = new URL(req.url).searchParams.get('t') || '';
  const c = db();
  if (!OK.has(t) || !c) return NextResponse.json({ error: 'Tabla inválida' }, { status: 400 });
  const { data, error } = await c.from(t).select('*').limit(10000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rows = (data as Record<string, unknown>[]) || [];
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const csv = '﻿' + [cols.join(','), ...rows.map((r) => cols.map((k) => cell(r[k])).join(','))].join('\n');
  return new NextResponse(csv, {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="pichea-${t}-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
}
