import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanColor, cssRgb, imageInfo, luminance, palette } from '../lib/connect-brand.ts';

const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
test('accepts only six digit colors', () => {
  assert.equal(cleanColor('#A3182B'), '#a3182b');
  for (const bad of ['red', '#fff', '#12345g', 'url(x)', null, undefined]) assert.equal(cleanColor(bad), null);
  assert.equal(cssRgb('#0b6fb8'), 'rgb(11, 111, 184)');
});
test('keeps text and labels readable on any background', () => {
  for (let i = 0; i < 4096; i++) {
    const c = '#' + [i >> 8, (i >> 4) & 15, i & 15].map(v => (v * 17).toString(16).padStart(2, '0')).join(''), p = palette(c);
    assert.ok(contrast(p.bg, p.fg) >= 4.5, c + ' text');
    assert.ok(contrast(p.bg, p.label) >= 3, c + ' label ' + contrast(p.bg, p.label));
    assert.ok(contrast(p.end, p.fg) >= 3, c + ' strip');
  }
  assert.equal(palette('#f4c430', '#f4c430').end, '#f4c430');
});
test('reads image type from bytes and refuses anything else', () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  assert.deepEqual(imageInfo(png), { type: 'image/png', width: 1, height: 1 });
  assert.equal(imageInfo(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null);
  assert.equal(imageInfo(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), null);
  const huge = Buffer.from(png); huge.writeUInt32BE(90000, 16);
  assert.equal(imageInfo(huge), null);
});
