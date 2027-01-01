import { roomView } from './pixel.js';
export function guestSetting({ moods, own, songs, previous, play, position, save }) {
  const n = (tag, text = '') => { const el = document.createElement(tag); el.textContent = text; if (tag === 'button') el.type = 'button'; return el; };
  const dialog = n('dialog'), title = n('h2', '행동·노래 정하기'), stage = n('div'), danceLabel = n('label', '행동'), dance = n('select'), songLabel = n('label', '내가 뽑은 노래'), song = n('select'), timeLabel = n('label', '시작 분·초'), minutes = n('input'), seconds = n('input'), listen = n('button', '들어보기'), here = n('button', '여기부터'), minus = n('button', '−1초'), plus = n('button', '+1초'), done = n('button', '두고 가기'), cancel = n('button', '취소'), status = n('p');
  dialog.className = 'guest-setting'; status.setAttribute('role', 'status');
  const option = (text, value) => { const el = n('option', text); el.value = value; return el; };
  dance.append(option('내 캐릭터의 기본 행동', ''), ...Object.entries(moods.minimi.PARTS.dance.items).filter(([id]) => moods.goods.free(`dance:${id}`) || own.goods.includes(`dance:${id}`)).map(([id, entry]) => option(entry.name, id)));
  const library = songs.filter((card) => own.owned[card.id]);
  song.append(option('노래 없이 두고 가기', ''), ...library.map((card) => option(`${card.name} · ${card.by}`, card.id)));
  dance.value = previous?.dance || own.minimi.dance; song.value = previous?.card ?? '';
  const view = roomView(moods); stage.append(view.canvas, view.tags);
  const preview = () => view.show({ room: own.decor, me: { ...own.minimi, dance: dance.value || own.minimi.dance }, dancing: true }).catch(() => { status.textContent = '미리보기를 불러오지 못했어요.'; }); dance.onchange = preview;
  minutes.type = seconds.type = 'number'; minutes.min = seconds.min = '0'; minutes.max = '120'; seconds.max = '59'; minutes.step = seconds.step = '1'; minutes.setAttribute('aria-label', '시작 분'); seconds.setAttribute('aria-label', '시작 초');
  const set = (at) => { at = Math.max(0, Math.min(7200, Math.floor(at))); minutes.value = Math.floor(at / 60); seconds.value = at % 60; };
  const at = () => Number(minutes.value) * 60 + Number(seconds.value); set(previous?.start ?? 0);
  listen.onclick = () => { const card = library.find((c) => c.id === song.value); if (card) { play(card, at()); here.disabled = false; } };
  here.onclick = () => { const value = position(song.value); if (Number.isFinite(value)) set(value); else status.textContent = '고른 노래를 먼저 재생해 주세요.'; }; minus.onclick = () => set(at() - 1); plus.onclick = () => set(at() + 1);
  song.onchange = () => { here.disabled = true; }; song.onchange();
  done.onclick = async () => { const start = at(); if (!minutes.checkValidity() || !seconds.checkValidity() || !Number.isInteger(start) || start > 7200) { status.textContent = '0분 0초부터 120분 0초까지 정해 주세요.'; return; } done.disabled = true; try { await save({ dance: dance.value, card: song.value, start }); dialog.close(); } catch { status.textContent = '저장하지 못했어요. 소유한 행동과 노래인지 확인해 주세요.'; } finally { done.disabled = false; } };
  cancel.onclick = () => dialog.close(); dialog.onclose = () => { view.stop(); dialog.remove(); };
  danceLabel.append(dance); songLabel.append(song); timeLabel.append(minutes, document.createTextNode('분 '), seconds, document.createTextNode('초'));
  dialog.append(title, stage, danceLabel, songLabel, timeLabel, listen, here, minus, plus, status, done, cancel); document.body.append(dialog); dialog.showModal(); void preview();
}
