// 미니미의 몸(minimi.js)과 머리(hair.js)가 함께 쓰는 붓
export const INK = '#3b3030', WIDE = 3.4;
export const HEAD = 'M59 60C59 34 77 24 100 24s41 10 41 36c3 25-15 39-41 39S56 85 59 60z'; // 얼굴 모양
export const n = (v) => +v.toFixed(1), clamp = (v, low, high) => Math.max(low, Math.min(high, v));
export const F = (d, c) => `<path d="${d}" fill="${c}" stroke="${INK}" stroke-width="${WIDE}"/>`; // 테두리가 있는 면
export const P = (d, c, o = 1) => `<path d="${d}" fill="${c}"${o < 1 ? ` opacity="${o}"` : ''}/>`; // 무늬
export const I = (d, w = 2.8, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`; // 선
export const round = (x, y, a, b = a) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${a * 2} 0a${a} ${b} 0 1 0 ${-a * 2} 0z`;
export const flip = (art) => `<g transform="matrix(-1 0 0 1 200 0)">${art}</g>`, mirror = (art) => art + flip(art);
// 달린 것(묶은 머리, 귀, 날개)을 붙은 자리에서 돌린다. sides는 오른쪽 그림을 양쪽에 달고, 같이 흔들리며(sway) 바깥으로 들린다(out)
export const hang = (x, y, deg, art) => (deg ? `<g transform="rotate(${n(deg)} ${x} ${y})">${art}</g>` : art);
export const sides = (x, y, sway, out, art) => hang(x, y, sway - out, art) + flip(hang(x, y, -sway - out, art));
