// 내 미니룸 꾸미기. 가구 그림, 놓을 수 있는 자리, 저장 값 검사를 화면과 서버가 함께 쓴다.
// 바닥은 안쪽 모서리에서 오른쪽 아래(u)와 왼쪽 아래(v)로 재고, 벽은 모서리에서 떨어진 거리(s)와 높이(h)로 잰다.
const K = 0.417, SIDE = 130, TALL = 80;
const shade = (hex, by) => `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * by))).toString(16).padStart(2, '0')).join('')}`;
const at = (u, v, z = 0) => `${+(u - v).toFixed(1)} ${+(K * (u + v) - z).toFixed(1)}`;
const quad = (points, fill, line = shade(fill, 0.74)) => `<path d="M${points.join('L')}z" fill="${fill}" stroke="${line}" stroke-width=".8"/>`;
// 상자 하나: 윗면, 왼쪽 앞면, 오른쪽 앞면
const box = (u, v, z, a, b, h, c) => quad([at(u, v + b, z), at(u + a, v + b, z), at(u + a, v + b, z + h), at(u, v + b, z + h)], shade(c, 0.9), shade(c, 0.68))
  + quad([at(u + a, v, z), at(u + a, v + b, z), at(u + a, v + b, z + h), at(u + a, v, z + h)], shade(c, 0.78), shade(c, 0.68))
  + quad([at(u, v, z + h), at(u + a, v, z + h), at(u + a, v + b, z + h), at(u, v + b, z + h)], c, shade(c, 0.68));
// 왼쪽 앞면(v가 일정한 면)에 붙는 판
const front = (v, u, z, w, h, c, line) => quad([at(u, v, z), at(u + w, v, z), at(u + w, v, z + h), at(u, v, z + h)], c, line);
const right = (u, v, z, w, h, c, line) => quad([at(u, v, z), at(u, v + w, z), at(u, v + w, z + h), at(u, v, z + h)], c, line);
const disc = (u, v, z, r, c, line = shade(c, 0.74)) => { const [x, y] = at(u, v, z).split(' '); return `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${+(r * 0.44).toFixed(1)}" fill="${c}" stroke="${line}" stroke-width=".8"/>`; };
const legs = (a, b, h, c) => [[-a, -b], [a - 3, -b], [-a, b - 3], [a - 3, b - 3]].map(([u, v]) => box(u, v, 0, 3, 3, h, c)).join('');
const shadow = (r) => `<ellipse cy="1" rx="${r}" ry="${r * 0.4}" fill="#5b4630" opacity=".18"/>`;
const books = (v, z, from, colors) => colors.map((c, i) => front(v, from + i * 4, z, 3.4, 8 + (i * 5) % 4, c)).join('');

