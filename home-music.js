// 방의 배치와 상단 플레이어를 유지하고, 방 아래에 대표곡과 작은 음악 방명록을 붙인다.
const node = (tag, text = '', cls = '') => { const n = document.createElement(tag); n.textContent = text; n.className = cls; if (tag === 'button') n.type = 'button'; return n; };
const labelOf = (song) => `${song.name} · ${song.by}`;
export const featuredText = (count = 0) => `대표곡 ${count.toLocaleString()}명`;
const featuredNode = (card, count) => { const n = node('small', featuredText(count), 'song-featured-count'); n.dataset.featuredSong = card; return n; };
const dateOf = (at) => new Date(at * 1000).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

export function songChoice({ songs, value = '', label = '노래', empty = '노래 없이 한마디만', onChange }) {
  const box = node('div', '', 'home-song-choice'), searchLabel = node('label', '노래 찾기'), search = node('input'), selectLabel = node('label', label), select = node('select');
  search.type = 'search'; search.placeholder = '제목 또는 가수'; search.setAttribute('aria-label', `${label} 검색`); select.setAttribute('aria-label', label);
  let selected = value;
  const draw = () => {
    const query = search.value.trim().toLocaleLowerCase();
    const found = songs.filter((song) => song.id === selected || !query || labelOf(song).toLocaleLowerCase().includes(query));
    const option = (text, id) => { const n = node('option', text); n.value = id; return n; };
    select.replaceChildren(option(empty, ''), ...found.map((song) => option(labelOf(song), song.id)));
    select.value = selected;
  };
  search.oninput = draw;
  select.onchange = () => { selected = select.value; onChange(selected); };
  searchLabel.append(search); selectLabel.append(select); box.append(searchLabel, selectLabel); draw();
  return box;
}

