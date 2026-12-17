import postgres from 'postgres';
import { migrate } from './schema.mjs';
import { migrationTarget } from './migration-target.mjs';

const { url } = migrationTarget(process.argv.slice(2), process.env);
const db = postgres(url, { ssl: 'verify-full', max: 1, prepare: false, connect_timeout: 20 });
try {
  await db.begin(async tx => migrate(tx));
} finally {
  await db.end();
}
