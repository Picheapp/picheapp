import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('public login keeps account actions and adds an accessible guest path',()=>{
 const page=read('app/entrar/page.tsx');
 assert.match(page,/<AuthForm presentation="entry"\s*\/>/);
 assert.match(page,/href="\/"[^>]+className="pichea-entry-guest"/);
 assert.match(page,/href="\/privacidad"/);
 const auth=read('app/entrar/AuthForm.tsx');
 for(const m of ['signInWithPassword','resetPasswordForEmail','signUp','safeNext']) assert(auth.includes(m));
 assert.match(auth,/appearance=\{presentation\}/);
 const social=read('app/entrar/SocialLogin.tsx');
 assert.match(social,/inlineApple\(\)\?\.postMessage\('signIn'\)/);
 assert.match(social,/appearance === 'entry' \? \['apple', 'google'\]/);
});