// size: 바닥에서 차지하는 u·v 길이. top: 작은 물건을 올릴 수 있는 높이. small: 올릴 수 있는 물건. flat: 깔개
const FLOOR = {
  bed: { name: '침대', size: [40, 66], art: box(-20, -33, 0, 40, 66, 8, '#b98a5f') + box(-20, -33, 8, 40, 4, 16, '#b98a5f') + box(-18, -28, 8, 36, 60, 7, '#fffaf0') + box(-18, -10, 9, 36, 42, 7, '#9cc3d8') + box(-13, -26, 15, 26, 11, 4, '#ffffff') },
  bedpink: { name: '분홍 침대', size: [40, 66], art: box(-20, -33, 0, 40, 66, 8, '#f3d9dc') + box(-20, -33, 8, 40, 4, 16, '#f3d9dc') + box(-18, -28, 8, 36, 60, 7, '#fffaf0') + box(-18, -10, 9, 36, 42, 7, '#f09ab0') + box(-13, -26, 15, 26, 11, 4, '#ffffff') },
  sofa: { name: '소파', size: [58, 26], art: box(-29, -13, 0, 58, 7, 25, '#a0c5cc') + box(-29, -6, 0, 6, 19, 17, '#a0c5cc') + box(-23, -6, 0, 46, 19, 11, '#c1dbe0') + box(23, -6, 0, 6, 19, 17, '#a0c5cc') },
  sofared: { name: '빨간 소파', size: [58, 26], art: box(-29, -13, 0, 58, 7, 25, '#d9604f') + box(-29, -6, 0, 6, 19, 17, '#d9604f') + box(-23, -6, 0, 46, 19, 11, '#ef8a76') + box(23, -6, 0, 6, 19, 17, '#d9604f') },
  beanbag: { name: '빈백', size: [26, 26], art: `${shadow(18)}<path d="M-17-3C-18-14-8-25 2-24c9 1 16 10 16 20 0 8-34 9-35 1z" fill="#f0b45a" stroke="#c0842f"/><path d="M-8-19c4 5 12 6 17 1" fill="none" stroke="#c0842f"/>` },
  chair: { name: '의자', size: [16, 16], art: legs(8, 8, 12, '#a87a4f') + box(-8, -8, 12, 16, 16, 3, '#d3a878') + box(-8, -8, 15, 16, 3, 17, '#d3a878') },
  table: { name: '낮은 탁자', size: [46, 26], top: 14, art: legs(22, 12, 11, '#a98058') + box(-23, -13, 11, 46, 26, 3, '#dcb98b') },
  whitetable: { name: '하얀 탁자', size: [30, 30], top: 14, art: legs(14, 14, 11, '#d8d0c4') + box(-15, -15, 11, 30, 30, 3, '#fffdf6') },
  desk: { name: '컴퓨터 책상', size: [50, 24], art: box(-25, -12, 0, 4, 24, 20, '#b98f63') + box(21, -12, 0, 4, 24, 20, '#b98f63') + box(-25, -12, 20, 50, 24, 3, '#dcb98b') + box(-10, -9, 23, 22, 14, 18, '#e9e3d2') + front(5, -8, 26, 18, 13, '#5aa0c4') + front(5, -6, 34, 9, 1.4, '#ffffff', 'none') + front(5, -6, 31, 12, 1.4, '#ffffff', 'none') + box(-12, 6, 23, 20, 5, 1.5, '#f6f1e4') + box(14, 5, 23, 4, 5, 1.5, '#f6f1e4') },
  bookcase: { name: '책장', size: [36, 13], top: 56, art: box(-18, -6.5, 0, 36, 13, 56, '#c49a6b') + [3, 20, 37].map((z) => front(6.5, -16, z, 32, 15, '#7f5d3d')).join('') + books(6.5, 3, -14, ['#d8735f', '#e8b84f', '#7aa98a', '#6f9fc0', '#b78ac0']) + books(6.5, 20, -8, ['#6f9fc0', '#f0d9b0', '#d8735f', '#7aa98a', '#e8b84f']) + books(6.5, 37, -15, ['#b78ac0', '#7aa98a', '#e8b84f', '#d8735f']) },
  drawers: { name: '서랍장', size: [32, 18], top: 30, art: box(-16, -9, 0, 32, 18, 30, '#f2e3c6') + [3, 12, 21].map((z) => front(9, -14, z, 28, 7, '#fff6e2') + front(9, -2, z + 3, 4, 1.6, '#b98f63')).join('') },
  tv: { name: '배불뚝이 TV', beat: 'glow', size: [38, 24], art: box(-19, -12, 0, 38, 24, 12, '#a97c52') + box(-15, -9, 12, 30, 18, 24, '#5e5a5c') + front(9, -13, 16, 20, 17, '#9fd0d8') + front(9, -11, 27, 6, 3, '#e4f6f7', 'none') + front(9, 10, 27, 3, 3, '#d9d2c4') + front(9, 10, 21, 3, 3, '#d9d2c4') + '<path d="M-2-37-12-56M2-37l9-18" stroke="#6d686a" stroke-width="1.2"/>' },
  piano: { name: '피아노', size: [54, 22], top: 38, art: box(-27, -11, 0, 54, 10, 38, '#5b4038') + box(-27, -1, 0, 4, 12, 20, '#5b4038') + box(23, -1, 0, 4, 12, 20, '#5b4038') + box(-27, -1, 17, 54, 12, 4, '#6d4d43') + box(-24, 3, 21, 48, 8, 1, '#fffdf6') + Array.from({ length: 11 }, (_, i) => box(-22 + i * 4.3, 3, 22, 2, 4, 1, '#3a2c2a')).join('') + front(-1, -9, 27, 18, 8, '#fffdf6') },
  arcade: { name: '오락기', beat: 'glow', size: [24, 26], art: box(-12, -13, 0, 24, 26, 26, '#4f6fae') + box(-12, -13, 26, 24, 17, 30, '#4f6fae') + front(4, -9, 32, 18, 14, '#1f2a44') + front(4, -5, 39, 3, 3, '#ffd86b', 'none') + front(4, 3, 35, 3, 3, '#ff7f9f', 'none') + front(4, -9, 49, 18, 5, '#ffd86b') + box(-10, 6, 26, 20, 5, 1, '#2b3c66') + disc(-4, 9, 30, 2, '#e8475f') + disc(4, 9, 27.5, 1.6, '#ffd86b') + front(13, -6, 8, 12, 10, '#2b3c66') },
  speaker: { name: '스피커', beat: 'sound', size: [17, 15], top: 38, art: box(-8.5, -7.5, 0, 17, 15, 38, '#5a4a44') + '<g transform="matrix(1 .417 0 1 -7.5 3.1)"><circle cy="-13" r="6" fill="#2d2624" stroke="#8c7a70"/><circle cy="-13" r="2.2" fill="#8c7a70"/><circle cy="-28" r="3.6" fill="#2d2624" stroke="#8c7a70"/></g>' },
  lamp: { name: '스탠드 조명', beat: 'glow', size: [14, 14], art: `<circle cy="-46" r="20" fill="#ffe9a0" opacity=".28"/>${disc(0, 0, 0, 8, '#8a7360')}<path d="M-1.300-40h2.600V0h-2.600z" fill="#8a7360"/><path d="M-6-56H6l6 17h-24z" fill="#ffe6a3" stroke="#c9a54f"/>` },
  plant: { name: '화분', size: [14, 14], small: true, art: `${shadow(9)}<path d="M0-14c-3-8-12-9-13-16 8-1 13 4 13 10 0-9 2-17 9-19 3 8-2 15-7 19 5-4 11-5 14-1-3 6-10 7-16 7z" fill="#7fa877" stroke="#567c52"/><path d="M-7-14H7L5 0H-5z" fill="#d7956c" stroke="#a5653f"/>` },
  cactus: { name: '선인장', size: [10, 10], small: true, art: `${shadow(7)}<path d="M-3-8v-14q3-4 6 0v14zM-8-18v5q0 3 5 3M8-20v5q0 3-5 3" fill="#7fb08a" stroke="#4f7f5c" stroke-width="1.500"/><path d="M-6-9H6L4 0H-4z" fill="#f0d9b0" stroke="#b5935f"/><circle cy="-24" r="2" fill="#f58aa5"/>` },
  tree: { name: '크리스마스트리', size: [24, 24], art: `${shadow(15)}<path d="M-3-9h6v9h-6z" fill="#8a6547"/><path d="M0-58 12-38H7l9 14h-6L20-8h-40l10-16h-6l9-14h-5z" fill="#5f9070" stroke="#3f6b4e"/><path d="m0-64 2 4h4l-3 3 1 5-4-3-4 3 1-5-3-3h4z" fill="#ffd966"/><g fill="#e0685f"><circle cx="-5" cy="-34" r="2"/><circle cx="7" cy="-21" r="2"/><circle cx="-10" cy="-12" r="2"/></g><g fill="#f6e3a4"><circle cx="4" cy="-42" r="1.700"/><circle cx="-4" cy="-22" r="1.700"/><circle cx="10" cy="-11" r="1.700"/></g>` },
  balloons: { name: '하트 풍선', size: [12, 12], art: `${shadow(7)}<path d="M0-3C-3-20 4-28-6-38M0-3c2-12 6-20 9-28" fill="none" stroke="#b78a94"/><path d="M-6-37c-14-8-10-20-4-19 3 0 4 3 4 3s2-3 5-3c6 0 8 12-5 19z" fill="#ef7d98" stroke="#c4556f"/><path d="M10-30C1-36 3-45 7-45c2 0 3 2 3 2s2-2 4-2c5 0 5 9-4 15z" fill="#a9cfe6" stroke="#7399b2"/><path d="M-5-6H5v6H-5z" fill="#d99fae"/>` },
  guitar: { name: '기타', size: [14, 14], art: `${shadow(9)}<path d="M-1.500-46h3v24h-3z" fill="#5a3a28"/><path d="M-3-51h6v6h-6z" fill="#3b271c"/><path d="M-7-24c-3 5 1 7-2 12-3 7 3 11 9 11s12-4 9-11c-3-5 1-7-2-12-3-3-11-3-14 0z" fill="#e6b063" stroke="#a5712d"/><circle cy="-15" r="3" fill="#5a3a28"/><path d="M-4.500-7h9v2h-9z" fill="#5a3a28"/>` },
  mic: { name: '스탠드 마이크', size: [12, 12], art: `${disc(0, 0, 0, 7, '#4d4a52')}<path d="M-1-40h2V0h-2z" fill="#6d6a74"/><path d="m0-40 7-5" stroke="#6d6a74" stroke-width="2"/><path d="M5-50h5v8H5z" fill="#4d4a52"/><circle cx="7.500" cy="-51" r="4" fill="#c9c6d0" stroke="#6d6a74"/>` },
  fan: { name: '선풍기', size: [14, 14], art: `${disc(0, 0, 0, 9, '#e6f0f0')}<path d="M-1.500-24h3V0h-3z" fill="#b9cdd0"/><circle cy="-33" r="12" fill="#f7fbfb" stroke="#86a9b0" stroke-width="1.300"/><path d="M0-33c-7-2-8-9-2-10 3 2 3 6 2 10zm0 0c5-5 11-1 9 4-3 2-6 0-9-4zm0 0c1 7-5 10-9 6 0-4 4-6 9-6z" fill="#8cc7d3"/><circle cy="-33" r="2" fill="#5d8d98"/>` },
  heater: { name: '빨간 난로', size: [22, 14], art: box(-11, -7, 2, 22, 14, 24, '#d8574a') + front(7, -8, 6, 16, 14, '#ffd98a') + [8, 12, 16].map((z) => front(7, -8, z, 16, 1.4, '#e8793f', 'none')).join('') },
  boombox: { name: '카세트 라디오', beat: 'sound', size: [28, 10], small: true, art: box(-14, -5, 0, 28, 10, 14, '#5d6570') + '<g transform="matrix(1 .417 0 1 -5 2.1)"><circle cx="-9" cy="-6" r="4" fill="#2c3138" stroke="#aab4be"/><circle cx="9" cy="-6" r="4" fill="#2c3138" stroke="#aab4be"/><path d="M-4-10h8v6h-8z" fill="#f1d9a8"/></g><path d="M-14-13v-6l24 10v6" fill="none" stroke="#5d6570" stroke-width="1.500"/>' },
  turntable: { name: '턴테이블', beat: 'sound', size: [24, 18], small: true, art: box(-12, -9, 0, 24, 18, 5, '#efe3cb') + disc(-2, 0, 5.5, 9, '#2c2830') + disc(-2, 0, 6, 3, '#ef8a5a') + '<path d="M10-8 4-3" stroke="#8a7a68" stroke-width="1.600"/>' },
  cds: { name: 'CD 더미', size: [12, 12], small: true, art: ['#ef9aa8', '#8fc4cf', '#f2cd6e', '#a99ad0', '#8fbf95'].map((c, i) => box(-6 + i % 2, -6, i * 3, 12, 12, 3, c)).join('') },
  phone: { name: '전화기', size: [16, 12], small: true, art: box(-8, -6, 0, 16, 12, 5, '#f4a6a0') + disc(0, 1, 5.5, 4, '#fff6ee') + '<path d="M-10-9q0-5 5-4l12 5q4 2 2 6l-3-1q0-2-2-3l-8-3q-3-1-3 1z" fill="#e4776f" stroke="#ab4c45"/>' },
  cake: { name: '케이크', size: [14, 14], small: true, art: `${disc(0, 0, 0, 11, '#ffffff', '#cbb9a4')}<path d="M-8-9v8a8 3.500 0 0 0 16 0v-8z" fill="#ffe3ea" stroke="#d99fae"/><ellipse cy="-9" rx="8" ry="3.500" fill="#fff" stroke="#d99fae"/><path d="M-1-18h2v8h-2z" fill="#e8748f"/><path d="M0-23c2 3 2 5 0 5s-2-2 0-5z" fill="#ffc64d"/>` },
  gift: { name: '선물 상자', size: [14, 14], small: true, art: box(-7, -7, 0, 14, 14, 12, '#7fb7c9') + front(7, -1.5, 0, 3, 12, '#ffe08a', 'none') + right(7, -1.5, 0, 3, 12, '#f0c95f', 'none') + '<path d="M0-13c-8-7-10 1 0 1 10 0 8-8 0-1z" fill="#ffe08a" stroke="#c9a03f"/>' },
  teddy: { name: '곰 인형', beat: 'hop', size: [14, 14], small: true, art: `${shadow(10)}<g fill="#c99461" stroke="#8f6238"><circle cx="-6" cy="-23" r="3"/><circle cx="6" cy="-23" r="3"/><ellipse cy="-6" rx="8" ry="7"/><circle cy="-17" r="7.500"/><ellipse cx="-7" cy="-1" rx="4" ry="3"/><ellipse cx="7" cy="-1" rx="4" ry="3"/></g><ellipse cy="-15" rx="3.500" ry="2.600" fill="#f3d9b6"/><path d="M-4-19h1.600v1.600H-4zM2.400-19H4v1.600H2.400zM-1-16.500h2v1.400h-2z" fill="#4d3522"/>` },
  cat: { name: '하얀 고양이', beat: 'hop', size: [18, 12], art: '<ellipse cy="1" rx="12" ry="4" fill="#5b4630" opacity=".18"/><path d="M7-2C15-2 16-9 13-13" fill="none" stroke="#3b3030" stroke-width="4.600"/><path d="M7-2C15-2 16-9 13-13" fill="none" stroke="#fff3df" stroke-width="2.400"/><path d="M-8 1C-10-9-4-12 0-12S10-9 8 1Q0 3-8 1z" fill="#fff3df" stroke="#cdbb9c"/><path d="M-11-14v-9l6 4q5-1 10 0l6-4v9c0 8-5 10-11 10s-11-2-11-10z" fill="#fff3df" stroke="#cdbb9c"/><path d="M-5.500-14.500h2v2.500h-2zM3.500-14.500h2v2.500h-2z" fill="#3b3030"/><ellipse cx="-7.500" cy="-10" rx="1.800" ry="1.100" fill="#ff9a8e"/><ellipse cx="7.500" cy="-10" rx="1.800" ry="1.100" fill="#ff9a8e"/><path d="M-2.200-10.800q1.100 1.500 2.200 0 1.100 1.500 2.200 0" fill="none" stroke="#3b3030" stroke-width="1"/>' },
  dog: { name: '강아지', beat: 'hop', size: [20, 12], art: '<ellipse cy="1" rx="12" ry="4" fill="#5b4630" opacity=".18"/><path d="M8-4q7-2 6-8" fill="none" stroke="#3b3030" stroke-width="5"/><path d="M8-4q7-2 6-8" fill="none" stroke="#f0bd7c" stroke-width="2.800"/><path d="M-8 1C-10-9-4-12 0-12S10-9 8 1Q0 3-8 1z" fill="#f0bd7c" stroke="#a9763c"/><ellipse cy="-3" rx="4.500" ry="4" fill="#fff3df"/><path d="M-10-16c0-6 5-8 10-8s10 2 10 8-4 11-10 11-10-5-10-11z" fill="#f0bd7c" stroke="#a9763c"/><path d="M-8-22c-6 0-7 8-5 13 4 1 5-3 5-7zM8-22c6 0 7 8 5 13-4 1-5-3-5-7z" fill="#b57c43" stroke="#7a4f28"/><ellipse cy="-10.500" rx="4.600" ry="3.600" fill="#fff3df"/><path d="M-5.500-16h2v2.500h-2zM3.500-16h2v2.500h-2zM-1.500-13h3v2h-3z" fill="#3b3030"/><path d="M-2.200-9.500q1.100 1.500 2.200 0 1.100 1.500 2.200 0" fill="none" stroke="#3b3030" stroke-width="1"/>' },
  rug: { name: '네모 러그', size: [58, 44], flat: true, art: quad([at(-29, -22), at(29, -22), at(29, 22), at(-29, 22)], '#e6b7a0') + quad([at(-24, -17), at(24, -17), at(24, 17), at(-24, 17)], '#f6dcc6') },
  rugblue: { name: '줄무늬 러그', size: [58, 44], flat: true, art: Array.from({ length: 6 }, (_, i) => quad([at(-29 + i * 9.67, -22), at(-19.33 + i * 9.67, -22), at(-19.33 + i * 9.67, 22), at(-29 + i * 9.67, 22)], i % 2 ? '#f5efe0' : '#8fb7c9')).join('') },
  rugheart: { name: '하트 러그', size: [44, 44], flat: true, art: '<path d="M0 17C-46-1-34-19-17-16-6-15 0-8 0-8s6-7 17-8c17-3 29 15-17 33z" fill="#f2a3b5" stroke="#cf7289"/>' },
  ruground: { name: '둥근 러그', size: [44, 44], flat: true, art: disc(0, 0, 0, 40, '#a9c9a4') + disc(0, 0, 0, 31, '#d8e8cd') + disc(0, 0, 0, 16, '#a9c9a4') },
};
// 벽에 거는 것은 정면으로 그리고, 거는 벽에 맞춰 기울인다
const WALL = {
  poster: { name: '가수 포스터', size: [22, 30], art: '<path d="M-11-15h22v30h-22z" fill="#f5c3cd" stroke="#b27482"/><circle cy="-3" r="5" fill="#fbe0c8"/><path d="M-6-2q-1-9 6-9t6 9l-2-3h-8z" fill="#5a3f3a"/><path d="M-8 9q1-7 8-7t8 7z" fill="#7a6fb0"/><path d="M-7 11h14" stroke="#b2455f" stroke-width="2"/>' },
  bandposter: { name: '밴드 포스터', size: [24, 30], art: '<path d="M-12-15h24v30h-24z" fill="#33405e" stroke="#1f2940"/><path d="M-9 8h18M-7 11h14" stroke="#ffd86b" stroke-width="1.500"/><g fill="#ffb27a"><circle cx="-6" cy="-6" r="2.500"/><circle cy="-8" r="2.500"/><circle cx="6" cy="-6" r="2.500"/></g><path d="M-9 4v-6h6v6zm6-2v-6h6v8zm6 2v-6h6v6z" fill="#e8475f"/>' },
  photo: { name: '사진 액자', size: [22, 18], art: '<path d="M-11-9h22V9h-22z" fill="#c79a66" stroke="#8d6637"/><path d="M-8-6H8V6H-8z" fill="#cfe5ea"/><path d="M-8 6 -2-1 2 3 5 0l3 4v2z" fill="#8db58a"/><circle cx="4" cy="-3" r="1.600" fill="#ffd86b"/>' },
  polaroids: { name: '폴라로이드', size: [40, 18], art: '<path d="M-20-8Q0-2 20-8" fill="none" stroke="#8d7a66"/><g stroke="#cbbfae" fill="#fff"><path d="M-17-7h9V6h-9z"/><path d="M-4.500-5h9V8h-9z"/><path d="M8-7h9V6H8z"/></g><path d="M-15.500-5.500h6v7h-6z" fill="#f0a58f"/><path d="M-3-3.500h6v7h-6z" fill="#8fc0cf"/><path d="M9.500-5.500h6v7h-6z" fill="#b8cf8f"/>' },
  clock: { name: '벽시계', size: [18, 18], art: '<circle r="9" fill="#d9785f" stroke="#9c4b36"/><circle r="6.800" fill="#fffdf6"/><path d="M0-5v5l3.500 2" fill="none" stroke="#4d4239" stroke-width="1.300"/>' },
  lp: { name: 'LP판', size: [20, 20], art: '<circle r="10" fill="#2f2a33"/><circle r="7" fill="none" stroke="#5b5461" stroke-width=".7"/><circle r="3.300" fill="#ef8a5a"/><circle r=".8" fill="#fff"/>' },
  calendar: { name: '달력', size: [18, 22], art: '<path d="M-9-11H9v22H-9z" fill="#fff" stroke="#b9ab98"/><path d="M-9-11H9v6H-9z" fill="#df6a5a"/><path d="M-6-1h2M-1-1h2M4-1h2M-6 3h2M-1 3h2M4 3h2M-6 7h2M-1 7h2" stroke="#8d8172" stroke-width="1.600"/>' },
  mirror: { name: '거울', size: [16, 28], art: '<ellipse rx="8" ry="14" fill="#c79a66" stroke="#8d6637"/><ellipse rx="6" ry="11.800" fill="#dff0f2"/><path d="m-3-5 5-5M-3 1l7-7" stroke="#fff" stroke-width="1.500"/>' },
  shelf: { name: '벽 선반', size: [34, 18], art: '<path d="M-17 5h34v3h-34z" fill="#c79a66" stroke="#8d6637" stroke-width=".7"/><path d="M-14-5h3.500V5H-14z" fill="#d8735f"/><path d="M-10-7h3.500V5H-10z" fill="#6f9fc0"/><path d="M-6-4h3.500v9H-6z" fill="#e8b84f"/><path d="M3 0h6v5H3z" fill="#f0d9b0"/><path d="M6 0c-5-3-3-8 0-8s5 5 0 8z" fill="#7fa877"/>' },
  lights: { name: '꼬마 전구', beat: 'blink', size: [60, 14], art: `<path d="M-30-6q15 12 30 0q15 12 30 0" fill="none" stroke="#6d5a4a"/>${['#ffd86b', '#ff9eb5', '#9be3e0', '#ffd86b', '#ff9eb5', '#9be3e0'].map((c, i) => `<circle cx="${-25 + i * 10}" cy="${[-1, 2, -1, -1, 2, -1][i]}" r="2.600" fill="${c}"/>`).join('')}` },
  neon: { name: '네온 하트', beat: 'glow', size: [24, 20], art: '<path d="M0 12C-23-2-12-18 0-9 12-18 23-2 0 12z" fill="#ff7fb040"/><path d="M0 9.500C-19-2-10-14 0-5.500 10-14 19-2 0 9.500z" fill="#ff4f95"/><path d="M0 6C-13-2-7-10 0-2.500 7-10 13-2 0 6z" fill="#ffe3ef"/>' },
  flag: { name: '가랜드', size: [56, 16], art: `<path d="M-28-7Q0 3 28-7" fill="none" stroke="#8d7a66"/>${['#ef9aa8', '#f2cd6e', '#8fc4cf', '#a9c98f', '#c3a5dc'].map((c, i) => `<path d="M${-24 + i * 10}-${[5, 3.5, 2.8, 3.5, 5][i]}h8l-4 9z" fill="${c}"/>`).join('')}` },
};

