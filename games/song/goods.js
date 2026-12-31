// 솔방울(코인) 규칙과, 솔방울로 뽑는 물건. 이름표는 'hair:bob', 'room:sofa'처럼 쓴다. 색과 벽지는 모두 처음부터 쓸 수 있다
import { DECOR } from './decor.js';
import { MINIMI } from './minimi.js';

const COST = 10; // 물건 하나를 뽑는 데 드는 솔방울
// 골라서 살 때의 값. 작은 것, 옷과 머리, 방 물건, 춤 순으로 비싸다
const PRICE = { eyes: 10, mouth: 10, face: 10, shoes: 10, hair: 20, hat: 20, top: 20, bottom: 20, hand: 20, back: 20, room: 20, dance: 40 };
const ICON = '<svg viewBox="0 0 20 22" width="20" height="22" aria-hidden="true"><path d="M10 1c-2 0-3 2-3 4C3 7 1 11 2 15c1 4 5 6 8 6s7-2 8-6c1-4-1-8-5-10 0-2-1-4-3-4z" fill="#b98a70" stroke="#3b3030" stroke-width="1.8"/><path d="M5 8q2.500 3 5 0 2.500 3 5 0M3 13q3.500 3.500 7 0 3.500 3.500 7 0" fill="none" stroke="#3b3030" stroke-width="1.5"/></svg>';
const EARN = { first: 3, fresh: 1, again: 2 }; // 노래 한 곡마다: 아무도 못 찾은 노래, 내가 처음 뽑은 노래, 중복 노래
// 처음부터 쓸 수 있는 물건. 여기 없는 것은 모두 솔방울로 얻는다
const FREE = {
  hair: ['bowl', 'part', 'bob', 'long', 'buzz'], eyes: ['dot', 'shine', 'smile'], mouth: ['cat', 'smile', 'flat'], face: ['none'], hat: ['none', 'cap'], top: ['tee', 'stripe', 'hoodie'],
  bottom: ['pants', 'shorts', 'skirt'], shoes: ['sneakers', 'loafers'], hand: ['none'], back: ['none'], dance: ['nod', 'wave'],
  room: ['chair', 'table', 'plant', 'rug', 'lamp', 'photo', 'clock', 'calendar'],
};
// 2000년대에 유행한 물건. 고르는 화면에서 '없음' 다음, 맨 앞에 온다
const Y2K = {
  hair: ['mush', 'ulzzang', 'horn', 'leaf', 'foil'], face: ['hoop'], hat: ['trucker', 'hairband'], top: ['rainbow', 'zipup', 'layer'],
  bottom: ['cargo', 'skinny', 'tiered'], shoes: ['fur', 'wheels'], hand: ['phone', 'mp3'],
};
const ROOM = { ...DECOR.FLOOR, ...DECOR.WALL };
const itemOf = (id) => { const [key, name] = id.split(':'); return key === 'room' ? ROOM[name] : MINIMI.PARTS[key].items[name]; };
const free = (id) => { const [key, name] = id.split(':'); return FREE[key].includes(name); };
const y2k = (id) => { const [key, name] = id.split(':'); return Boolean(Y2K[key]?.includes(name)); };
const KINDS = {
  minimi: { name: '미니미', items: Object.entries(MINIMI.PARTS).flatMap(([key, { items }]) => Object.keys(items).map((name) => `${key}:${name}`)).filter((id) => !free(id)) },
  room: { name: '방 물건', items: Object.keys(ROOM).map((name) => `room:${name}`).filter((id) => !free(id)) },
};
// 꾸민 값(방이나 캐릭터)에 들어 있는, 뽑아야 쓸 수 있는 물건들
const used = (part, value) => [...new Set(part === 'decor' ? value.items.map(([name]) => `room:${name}`) : Object.keys(MINIMI.PARTS).map((key) => `${key}:${value[key]}`))].filter((id) => !free(id));

export const GOODS = { COST, ICON, priceOf: (id) => PRICE[id.split(':')[0]], EARN, KINDS, free, y2k, used, nameOf: (id) => itemOf(id).name };
