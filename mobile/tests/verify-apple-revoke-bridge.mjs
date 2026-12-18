import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=readFileSync(process.argv[2],'utf8');
assert.match(file,/credential\.authorizationCode/,'Obtain Apple’s one-time code to support revocation');
assert.match(file,/body: JSON\.stringify\(\{idToken, nonce, authorizationCode\}\)/,'Send the one-time code to the gated first-party route only');
assert.match(file,/location\.origin !== 'https:\/\/picheapp\.com'/);
assert.match(file,/redirect: 'error'/);
assert.doesNotMatch(file,/print\(|NSLog\(/);
