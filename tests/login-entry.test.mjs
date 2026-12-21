import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('public login keeps account actions and adds an accessible guest path',()=>{
 const page=read('app/entrar/page.tsx');
 assert.match(page,/<AuthForm presentation="entry" next=\{destination\} initialSignup=\{sp\.modo === 'registro' && selected === 'usuario'\} \/>/);
 assert.match(page,/href="\/"[^>]+className="pichea-entry-guest"/);
 assert.match(page,/href="\/privacidad"/);
 const auth=read('app/entrar/AuthForm.tsx');
 for(const m of ['signInWithPassword','resetPasswordForEmail','signUp','safeNext']) assert(auth.includes(m));
 assert.match(auth,/appearance=\{presentation\}/);
 const social=read('app/entrar/SocialLogin.tsx');
 assert.match(social,/inlineApple\(\)\?\.postMessage\('signIn'\)/);
 assert.match(social,/appearance === 'entry' \? \['apple', 'google'\]/);
});


test('the watermark and reflection are decorative and motion is opt-in',()=>{const page=fileSafe('app/entrar/page.tsx');const css=fileSafe('app/entrar/entry.css');assert.match(page,/pichea-entry-watermark[^>]+alt="" aria-hidden="true"/);assert.match(css,/prefers-reduced-motion:no-preference/);assert.match(css,/pichea-entry-sheen 3\.6s/);});
function fileSafe(p){return read(p);}
