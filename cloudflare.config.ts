import { bindings, defineConfig, triggers } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'pichea-migration-c041',
    entrypoint: './workers/beta.mjs',
    compatibilityDate: '2026-09-17',
    compatibilityFlags: ['nodejs_compat', 'global_fetch_strictly_public'],
    workersDev: true,
    env: {
      ASSETS: bindings.assets(),
      PICHEA_STAGE: bindings.text('beta'),
    },
    triggers: [triggers.scheduled({ schedule: '*/15 * * * *' })],
  },
});