const COLORS = {
  wall: [['#f1f0ea', '흰 벽지'], ['#f4e5cd', '크림'], ['#fadce2', '분홍'], ['#d9e8c6', '연두'], ['#cfe2ea', '하늘'], ['#e0d6ee', '연보라'], ['#f6d9b4', '살구'], ['#f3e08f', '노랑'], ['#9aa7c4', '파랑'], ['#8f8fb5', '밤 보라'], ['#b7746a', '벽돌'], ['#6f8a7c', '진초록']],
  floor: [['#ddd6c8', '밝은 회색'], ['#dbbf96', '나무'], ['#b97f58', '진한 나무'], ['#8f6a50', '호두나무'], ['#f0e6d6', '흰 나무'], ['#e2c3a4', '살구'], ['#c4cfc0', '연두 장판'], ['#b9c7d2', '하늘 장판'], ['#edc7cf', '분홍 장판'], ['#a08a84', '회갈색']],
  curtain: [['#e3dfd5', '흰색'], ['#dcae8b', '베이지'], ['#ee9db0', '분홍'], ['#c9476b', '자주'], ['#e8b45e', '노랑'], ['#8fb58c', '초록'], ['#8fa9c4', '파랑'], ['#6c5f92', '보라']],
};
const VIEWS = [
  { name: '맑은 낮', sky: '#b3d8df', hill: '#b7d1a1', art: '<path d="M52 66h9v3h-9zM74 60h9v3h-9z" fill="#fff"/>' },
  { name: '노을', sky: '#f6c99a', hill: '#d9917c', art: '<circle cx="82" cy="70" r="7" fill="#fff0bd"/>' },
  { name: '밤하늘', sky: '#2f3560', hill: '#414a72', art: '<circle cx="83" cy="63" r="6" fill="#ffeeb0"/><path fill="#fff6cf" d="M50 74h2v2h-2zM60 82h2v2h-2zM75 78h2v2h-2zM54 90h1.500v1.500H54z"/>' },
  { name: '비', sky: '#8ba3b0', hill: '#76948d', art: '<path d="m52 70-3 9M62 72l-3 9M74 62l-3 9M85 62l-3 9M93 52l-3 9M56 90l-3 9M80 82l-3 9M92 74l-3 9" stroke="#e6f1f5" stroke-width="1.300"/>' },
  { name: '첫눈', sky: '#a9bdd3', hill: '#f4f8fb', art: '<g fill="#fff"><circle cx="52" cy="74" r="1.700"/><circle cx="60" cy="84" r="1.500"/><circle cx="65" cy="68" r="1.700"/><circle cx="76" cy="75" r="1.600"/><circle cx="84" cy="58" r="1.700"/><circle cx="91" cy="68" r="1.500"/></g>' },
  { name: '벚꽃', sky: '#c3e4ee', hill: '#f3adc0', art: '<path fill="#f6a9bf" d="M52 74h3v2h-3zM63 78h3v2h-3zM74 66h3v2h-3zM86 58h3v2h-3zM90 72h3v2h-3zM56 88h3v2h-3z"/>' },
];
const CHOICES = { ...Object.fromEntries(Object.entries(COLORS).map(([key, list]) => [key, list.length])), view: VIEWS.length };
const EMPTY = { name: '', wall: 0, floor: 0, curtain: 0, view: 0, me: [85, 100], items: [] };
const MAX_ITEMS = 80; // 저장 크기를 지키기 위한 기술적인 한도

