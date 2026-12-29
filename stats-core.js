// 통계 요청 검사. 서버 함수와 테스트가 함께 쓴다.
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// 올바르면 [{ id, pulls, owners }], 아니면 null
export function parseReport(body, ids) {
  if (!isObject(body) || !isObject(body.pulled) || !Array.isArray(body.owners) || typeof body.player !== 'boolean') return null;
  const known = new Set(ids);
  const pulled = Object.entries(body.pulled);
  if (pulled.some(([id, n]) => !known.has(id) || !Number.isInteger(n) || n < 1)) return null;
  if (pulled.reduce((sum, [, n]) => sum + n, 0) > 10) return null;
  const owners = new Set(body.owners);
  if (owners.size !== body.owners.length || body.owners.some((id) => !known.has(id))) return null;
  const rows = [...new Set([...pulled.map(([id]) => id), ...owners])]
    .map((id) => ({ id, pulls: body.pulled[id] ?? 0, owners: owners.has(id) ? 1 : 0 }));
  if (body.player) rows.push({ id: '_players', pulls: 0, owners: 1 });
  return rows.length ? rows : null;
}

export function summarize(rows, ids) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const cards = ids.map((id) => ({ id, pulls: byId.get(id)?.pulls ?? 0, owners: byId.get(id)?.owners ?? 0 }));
  return { players: byId.get('_players')?.owners ?? 0, pulls: cards.reduce((sum, c) => sum + c.pulls, 0), cards };
}
