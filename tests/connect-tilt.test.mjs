import test from 'node:test';
import assert from 'node:assert/strict';
import { attachTilt } from '../components/connect/tilt.ts';

test('calibrates, caps movement, yields to a drag and disconnects on unmount', t => {
  const frame = Object.assign(new EventTarget(), {
    style: { setProperty(k,v) { this[k]=v; }, removeProperty(k) { delete this[k]; } },
    closest: () => null,
    getBoundingClientRect: () => ({ width: 320, height: 400, top: 0, left: 0 }),
  });
  const win = Object.assign(new EventTarget(), { screen: { orientation: { angle: 0 } } });
  let draw;
  Object.assign(globalThis, {
    window: win, document: new EventTarget(),
    requestAnimationFrame: cb => { draw=cb; return 1; }, cancelAnimationFrame: () => { draw=null; },
  });
  t.after(() => {
    for (const k of ['window','document','requestAnimationFrame','cancelAnimationFrame']) delete globalThis[k];
  });
  const orient = (beta,gamma) => win.dispatchEvent(Object.assign(new Event('deviceorientation'), { beta, gamma }));
  const end = attachTilt(frame, true);
  orient(null,null); orient(45,0); orient(55,18); draw();
  assert.equal(frame.style['--rx'], '-2.00deg');
  assert.equal(frame.style['--ry'], '5.40deg');
  assert.equal(frame.style['--foil'], '9.8%');
  orient(120,-60); draw();
  assert.equal(frame.style['--ry'], '-6.00deg');
  win.screen.orientation.angle=90;
  orient(0,-85); orient(10,85); draw();
  assert.equal(frame.style['--ry'], '3.00deg');
  const drag = () => frame.dispatchEvent(Object.assign(new Event('pointermove'), { isPrimary:true, clientX:40, clientY:200 }));
  drag(); orient(42,10); draw();
  assert.equal(frame.style['--ry'], '-4.50deg');
  frame.dispatchEvent(new Event('pointercancel')); draw();
  assert.equal(frame.style['--ry'], '0.00deg');
  end(); orient(1,2); drag();
  assert.equal(draw, null);
  assert.equal(frame.style['--ry'], undefined);
  const stop = attachTilt(frame, false);
  orient(0,0); orient(90,20);
  assert.equal(draw, null);
  drag(); draw();
  assert.equal(frame.style['--ry'], '-4.50deg');
  stop();
});
