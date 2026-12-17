import test from 'node:test';
import assert from 'node:assert/strict';
import { migrationTarget } from './migration-target.mjs';

const staging = 'a'.repeat(20);
const production = 'b'.repeat(20);
const url = (ref) => `postgresql://placeholder:placeholder@db.${ref}.supabase.co:5432/postgres`;
const env = {
  PICHEA_MIGRATION_STAGING_PROJECT_REF: staging,
  PICHEA_MIGRATION_PRODUCTION_PROJECT_REF: production,
  PICHEA_MIGRATION_STAGING_DATABASE_URL: url(staging),
  PICHEA_MIGRATION_PRODUCTION_DATABASE_URL: url(production),
};

test('chooses explicit staging credentials even when runtime connection exists', () => {
  assert.deepEqual(migrationTarget(['staging'], { ...env, POSTGRES_URL: url(production) }), { target: 'staging', url: url(staging) });
});
test('requires explicit production confirmation', () => {
  assert.throws(() => migrationTarget(['production'], env));
  assert.equal(migrationTarget(['production', '--confirm-production'], env).url, url(production));
});
test('refuses missing or invalid targets and hosting/CI execution', () => {
  for (const args of [[], ['preview'], ['staging', 'extra']]) {
    assert.throws(() => migrationTarget(args, env));
  }
  for (const src of [{ VERCEL: '1' }, { VERCEL_ENV: 'preview' }, { CI: 'true' }]) {
    assert.throws(() => migrationTarget(['staging'], { ...env, ...src }));
  }
});
test('refuses cross-environment URLs, fallback variables and indistinct project refs', () => {
  assert.throws(() => migrationTarget(['staging'], { ...env, PICHEA_MIGRATION_STAGING_DATABASE_URL: url(production) }));
  assert.throws(() => migrationTarget(['production', '--confirm-production'], { ...env, PICHEA_MIGRATION_PRODUCTION_DATABASE_URL: url(staging) }));
  assert.throws(() => migrationTarget(['staging'], { ...env, PICHEA_MIGRATION_STAGING_DATABASE_URL: undefined, DATABASE_URL: url(staging) }));
  assert.throws(() => migrationTarget(['staging'], { ...env, PICHEA_MIGRATION_STAGING_PROJECT_REF: production }));
});

test('strips connection-string overrides after checking the host', () => {
  const staged = { ...env, PICHEA_MIGRATION_STAGING_DATABASE_URL: url(staging) + '?host=db.' + production + '.supabase.co' };
  assert.equal(migrationTarget(['staging'], staged).url, url(staging));
});