const limit = (value, half, end) => Math.round(Math.max(half, Math.min(end - half, value)));
// 방 밖으로 나가지 않는 가장 가까운 자리. 바닥은 [u, v, 뒤집기], 벽은 [s, h, 오른쪽 벽]
function fit(id, a, b, side = 0) {
  if (WALL[id]) { const [w, h] = WALL[id].size; return [limit(a, w / 2, SIDE), limit(b, h / 2 + 1, TALL), side ? 1 : 0]; }
  const [u, v] = id === 'me' ? [10, 10] : side ? FLOOR[id].size.toReversed() : FLOOR[id].size;
  return [limit(a, u / 2, SIDE), limit(b, v / 2, SIDE), side ? 1 : 0];
}
// 화면 좌표를 방 안의 자리로 바꾼다
function locate(id, x, y, side = 0) {
  if (WALL[id]) { const s = Math.abs(x - 150); return fit(id, s, 90 + K * s - y, x > 150); }
  const down = (y - 90) / K, across = x - 150;
  return fit(id, (down + across) / 2, (down - across) / 2, side);
}
function pointOf(id, a, b, side) { return WALL[id] ? [150 + (side ? a : -a), 90 + K * a - b] : [150 + a - b, 90 + K * (a + b)]; }

// 저장 값을 검사한다. 모르는 물건이나 방 밖의 자리가 있으면 받지 않는다
function check(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.name !== 'string' || [...raw.name].length > 20 || /[\p{C}<>]/u.test(raw.name)) return null;
  const clean = { name: raw.name.trim() };
  for (const [key, count] of Object.entries(CHOICES)) { if (!Number.isInteger(raw[key]) || raw[key] < 0 || raw[key] >= count) return null; clean[key] = raw[key]; }
  const spot = (id, list) => { const place = fit(id, ...list); return list.length === 3 && list.every(Number.isInteger) && place.every((n, i) => n === list[i]); };
  if (!Array.isArray(raw.me) || !spot('me', [...raw.me, 0])) return null;
  clean.me = raw.me;
  if (!Array.isArray(raw.items) || raw.items.length > MAX_ITEMS) return null;
  for (const item of raw.items) if (!Array.isArray(item) || typeof item[0] !== 'string' || !(Object.hasOwn(FLOOR, item[0]) || Object.hasOwn(WALL, item[0])) || !spot(item[0], item.slice(1))) return null;
  clean.items = raw.items;
  return clean;
}
function read(text) { try { return check(JSON.parse(text)) ?? EMPTY; } catch { return EMPTY; } }