export function createHomeMusic({ host, getHome, getPlayer, getSongs, onPlay, onVisit, onReload, onJoin }) {
  const section = node('section', '', 'home-music'), feature = node('div', '', 'home-feature-song'), notebook = node('details', '', 'home-notebook'), summary = node('summary'), entries = node('ol', '', 'home-note-list'), more = node('button', '이전 글 더 보기', 'home-note-more'), composer = node('div');
  const discover = node('details', '', 'home-discover'), discoverTitle = node('summary', '노래 따라 파도타기'), discoverList = node('div', '', 'home-discover-list'), discoverStatus = node('p', '', 'home-note-status'), discoverMore = node('button', '다른 홈 더 보기', 'home-note-more');
  section.setAttribute('aria-label', '대표곡과 음악 방명록'); discover.setAttribute('aria-label', '대표곡으로 미니홈피 둘러보기');
  notebook.append(summary, entries, more, composer); section.append(feature, notebook); discover.append(discoverTitle, discoverList, discoverStatus, discoverMore); host.append(section, discover);
  discoverStatus.setAttribute('role', 'status'); section.hidden = true; discoverMore.hidden = more.hidden = true;
  let revision = 0, page = null, discoverPage = null, discovering = false, reply = null, savedDraft = null;
  const songs = () => getSongs();
  const songOf = (id) => songs().find((song) => song.id === id);
  const songButton = (id) => {
    const song = songOf(id), button = node('button', song ? `▶ ${labelOf(song)}` : '앨범에서 찾을 수 없는 노래', 'home-song-link');
    button.disabled = !song; button.onclick = () => onPlay(song); return button;
  };
  async function call(query = '', body) {
    const response = await fetch(`/api/home-music${query}`, { method: body ? 'POST' : 'GET', headers: { ...(getPlayer() && { 'X-Player': getPlayer() }) }, ...(body && { body: JSON.stringify(body) }), signal: AbortSignal.timeout(8000) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error); return data;
  }
  const visit = (home) => onVisit(home);
  function drawEntries(items, append = false) {
    if (!append) entries.replaceChildren();
    for (const note of items) {
      const item = node('li'), head = node('div', '', 'home-note-head'), author = node('button', note.nick, 'home-author-link'), at = node('time', dateOf(note.at));
      at.dateTime = new Date(note.at * 1000).toISOString(); author.onclick = () => visit(note.author_home); head.append(author, at);
      if (note.reply_to) head.append(node('span', '답곡', 'home-note-reply-tag'));
      item.append(head);
      if (note.card) item.append(songButton(note.card));
      if (note.message) item.append(node('p', note.message, 'home-note-message'));
      const actions = node('div', '', 'home-note-actions');
      if (note.can_reply) {
        const answer = node('button', '답곡 두고 오기');
        answer.onclick = async () => { if (await visit(note.author_home)) { reply = { n: note.n, nick: note.nick }; notebook.open = true; drawComposer(); composer.querySelector('textarea')?.focus(); } };
        actions.append(answer);
      }
      if (note.can_remove) {
        const remove = node('button', '삭제');
        remove.onclick = async () => {
          if (!confirm('남긴 글을 지울까요?')) return;
          const target = getHome()?.public_id; remove.disabled = true;
          try { await call('', { remove: note.n }); if (getHome()?.public_id === target) await onReload(); }
          catch { remove.disabled = false; remove.textContent = '다시 삭제'; }
        }; actions.append(remove);
      }
      item.append(actions); entries.append(item);
    }
  }
  function drawComposer() {
    composer.replaceChildren();
    if (!getPlayer()) {
      const join = node('button', '닉네임 정하고 한마디 남기기', 'home-note-join'); join.onclick = onJoin; composer.append(join); return;
    }
    const form = node('form', '', 'home-note-form'), heading = node('b', reply ? `${reply.nick}님에게 답곡 보내기` : '노래 한 곡, 혹은 짧은 한마디'), messageLabel = node('label', '남길 말'), message = node('textarea'), send = node('button', '두고 가기'), status = node('p', '', 'home-note-status');
    const draft = savedDraft ?? { card: '', message: '' }; savedDraft = draft;
    const choice = songChoice({ songs: songs(), value: draft.card, label: '함께 두고 갈 노래', onChange: (value) => { draft.card = value; } });
    message.maxLength = 100; message.rows = 2; message.placeholder = '이 노래 들으니까 네 생각나서'; message.value = draft.message;
    message.oninput = () => { draft.message = message.value; }; status.setAttribute('role', 'status'); send.type = 'submit';
    messageLabel.append(message); form.append(heading, choice, messageLabel, send, status);
    if (reply) { const cancel = node('button', '답곡 취소'); cancel.onclick = () => { reply = null; drawComposer(); }; form.append(cancel); }
    form.onsubmit = async (event) => {
      event.preventDefault(); if (send.disabled) return;
      if (!draft.card && !draft.message.trim()) { status.textContent = '노래를 고르거나 한마디를 적어 주세요.'; return; }
      const home = getHome()?.public_id, turn = revision, note = { home, card: draft.card, message: draft.message, replyTo: reply?.n ?? null };
      send.disabled = true; form.setAttribute('aria-busy', 'true'); status.textContent = '';
      try {
        await call('', { note });
        if (revision !== turn || getHome()?.public_id !== home) return;
        reply = savedDraft = null; await onReload(); if (getHome()?.public_id === home) notebook.open = true;
      } catch (error) { if (revision === turn) { status.textContent = error.message === 'unknown player' ? '닉네임을 다시 확인해 주세요.' : '남기지 못했어요. 잠시 뒤 다시 눌러 주세요.'; send.disabled = false; } }
      finally { form.removeAttribute('aria-busy'); }
    };
    composer.append(form);
  }
  more.onclick = async () => {
    const turn = revision, home = getHome()?.public_id; if (!page || !home) return;
    more.disabled = true;
    try { const data = await call(`?home=${encodeURIComponent(home)}&before=${page}`); if (turn !== revision) return; drawEntries(data.notes.items, true); page = data.notes.next; more.hidden = !page; }
    catch { if (turn === revision) more.textContent = '다시 불러오기'; }
    finally { more.disabled = false; }
  };
  async function discoverHomes(append = false) {
    if (discovering) return; discovering = true; discoverMore.disabled = true; discoverStatus.textContent = '다른 사람의 노래를 찾는 중...';
    if (!append) { discoverList.replaceChildren(); discoverPage = null; discoverMore.hidden = true; }
    try {
      const query = new URLSearchParams({ discover: '1', ...(append && discoverPage ? { before: discoverPage.before, after: discoverPage.after } : {}) });
      const data = await call(`?${query}`);
      for (const home of data.homes) {
        const row = node('button', '', 'home-discover-entry'), song = songOf(home.card);
        row.append(node('b', home.nick), node('span', song ? labelOf(song) : '대표곡'), node('small', home.memory || '이 사람의 방에 놀러 가기'), featuredNode(home.card, home.featured)); row.onclick = () => visit(home.public_id); discoverList.append(row);
      }
      discoverPage = data.next; discoverMore.hidden = !discoverPage; discoverStatus.textContent = discoverList.children.length ? '' : '아직 대표곡을 남긴 이웃이 없어요.';
    } catch { discoverStatus.textContent = '불러오지 못했어요. 다시 열어 주세요.'; }
    finally { discovering = false; discoverMore.disabled = false; }
  }
  discover.ontoggle = () => { if (discover.open) void discoverHomes(); };
  discoverMore.onclick = () => discoverHomes(true);
  return {
    section, discover,
    render(home) {
      revision++; reply = savedDraft = null; section.hidden = false;
      feature.replaceChildren(node('span', 'MY BGM', 'home-music-label'));
      if (home.music?.card) { feature.append(songButton(home.music.card), featuredNode(home.music.card, home.music.featured)); if (home.music.memory) feature.append(node('p', home.music.memory, 'home-song-memory')); }
      else feature.append(node('p', home.mine ? '프로필 편집에서 나만의 대표곡과 추억을 남겨 보세요.' : '아직 대표곡을 고르지 않았어요.', 'home-music-empty'));
      const notes = home.notes ?? { items: [], next: null };
      summary.textContent = `노래와 한마디${notes.items.length ? ` · ${notes.items.length}${notes.next ? '+' : ''}` : ''}`;
      drawEntries(notes.items); page = notes.next; more.hidden = !page; drawComposer();
    },
    enterShop() { revision++; reply = savedDraft = null; section.hidden = true; },
  };
}
