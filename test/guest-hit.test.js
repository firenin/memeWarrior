import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../pixel.js', import.meta.url), 'utf8');
const methods = source.slice(source.indexOf('    point(event)'), source.indexOf('    stop() { serial++', source.indexOf('    point(event)')));
for (const width of [390, 1280]) test(`${width}px에서 겹친 캐릭터는 실제 그리기 순서의 맨 앞을 고른다`, () => {
  const VIEW = [6, -6, 288, 212], rect = { x: 10, y: 20, width, height: width * 212 / 288 };
  const picture = { width: 100, height: 100, getContext: () => ({ getImageData: () => ({ data: new Uint8ClampedArray([0, 0, 0, 255]) }) }) };
  const context = { VIEW, FINE_ROOM: 2, canvas: { getBoundingClientRect: () => rect }, list: [{ i: 'guest0' }, { i: 'guest1' }], spot: () => [picture, 0, 0] };
  const hit = vm.runInNewContext(`({${methods}})`, context);
  const point = hit.point({ clientX: rect.x + width * 10 / 288, clientY: rect.y + width * 10 / 288 });
  assert.equal(hit.hit(point), 'guest1');
  context.list.reverse(); assert.equal(hit.hit(point), 'guest0');
});