// 작은 물건이 탁자 위에 있으면 그 높이만큼 올려 그린다
function under([id, a, b], items) {
  if (!FLOOR[id]?.small) return null;
  return items.find(([other, u, v, side]) => { const base = FLOOR[other]; if (!base?.top) return false; const [w, d] = side ? base.size.toReversed() : base.size; return Math.abs(u - a) <= w / 2 && Math.abs(v - b) <= d / 2; }) ?? null;
}
const lift = (item, items) => { const base = under(item, items); return base ? FLOOR[base[0]].top : 0; };
// 굵고 고른 선과 맑은 색으로 다시 칠한다. 캐릭터와 한 그림처럼 보이게 하는 마지막 손질이다
const INK = '#3b3030', rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), hex = (v) => `#${v.map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, by) => { const x = rgb(a), y = rgb(b); return hex(x.map((n, i) => n + (y[i] - n) * by)); };
const clear = (c) => { const v = rgb(c), grey = v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11; return mix(hex(v.map((n) => grey + (n - grey) * 1.35)), '#ffffff', 0.26); };
const tone = (c) => { const long = /^#[\da-f]{3}$/i.test(c) ? `#${[...c.slice(1)].map((x) => x + x).join('')}` : c; return !/^#([\da-f]{6}|[\da-f]{8})$/i.test(long) ? c : long.slice(0, 7).toLowerCase() === INK ? long : clear(long.slice(0, 7)) + long.slice(7); };
function ink(svg) {
  return svg.replace(/<(path|circle|ellipse|rect|g)\b([^>]*?)(\/?)>/g, (all, tag, attrs, end) => {
    const get = (name) => attrs.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1], fill = get('fill'), stroke = get('stroke');
    if (!fill && !stroke) return all;
    const solid = fill && fill !== 'none', lined = stroke && stroke !== 'none', face = solid && lined && tag !== 'g';
    const rest = attrs.replace(/\b(fill|stroke)="[^"]*"/g, '').replace(face ? /\bstroke-width="[^"]*"/ : /$^/, '').trimEnd();
    const line = face ? INK : lined && !solid && tone(stroke) !== INK ? mix(tone(stroke).slice(0, 7), INK, 0.35) : stroke;
    return `<${tag}${rest}${fill ? ` fill="${tone(fill)}"` : ''}${line ? ` stroke="${line}"` : ''}${face ? ' stroke-width="1.150"' : ''}${end}>`;
  });
}
const wrap = (svg) => `<g stroke-linejoin="round" stroke-linecap="round" stroke-width="1.100">${svg}</g>`;
// 빈 방: 벽, 바닥, 창문
function base(room) {
  const [wall, floor, curtain] = ['wall', 'floor', 'curtain'].map((key) => COLORS[key][room[key]][0]), view = VIEWS[room.view], line = shade(floor, 0.86);
  return wrap(ink(`<path d="M18 145 150 90l132 55-132 51z" fill="${floor}" stroke="${shade(floor, 0.76)}"/><path d="M18 65 150 10v80L18 145z" fill="${wall}" stroke="${shade(wall, 0.84)}"/><path d="m150 10 132 55v80L150 90z" fill="${shade(wall, 0.95)}" stroke="${shade(wall, 0.84)}"/><path d="M18 139 150 85l132 54v6L150 91 18 145z" fill="${shade(floor, 0.9)}"/><g stroke="${line}" stroke-width=".6"><path d="m42 155 132-55m-108 65 132-55m-107 65 132-55m-107 64 132-54m-107 64 132-54"/><path d="m37 137 132 54m-107-64 132 54m-107-64 132 54m-106-65 132 54"/></g><path d="m42 68 55-23v48l-55 23z" fill="${view.sky}" stroke="#bb9a70" stroke-width="3"/><path d="m46 95 14-15 12 4 20-18v25l-46 19z" fill="${view.hill}"/>${view.art}<path d="m69 57 1 48M43 91l54-23" stroke="#fff9e9" stroke-width="2"/><path d="m35 68 5-2v52l-5-3zm64-27 5 4v47l-5 2z" fill="${curtain}"/>`));
}
// 물건 하나의 그림. 놓인 자리의 가운데가 (0, 0)이다
const art = (id, side = 0) => wrap(`<g transform="${WALL[id] ? `matrix(1 ${side ? K : -K} 0 1 0 0)` : side ? 'scale(-1 1)' : 'scale(1)'}">${ink((WALL[id] ?? FLOOR[id]).art)}</g>`);
// 놀러 온 캐릭터가 설 자리. 방 주인이 정한 자리(places)는 그대로 쓰고, 정하지 않은 것(null)은 가구를 피하고, 주인 곁에 서로 가리지 않게 둘러선다
function seats(room, places) {
  const solid = room.items.filter(([id]) => FLOOR[id] && !FLOOR[id].flat).map(([id, a, b, side]) => { const [w, d] = side ? FLOOR[id].size.toReversed() : FLOOR[id].size; return { a, b, w: w / 2 + 7, d: d / 2 + 7 }; });
  const taken = [room.me, ...places.filter(Boolean)], spots = [];
  const gap = ([a, b], [c, d]) => Math.hypot(a - b - c + d, (a + b - c - d) * 0.2);
  for (let a = 12; a <= 118; a += 5) for (let b = 12; b <= 118; b += 5) {
    const inside = solid.some((o) => Math.abs(o.a - a) < o.w && Math.abs(o.b - b) < o.d), behind = solid.some((o) => Math.abs(o.a - o.b - a + b) < 24 && o.a + o.b > a + b && o.a + o.b < a + b + 60);
    spots.push({ at: [a, b], cost: (inside ? 60 : 0) + (behind ? 14 : 0) + (a + b > room.me[0] + room.me[1] && Math.abs(a - b - room.me[0] + room.me[1]) < 40 ? 14 : 0) + gap([a, b], room.me) * 0.12 });
  }
  return places.map((place) => {
    if (place) return place;
    const best = spots.map(({ at, cost }) => [at, Math.min(52, ...taken.map((t) => gap(at, t))) - cost]).reduce((best, next) => (next[1] > best[1] ? next : best))[0];
    taken.push(best); return best;
  });
}
// 뒤에서 앞으로 그릴 차례. i는 저장된 순서이고 캐릭터는 'me', 놀러 온 캐릭터는 'guest0'부터다
function layers(room, guests = []) {
  const list = room.items.map((item, i) => {
    const [id, a, b, side] = item, on = under(item, room.items), [x, y] = pointOf(id, a, b, side);
    return { i, id, side, x, y: y - lift(item, room.items), depth: WALL[id] ? -2 : FLOOR[id].flat ? -1 : on ? on[1] + on[2] + 0.5 : a + b };
  });
  [room.me, ...seats(room, guests)].forEach((at, n) => { const [x, y] = pointOf('me', ...at, 0); list.push({ i: n ? `guest${n - 1}` : 'me', id: 'me', side: 0, x, y, depth: at[0] + at[1] }); });
  return list.sort((p, q) => p.depth - q.depth || (p.id === 'me' ? -1 : q.id === 'me' ? 1 : p.i - q.i));
}

