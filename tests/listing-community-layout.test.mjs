import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('private visit check-in is displayed immediately below the location and hours block', ()=>{
 const page=read('app/negocio/[id]/page.tsx');
 const community=read('app/negocio/[id]/Community.tsx');
 assert.match(page, /<ProfileEssentials\b[^>]*\bmap=\{map\}[^>]*\/>\s*<CheckInBanner\b[^>]*\/>/);
 assert.equal((page.match(/<CheckInBanner\b/g)||[]).length,1);
 assert.match(community,/id="check-in"[\s\S]*?action=\{logVisit\}/);
 assert.match(community,/Historial privado/);
 assert.equal((community.match(/action=\{logVisit\}/g)||[]).length,1);
 assert.match(read('app/actions/community.ts'),/feedback\(path, error \? 'visita-error' : 'visita', '#check-in'\)/);
});
test('questions have a visible call to action, while empty and pending states stay truthful', ()=>{
 const community=read('app/negocio/[id]/Community.tsx');
 assert.match(community,/id="preguntas"[\s\S]*?<summary className=\{styles\.questionButton\}>[\s\S]*?data\.questions\.map/);
 assert.match(community,/data\.pending\.map/);
 assert.match(community,/action=\{askQuestion\}/);
 assert.match(community,/Respuesta del negocio/);
 assert.match(community,/todavía no ha reclamado este perfil/);
});
