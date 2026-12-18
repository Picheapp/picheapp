import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash, generateKeyPairSync } from 'node:crypto';
import { appleClientSecret, appleExchange, appleRevoke, openAppleToken, sealAppleToken, validateAppleExchangeIdentity } from '../lib/apple-revocation.ts';
import { handleAppleNative } from '../lib/apple-native.ts';
const cfg = {clientId:'com.picheapp.picheapp',clientSecret:'mock.jwt.secret',key:Buffer.alloc(32,7)};
const raw='a'.repeat(32), sub='apple-user', now=2000;
const claim={ iss:'https://appleid.apple.com',aud:cfg.clientId,sub,nonce:createHash('sha256').update(raw).digest('hex'),exp:3000 };
const jwt=(x)=>'header.'+Buffer.from(JSON.stringify(x)).toString('base64url')+'.sig';
test('native Apple ignores expired or web secrets and signs a replacement when possible', () => {
  const valid = { sub:cfg.clientId, aud:'https://appleid.apple.com', exp:3600 };
  const env = { APPLE_NATIVE_CLIENT_ID:cfg.clientId, APPLE_NATIVE_CLIENT_SECRET:jwt(valid) };
  assert.equal(appleClientSecret(env, now), jwt(valid));
  const key = generateKeyPairSync('ec', { namedCurve:'P-256' }).privateKey.export({format:'pem',type:'pkcs8'});
  for (const token of [jwt({...valid,exp:1}), jwt({...valid,sub:'web'}), jwt({...valid,aud:'other'}), 'bad.jwt.secret']) {
    const expired = { ...env, APPLE_NATIVE_CLIENT_SECRET:token };
    assert.throws(() => appleClientSecret(expired, now));
    const renewed = appleClientSecret({...expired, APPLE_TEAM_ID:'ABCDEFGHIJ', APPLE_KEY_ID:'0123456789',
      APPLE_NATIVE_PRIVATE_KEY:key}, now);
    const payload = JSON.parse(Buffer.from(renewed.split('.')[1], 'base64url'));
    assert.equal(payload.sub,cfg.clientId);
    assert.ok(payload.exp > now / 1000);
  }
});
test('code exchange claims must bind to the verified subject, audience, issuer and nonce',()=>{
  assert.doesNotThrow(()=>validateAppleExchangeIdentity(jwt(claim),jwt(claim),sub,raw,cfg.clientId,now));
  for(const patch of [{sub:'different'},{aud:'other.app'},{iss:'https://evil.invalid'},{nonce:'wrong'},{exp:0}])
    assert.throws(()=>validateAppleExchangeIdentity(jwt(claim),jwt({...claim,...patch}),sub,raw,cfg.clientId,now));
  assert.throws(()=>validateAppleExchangeIdentity(jwt({...claim,nonce:'wrong'}),jwt(claim),sub,raw,cfg.clientId,now));
});
test('AES-GCM ciphertext is randomized, not plaintext, and bound to the account',()=>{
  const token='private-refresh-token';
  const one=sealAppleToken(token,'u1',cfg).tokenCiphertext;
  const two=sealAppleToken(token,'u1',cfg).tokenCiphertext;
  assert.notEqual(one,two);assert.ok(!one.includes(token));
  assert.equal(openAppleToken(one,'u1',cfg),token);
  assert.throws(()=>openAppleToken(one,'u2',cfg));
});
test('Apple form exchange/revocation send only to fixed HTTPS paths and reject failures',async()=>{
  const direct=await appleExchange('fixture-code',cfg,async(url,init)=>{
    assert.equal(url,'https://appleid.apple.com/auth/token');
    assert.equal(init.redirect,'error');
    assert.equal(init.body.get('grant_type'),'authorization_code');
    assert.equal(init.body.get('code'),'fixture-code');
    return Response.json({id_token:jwt(claim),refresh_token:'fixture-token'});
  });
  const encrypted=sealAppleToken(direct.refreshToken,'u1',cfg).tokenCiphertext;
  await appleRevoke(encrypted,'u1',cfg,async(url,init)=>{
    assert.equal(url,'https://appleid.apple.com/auth/revoke');
    assert.equal(init.body.get('token'),'fixture-token');
    assert.equal(init.body.get('token_type_hint'),'refresh_token');
    return new Response(null,{status:200});
  });
  await assert.rejects(appleRevoke(encrypted,'u1',cfg,async()=>new Response(null,{status:503})),/pending/);
});
const req=(payload)=>new Request('https://picheapp.com/api/auth/apple-native',{method:'POST',headers:{Origin:'https://picheapp.com','Content-Type':'application/json'},body:JSON.stringify(payload)});
test('rollout toggles enforce valid third field without disrupting older requests when off',async()=>{
  const payload={idToken:jwt(claim),nonce:raw};
  assert.equal((await handleAppleNative(req(payload),async()=>true)).status,200);
  assert.equal((await handleAppleNative(req(payload),async()=>assert.fail(),true)).status,400);
  assert.equal((await handleAppleNative(req({...payload,authorizationCode:' bad'}),async()=>assert.fail(),true)).status,400);
  assert.equal((await handleAppleNative(req({...payload,authorizationCode:'fixture-code.123'}),async(_id,_n,c)=>c==='fixture-code.123',true)).status,200);
});