// 관리자 홈의 상점. shell은 벽과 바닥이고 어떤 너비에서도 패널을 채우도록 box 밖으로 길게 그린다. art는 그 위에 놓는 물건이다
const SHOP = { box: [-100, 0, 380, 185], shell() {
  const FAR = 900, edge = (z) => +(90 - z + FAR * K).toFixed(1), left = 150 - FAR, end = 150 + FAR;
  // 기타가 서 있는 왼쪽 벽의 낙서. 벽의 기울기에 맞추고, 글을 적는 위쪽은 비워 둔다
  const word = (x, y, size, color, text) => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" stroke="none">${text}</text>`;
  const scrawl = `<g transform="matrix(1 ${-K} 0 1 150 90)" shape-rendering="auto" fill="none" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" opacity=".85">
    <g class="scrawl-near" transform="translate(-62 40)">${word(-116, -99, 14, '#b0623a', '우정 뽀에버')}<path d="M-66-101c-7-5-5-10-1-8 3-4 7 1 1 8z" stroke="#c94f4f"/></g><g class="scrawl-far">
    ${word(-192, -68, 17, '#b0623a', '우정 뽀에버')}<path d="M-130-71c-7-5-5-10-1-8 3-4 7 1 1 8z" stroke="#c94f4f"/><path d="M-191-64q16 3 30 0t26 1" stroke="#dc9a4e"/>
    ${word(-246, -30, 15, '#6f5a4b', '방울이 왔다감')}
    <g stroke="#5f8f5c"><circle cx="-178" cy="-49" r="8"/><path d="M-181-51v1M-175-51v1M-182-46q4 4 8 0"/></g>
    <path d="m-140-61 2.500 6 6.500.5-5 4 1.500 6.500-5.500-3.500-5.500 3.500 1.500-6.500-5-4 6.500-.5z" stroke="#d1913a"/>
    <g stroke="#5b7f96"><path d="M-226-68v24M-218-68v24M-234-60h24M-234-52h24"/><path d="m-232-66 4 4m0-4-4 4M-224-58l4 4m0-4-4 4M-216-50l4 4m0-4-4 4"/><circle cx="-222" cy="-64" r="2.200"/><circle cx="-214" cy="-56" r="2.200"/></g>
    <path d="M-201-42v-13l9-2v13" stroke="#8a6a9c"/><g fill="#8a6a9c" stroke="none"><ellipse cx="-203" cy="-42" rx="2.600" ry="2"/><ellipse cx="-194" cy="-44" rx="2.600" ry="2"/></g>
    <g stroke="#c0596a"><path d="M-304-62q18-22 36 0q-4.500-4-9 0q-4.500-4-9 0q-4.500-4-9 0q-4.500-4-9 0zM-286-73v45q0 4 4 3"/></g>${word(-301, -44, 13, '#6f5a4b', '너')}${word(-279, -44, 13, '#6f5a4b', '나')}</g></g>`;
  const planks = Array.from({ length: 64 }, (_, i) => `M${at(0, 14 + i * 14)}L${at(FAR, 14 + i * 14)}`).join('');
  const seams = Array.from({ length: 64 }, (_, i) => Array.from({ length: 9 }, (_, n) => `M${at(30 + n * 84 + i % 3 * 28, i * 14)}l-14 ${14 * K}`).join('')).join('');
  return `<path d="M${left}-400H150V90L${left} ${edge(0)}z" fill="#fbeedb"/><path d="M150-400H${end}V${edge(0)}L150 90z" fill="#f5e3cb"/><path d="M150 90 ${end} ${edge(0)}V900H${left}V${edge(0)}z" fill="#dcb58d"/>`
    + `<path transform="translate(150 90)" d="${planks}${seams}" fill="none" stroke="#cda47b" stroke-width=".8"/>`
    + `<path d="M150 84 ${left} ${edge(6)}v6L150 90z" fill="#c79a78"/><path d="M150 84 ${end} ${edge(6)}v6L150 90z" fill="#b98a6a"/><path d="M150-400V84" stroke="#e3c9ab"/>${scrawl}`;
}, art() {
  const room = { ...EMPTY, items: [
    ['ruground', 76, 91, 0], ['sofared', 68, 16, 0], ['bookcase', 21, 8, 0], ['table', 92, 50, 0], ['turntable', 92, 50, 0],
    ['speaker', 12, 72, 0], ['tv', 20, 122, 1], ['cds', 109, 50, 0], ['lamp', 114, 18, 0], ['guitar', 10, 164, 0], ['lp', 36, 60, 0], ['polaroids', 74, 56, 1],
  ] };
  const view = VIEWS[1], frame = `<path d="m42 68 55-23v48l-55 23z" fill="${view.sky}" stroke="#a87a61" stroke-width="3"/><path d="m46 95 14-15 12 4 20-18v25l-46 19z" fill="${view.hill}"/>${view.art}<path d="m69 57 1 48M43 91l54-23" stroke="#fff6e4" stroke-width="2"/><path d="m35 68 5-2v52l-5-3zm64-27 5 4v47l-5 2z" fill="#c98463"/>`;
  return wrap(frame) + layers(room).filter((part) => part.id !== 'me').map(({ id, side, x, y }) => `<g transform="translate(${x} ${y})">${art(id, side)}</g>`).join('');
} };

export const DECOR = { SHOP, FLOOR, WALL, COLORS, VIEWS, EMPTY, MAX_ITEMS, fit, locate, check, read, base, art, layers, seats, ink, pointOf, lift };
