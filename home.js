import { guestSetting } from './guest-setting.js';
import { dayOf } from './core.js';
import { dots, mascotView, roomView } from './pixel.js';
import { createHomeMusic } from './home-music.js';

// 내 홈과 남의 홈은 저장된 값을 보여 주고, 뽑기를 하는 관리자 홈(shop)은 들어갈 때마다 문구가 바뀐다.
export function createHome({ moods, getPlayer, getState, onChange, renderShop, onCones, onAccount, getSongs = () => [], onPlay, onJoin, playGuest, position, getGuestSongs = getSongs }) {
  if (!moods) return null;
  let activeGuest = null, activeSong = null;
  let current = null, shop = false, serial = 0;
  document.body.dataset.home = 'own';
  const $ = (q) => document.querySelector(q);
  const node = (tag, text = '', cls = '') => { const n = document.createElement(tag); n.textContent = text; n.className = cls; return n; };
  const roomBase = $('#envelope').innerHTML, view = roomView(moods);
  let dancing = false, openTab = ''; // 노래가 나오는지, 꾸미기를 열 때 볼 탭
  const show = (what) => { $('#envelope').append(view.canvas, view.tags); view.show({ ...what, dancing: true }).catch((error) => console.warn('방을 그리지 못했어요', error)); };
  // 뽑기 안내 옆의 마스코트. 누르면 신나서 뛰고, 노래가 나오면 춤추고, 뽑기권이 없으면 존다
  const buddy = moods.mascot && $('.quest') ? mascotView(moods.mascot) : null, seat = node('button', '', 'quest-mascot');
  const settle = () => { if (buddy && shop) buddy.act(dancing ? 'dance' : getState().nick && !getState().tickets ? 'sleep' : 'rest'); };
  if (buddy) { seat.type = 'button'; seat.setAttribute('aria-label', moods.mascot.name); seat.append(buddy.canvas); seat.onclick = () => buddy.act('shed', 4000); $('.quest').prepend(seat); }
  // 상점 그림은 방울이와 같은 도트로 찍고, 관리자 홈에 처음 들어올 때 한 번만 그린다
  const room = node('div', '', 'quest-room'), scene = node('canvas', '', 'quest-scene'); let drawn = false;
  const drawScene = () => {
    if (!buddy || drawn) return;
    drawn = true;
    const { box, shell, art } = moods.decor.SHOP;
    room.innerHTML = `<svg viewBox="${box.join(' ')}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${shell()}</svg>`;
    dots(art(), box, box[2] * 2, box[3] * 2).then((picture) => { scene.width = picture.width; scene.height = picture.height; scene.getContext('2d').drawImage(picture, 0, 0); })
      .catch((error) => { drawn = false; console.warn('상점을 그리지 못했어요', error); });
  };
  if (buddy) {
    const welcome = node('div', '', 'quest-welcome'), status = node('div', '', 'quest-status');
    for (const n of [room, scene]) n.setAttribute('aria-hidden', 'true');
    welcome.append(room, scene, $('.quest h2'), $('.quest-line'), seat);
    status.append($('.quest-count'), $('#sound-toggle'), $('#quest-bar'));
    $('.quest').append(welcome, status, $('.actions')); // 버튼까지 한 방 안에 둔다
  }
  // 솔방울 뽑기: 뽑기권 아래에 둔다
  const { goods } = moods, purse = node('div', '', 'cones'), count = node('b'), spins = [];
  const cone = goods.ICON;
  const cones = () => getState().cones ?? 0;
  // 내 방 위 양쪽: 왼쪽에 가진 솔방울, 오른쪽에 뽑으러 가는 버튼
  const wallet = node('p', '', 'room-cones'), walletCount = node('b'), goPull = node('button', '♪ 노래 뽑으러 가기', 'room-pull');
  wallet.title = '솔방울'; wallet.innerHTML = cone; wallet.append(node('span', '솔방울'), walletCount); goPull.type = 'button'; goPull.onclick = () => $('#pull').click();
  const drawPurse = () => { walletCount.textContent = `${cones().toLocaleString()}개`; count.textContent = `솔방울 ${cones().toLocaleString()}개`; for (const b of spins) b.disabled = cones() < goods.COST; };
  if (moods.spins && $('.room-desk')) {
    const line = node('p'); line.innerHTML = cone; line.append(count, node('span', '노래를 뽑으면 모여요'));
    purse.append(node('h3', '꾸미기 아이템 뽑기'), line);
    for (const [kind, { name }] of Object.entries(goods.KINDS)) {
      const b = node('button', `${name} 뽑기`), price = node('span', '', 'cone-price'); price.innerHTML = cone; price.append(String(goods.COST));
      b.type = 'button'; b.append(price); spins.push(b); purse.append(b);
      b.onclick = async () => {
        const { prize } = await import('./home-editor.js');
        prize({ kind, moods, cones, spin: async () => { const got = await call('', { spin: kind }); onCones(got.home.cones); return got; }, wear: (minimi) => call('', { minimi }) });
      };
    }
    $('.room-desk #tickets').after(purse);
  }
  const controls = node('section', '', 'home-controls'), owner = node('b', '', 'home-owner'), edit = node('div', '', 'home-edit'), mine = node('button', '내 홈으로'), share = node('button', '주소 복사'), report = node('button', '사진 신고'), member = node('button');
  const identity = node('div', '', 'home-identity'), role = node('span', '', 'home-role'), description = node('p', '', 'home-description'), tools = node('div', '', 'home-tools');
  const social = node('details', '', 'home-social'), socialTitle = node('summary', '솔메이트 홈 방문');
  const visitForm = node('form', '', 'home-find'), nick = node('input'), visit = node('button', '홈 방문'), message = node('p', '', 'home-message');
  nick.placeholder = '방문할 닉네임'; nick.maxLength = 10; nick.setAttribute('aria-label', '방문할 닉네임'); message.setAttribute('role', 'status');
  visitForm.append(nick, visit); const friendList = node('div', '', 'home-friends'); social.append(socialTitle, friendList, visitForm);
  identity.append(role, owner, description); tools.append(mine, share, report, member); member.onclick = onAccount; member.hidden = true;
  controls.append(identity, tools, message); report.hidden = true;
  controls.setAttribute('aria-label', '미니홈피 메뉴');
  edit.setAttribute('aria-label', '내 홈 꾸미기');
  $('header').insertBefore(controls, $('header nav'));
  //  방문 수는 다이어리 왼쪽 페이지의 사진 위에 둔다.
  $('.profile-paper').prepend($('.profile-visits'));
  // 관리자 프로필의 아래쪽: HISTORY와 방울이의 이름·생일.
  if (moods.mascot) {
    const history = node('section', '', 'shop-profile-history'), heading = node('h3', 'HISTORY');
    history.setAttribute('aria-label', '관리자 홈주인 정보');
    const person = node('p', '', 'shop-profile-person');
    const birthday = node('time', '2026.08.06'); birthday.dateTime = '2026-08-06'; birthday.setAttribute('aria-label', '생년월일 2026년 8월 6일');
    person.append(node('b', moods.mascot.name), birthday);
    history.append(heading, person); $('.profile-paper').append(history);
  }
  const roomFooter = node('div', '', 'home-room-footer'), roomHint = node('p', '솔메이트가 뽑은 노래도 함께 둘러보세요.', 'home-room-hint'), album = node('button', '', 'home-album-link');
  album.type = 'button'; album.onclick = () => $('#tab-dex').click();
  roomFooter.append(roomHint, album); $('#envelope').after(roomFooter);
  roomFooter.after(edit, social);
  const musicHomes = moods.musicHomes ? createHomeMusic({
    host: $('.home-main'), getHome: () => current, getPlayer, getSongs, onPlay, onJoin,
    onVisit: (publicId) => load({ publicId }), onReload: () => load({ publicId: current?.public_id }),
  }) : null;
  // 놀러 온 솔메이트: 솔메이트 방에는 내 캐릭터를 두고 오고, 내 방에서는 자리와 춤을 정한다
  const crowd = node('section', '', 'home-guests'), crowdTitle = node('b', '놀러 온 솔메이트'), crowdList = node('div', '', 'home-guest-list'), stay = node('button', '', 'home-stay');
  stay.type = 'button'; crowd.setAttribute('aria-label', '놀러 온 솔메이트'); crowd.append(crowdTitle, crowdList, stay); roomFooter.before(crowd);
  const markActor = (card) => { activeSong = card; const visible = current?.guests.filter((g) => !g.hidden) ?? []; const selected = visible.find((g) => g.home === activeGuest); if (!card || card !== selected?.card) activeGuest = null; for (const label of view.tags.querySelectorAll('[data-actor]')) label.classList.toggle('playing', visible[Number(label.dataset.actor.slice(5))]?.home === activeGuest && Boolean(activeGuest)); };
  if (globalThis.MutationObserver) new MutationObserver(() => markActor(activeSong)).observe(view.tags, { childList: true });
  const playActor = (guest) => { const song = getGuestSongs().find((c) => c.id === guest?.card); if (!song) return; playGuest(song, guest.start); activeGuest = guest.home; markActor(song.id); };
  const actorAt = (event) => { const hit = view.hit(view.point(event)); return typeof hit === 'string' && hit.startsWith('guest') ? current?.guests.filter((g) => !g.hidden)[Number(hit.slice(5))] : null; };
  view.canvas.onclick = (event) => playActor(actorAt(event));
  view.canvas.onpointermove = (event) => { const g = actorAt(event), song = getGuestSongs().find((c) => c.id === g?.card); view.canvas.style.cursor = song ? 'pointer' : ''; view.canvas.title = song ? `♪ ${g.nick} · ${song.name}` : ''; };
  const FAILED = '저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.';
  const tie = async (button, body) => {
    button.disabled = true; message.textContent = '';
    try {
      const home = await call('', body);
      render(home);
    } catch { message.textContent = FAILED; } finally { button.disabled = false; }
  };
  const drawCrowd = ({ guests, friends, mine: own, public_id: at, nick: host }) => {
    crowd.hidden = !moods.friends || own && !guests.length; crowdTitle.hidden = !guests.length;
    crowdList.replaceChildren(...guests.map((g) => { const go = node('button', g.hidden ? `${g.nick} · 숨겨 둠` : g.nick, 'home-guest'); go.type = 'button'; go.onclick = () => load(g.mine ? { own: true } : { nickname: g.nick }); const row = node('span'); row.append(go); if (g.card) { const listen = node('button', '♪ 듣기', 'guest-listen'); listen.type = 'button'; listen.onclick = () => playActor(g); row.append(listen); } return row; }));
    const state = friends[0]?.state, [label, body] = own ? ['솔메이트 배치하기'] : guests.some((g) => g.mine) ? ['행동·노래 바꾸기', null] : state === 'friend' ? ['내 캐릭터 두고 가기', { leave: at }] : state === 'asked' ? ['솔메이트 신청 취소', { unfriend: at }] : state === 'asking' ? ['솔메이트 수락', { friend: at }] : ['솔메이트 신청', { friend: at }];
    stay.textContent = label;
    const oldTake = crowd.querySelector('.guest-take'); oldTake?.remove();
    if (!own && guests.some((g) => g.mine)) { const take = node('button', '데려가기', 'guest-take'); take.type = 'button'; take.onclick = () => tie(take, { take: at }); crowd.append(take); }
    stay.onclick = () => { if (own) { openTab = 'pals'; edit.querySelector('[data-editor="room"]').click(); } else if (!getPlayer()) message.textContent = '닉네임을 정하면 솔메이트를 신청할 수 있어요.'; else if (state === 'friend' && (!body || body.leave)) { const target = at; call().then((ownHome) => guestSetting({ moods, own: ownHome, songs: getGuestSongs(), previous: guests.find((g) => g.mine), play: playGuest, position, save: async (guest) => render(await call('', { leave: target, guest })) })).catch(() => { message.textContent = FAILED; }); } else void tie(stay, body); };
  };
  const drawFriends = ({ friends, mine: own }) => {
    const asking = own ? friends.filter((f) => f.state === 'asking') : [];
    socialTitle.textContent = asking.length ? `솔메이트 · 새 신청 ${asking.length}` : own ? '솔메이트' : '솔메이트 홈 방문'; if (asking.length) social.open = true;
    friendList.replaceChildren(...(own ? friends : []).map((f) => {
      const row = node('div', '', 'home-friend'), go = node('button', f.nick, 'home-guest'); go.type = 'button'; go.onclick = () => load({ nickname: f.nick }); row.append(go);
      if (f.state !== 'friend') row.append(node('span', f.state === 'asked' ? '신청함' : '솔메이트 신청'));
      if (f.state === 'asking') { const yes = node('button', '솔메이트 수락'); yes.type = 'button'; yes.onclick = () => settleFriend(yes, { friend: f.home }); row.append(yes); }
      const no = node('button', { friend: '솔메이트 끊기', asked: '신청 취소', asking: '거절' }[f.state]); no.type = 'button';
      no.onclick = () => { if (f.state !== 'friend' || confirm(`${f.nick}님과 솔메이트를 끊을까요? 서로의 방에 둔 캐릭터도 돌아와요.`)) void settleFriend(no, { unfriend: f.home }); };
      row.append(no); return row;
    }));
  };
  // 솔메이트 목록에서 누르면 그 솔메이트 홈으로 가지 않고 내 홈에 머문다
  const settleFriend = async (button, body) => { button.disabled = true; try { await call('', body); render(await call()); } catch { message.textContent = FAILED; button.disabled = false; } };
  if (!buddy) ($('#random-play') ?? $('#pull')).before($('#sound-toggle')); // 뽑기 버튼 아래에는 뽑기권만 둔다
  const narrow = matchMedia('(max-width: 760px)');
  narrow.addEventListener('change', () => { if (shop) (narrow.matches ? $('.shop-profile-history') : tools).append($('#restart')); });
  // 넓은 화면의 관리자 홈은 머리글이 한 줄이라, 가게 이름 아래 글을 오른쪽 상자의 첫 줄에 둔다
  const wide = matchMedia('(min-width: 961px)');
  const placeTop = (store) => { if (store && wide.matches) $('#view-gacha').prepend(description); else identity.append(description); };
  wide.addEventListener('change', () => placeTop(shop));
  const context = (kind) => {
    const own = kind === 'own', store = kind === 'shop';
    const main = $('.home-main');
    placeTop(store);
    $('.actions').hidden = !store;
    if (store) $('header h1').after($('.profile-visits')); else $('.profile-paper').prepend($('.profile-visits')); // 관리자 홈은 로고 자리에 방문 수를 둔다
    const sections = store
      ? ['.quest', '.actions', '.room-desk', '#error', '.intro', '#envelope', '.home-guests', '.home-room-footer', '.home-edit', '.home-social']
      : ['.intro', '#envelope', '.home-guests', '.home-room-footer', '.home-edit', '.home-social', '.quest', '.room-desk', '.actions', '#error']; // 뒤의 뽑기는 관리자 홈에서만 보인다
    // 화면 순서와 키보드·스크린리더가 만나는 순서를 함께 맞춘다.
    for (const selector of sections) { const section = main.querySelector(selector); if (section?.parentElement === main) main.append(section); }
    if (musicHomes) { roomFooter.before(musicHomes.section); main.append(musicHomes.discover); }
    role.textContent = store ? '관리자 미니홈피' : own ? '나의 미니홈피' : '솔메이트의 미니홈피';
    description.textContent = store ? '' : own ? '내 방과 캐릭터를 꾸미는 곳.' : '솔메이트의 방과 뽑은 노래를 구경해 보세요.';
    lines('.sound-note b', store ? '♫ 우리 모두의 앨범' : own ? '작은 방, 나만의 취향' : '반가워요, 어서 오세요');
    lines('.sound-note > span', store ? '뽑은 노래는 우리의 음악앨범에 담겨요.' : own ? '뽑은 노래는 관리자 홈에 있는 우리의 음악앨범에 담겨요.' : '솔메이트가 뽑은 노래도 들어 보세요.');
    $('#envelope').setAttribute('aria-label', own ? '내 방' : '솔메이트의 방'); $('#envelope').setAttribute('role', 'group');
    if (store && narrow.matches) $('.shop-profile-history').append($('#restart')); // 휴대폰의 관리자 홈에서는 자주 쓰지 않는 버튼을 프로필 맨 아래로 내린다
    else if (own || store) tools.append($('#restart')); else $('.room-desk .who').append($('#restart')); // 새로 시작하기는 내 홈과 관리자 홈의 머리글에 있다
    $('#tab-gacha').textContent = store ? '관리자 홈' : '내 홈';
    for (const selector of ['.intro', '#envelope']) $(selector).hidden = store; // 관리자 홈에는 방이 없다
    for (const tab of ['#tab-dex', '#tab-wish']) if ($(tab)) $(tab).hidden = own; // 내 홈에는 음악앨범과 노래 요청이 없다. 관리자 홈에서 연다
    social.hidden = store || !moods.friends; roomFooter.hidden = store || own; if (store) crowd.hidden = true;
    if (store) social.open = false;
  };
  const drawMember = () => { member.hidden = !onAccount || !getState().nick || shop || !current?.mine; member.textContent = getState().member ? '계정' : '가입하기'; };
  const roomSummary = () => {
    drawMember();
    if (!current || shop || current.mine) return;
    album.textContent = `솔메이트가 뽑은 노래 · ${Object.keys(current.owned ?? {}).length}곡`;
  };
  async function call(query = '', body) {
    const response = await fetch(`/api/home${query}`, { method: body ? 'POST' : 'GET', headers: { ...(getPlayer() && { 'X-Player': getPlayer() }) }, ...(body && { body: JSON.stringify(body) }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    return data.item ? data : data.home;
  }
  // 프로필 사진. 없애려면 null을 보낸다
  async function sendPhoto(photo) {
    const response = await fetch(photo ? '/api/photo' : '/api/photo?remove', { method: 'POST', headers: { 'X-Player': getPlayer() }, ...(photo && { body: photo }) });
    if (!response.ok) throw new Error((await response.json()).error);
  }
  report.onclick = async () => {
    if (!current?.photo || !confirm('이 프로필 사진을 신고할까요?')) return;
    if (!getPlayer()) { message.textContent = '닉네임을 정하면 신고할 수 있어요.'; return; }
    try {
      const response = await fetch(`/api/photo?report=${encodeURIComponent(current.public_id)}`, { method: 'POST', headers: { 'X-Player': getPlayer() } });
      if (!response.ok) throw new Error('report');
      message.textContent = '신고했어요. 관리자가 확인할게요.';
    } catch { message.textContent = '신고하지 못했어요. 잠시 뒤 다시 눌러 주세요.'; }
  };
  const lines = (selector, text) => { const n = $(selector); if (n) n.textContent = text; };
  // 비어 있으면 주인에게는 적어 보라고, 손님에게는 비어 있다고 흐리게 알려 준다
  const fill = (selector, text, mine, forOwner, forGuest) => { const n = $(selector); n.textContent = text || (mine ? forOwner : forGuest); n.classList.toggle('blank', !text); };
  const resetRoom = () => { const n = $('#envelope'); n.innerHTML = roomBase; n.removeAttribute('style'); return n; };
  const EMPTY = { public_id: '', nick: '', title: '', subtitle: '', intro: '', sign: '', cover: 0, note: '', mood: '', decor: moods.decor.EMPTY, minimi: moods.minimi.EMPTY, photo: null, accent: '#54939d', mine: true, owned: {}, visits: { today: 0, total: 0 }, guests: [], friends: [] };
  function render(home) {
    if (!moods.friends) home = { ...home, guests: [], friends: [] };
    current = home; shop = false; buddy?.stop();
    document.body.dataset.home = home.mine ? 'own' : 'guest';
    context(home.mine ? 'own' : 'guest');
    const cover = moods.homeCovers[home.cover] ?? moods.homeCovers[0], { decor } = home;
    fill('.intro h2', home.title, home.mine, '제목을 지어 주세요', '제목이 아직 없어요');
    fill('.flow span', home.subtitle, home.mine, '서브타이틀을 적어 주세요', '');
    $('.flow').classList.add('still');
    fill('.profile-diary', home.intro, home.mine, '자기소개를 적어 주세요', '자기소개가 아직 없어요');
    fill('.profile-sign', home.sign, home.mine, '인사말을 적어 주세요', '');
    lines('.profile-mood b', home.mood || cover.mood);
    lines('.cover-note', home.note || (home.photo ? '' : cover.note.join('\n'))); lines('.cover-sticker', cover.sticker.join('\n')); $('.cover-sticker').hidden = home.photo || !cover.sticker.length;
    const frame = $('.profile-art'); frame.style.color = cover.ink; frame.setAttribute('aria-label', home.photo ? `${home.nick}님의 프로필 사진` : cover.alt); frame.classList.toggle('photo', Boolean(home.photo));
    $('.cover-art').innerHTML = `<svg viewBox="0 0 200 224" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${cover.art}</svg>`;
    if (home.photo) { const image = node('img'); image.alt = ''; image.src = `/api/photo?home=${home.public_id}&v=${home.photo}`; $('.cover-art').replaceChildren(image); }
    report.hidden = home.mine || !home.photo;
    resetRoom(); if (home.mine) $('#envelope').append(wallet, goPull); drawPurse(); show({ room: decor, me: home.minimi, nick: home.guests.some((g) => !g.hidden) ? home.nick : '', guests: home.guests.filter((g) => !g.hidden).map((g) => ({ me: { ...g.minimi, dance: g.dance || g.minimi.dance }, at: g.at, nick: `${g.card ? '♪ ' : ''}${g.nick}` })) }); drawCrowd(home); drawFriends(home); musicHomes?.render(home);
    document.documentElement.style.setProperty('--home-accent', home.accent);
    owner.textContent = home.mine ? `${home.nick}님의 미니홈피` : `${home.nick}님의 미니홈피 방문 중`;
    edit.hidden = !home.mine; mine.hidden = home.mine; share.hidden = share.disabled = false;
    lines('#visit-today', home.visits.today.toLocaleString()); lines('#visit-total', home.visits.total.toLocaleString());
    roomSummary();
    onChange(home);
  }
  async function load({ own = false, nickname = null, publicId: requested = null } = {}) {
    const ticket = ++serial;
    const publicId = own || nickname ? null : requested ?? new URL(location.href).searchParams.get('home');
    if (!publicId && !nickname && !getPlayer()) { render(EMPTY); current = null; owner.textContent = '닉네임을 정하면 내 미니홈피가 생겨요'; edit.hidden = true; share.disabled = true; return; }
    try {
      let home = await call(nickname ? `?nick=${encodeURIComponent(nickname)}` : publicId ? `?home=${encodeURIComponent(publicId)}` : '');
      if (ticket !== serial) return false;
      if (!home.mine) {
        const key = `song-home-visit:${home.public_id}`, today = String(dayOf(Date.now() / 1000));
        let counted = false; try { counted = localStorage.getItem(key) === today; } catch { /* 방문 시 집계 */ }
        if (!counted) { home = await call('', { visit: home.public_id }); try { localStorage.setItem(key, today); } catch { /* 저장 불가 */ } }
      }
      if (ticket !== serial) return false;
      const url = new URL(location.href); url.searchParams.delete('shop'); if (home.mine) url.searchParams.delete('home'); else url.searchParams.set('home', home.public_id);
      history.replaceState(null, '', url); message.textContent = ''; render(home); return true;
    } catch { if (ticket === serial) message.textContent = '홈을 불러오지 못했어요. 닉네임을 확인하거나 잠시 뒤 다시 눌러 주세요.'; return false; }
  }
  // 새 창으로 뜬 관리자 홈이면 그 창을 닫고 원래 창의 내 홈으로 돌아간다
  const goOwn = () => {
    if (shop && window.opener && !window.opener.closed) { window.opener.focus(); window.close(); }
    else return load({ own: true });
  };
  mine.onclick = goOwn;
  visitForm.onsubmit = (event) => { event.preventDefault(); if (nick.value.trim()) void load({ nickname: nick.value.trim() }); };
  share.onclick = async () => {
    if (!current) return;
    const url = new URL(location.href); url.search = ''; url.hash = ''; url.searchParams.set('home', current.public_id);
    try { await navigator.clipboard.writeText(url.href); message.textContent = '홈 주소를 복사했어요.'; } catch { message.textContent = url.href; }
  };
  async function openEditor(kind, tab = openTab) {
    if (!current?.mine || !getState().nick || document.querySelector('.home-editor')) return;
    const ticket = serial;
    try {
      const editors = await import('./home-editor.js');
      if (ticket !== serial) return;
      try { const home = await call(); if (ticket !== serial) return; render(home); } catch { /* 다른 창에서 뽑은 물건은 다음에 열 때 보인다 */ }
      if (ticket !== serial || !current?.mine) return;
      if (!document.querySelector('.home-editor')) editors[kind]({ home: current, moods, sendPhoto, tab, getSongs, save: async (body) => render(await call('', body)), buy: async (item) => { const { home } = await call('', { buy: item }); onCones(home.cones); return home; } });
      openTab = '';
    } catch { message.textContent = '편집창을 열지 못했어요. 잠시 뒤 다시 눌러 주세요.'; }
  }
  for (const [kind, name, hint, symbol] of [['room', '내 방 꾸미기', '가구 · 벽지 · 바닥', '⌂'], ['minimi', '캐릭터 꾸미기', '옷 · 헤어 · 표정', '☺'], ['profile', '프로필 편집', moods.musicHomes ? '소개 · 사진 · 대표곡' : '자기소개 · 인사말 · 사진', '✎']]) {
    const button = node('button');
    button.type = 'button'; button.dataset.symbol = symbol; button.dataset.editor = kind;
    button.append(node('b', name), node('small', hint));
    button.onclick = () => openEditor(kind);
    edit.append(button);
  }
  return {
    load,
    goOwn,
    // 뽑기는 관리자 홈에서 한다. 이미 와 있으면 문구를 그대로 둔다
    enterShop() {
      if (shop) return;
      serial++; current = null; shop = true;
      musicHomes?.enterShop();
      document.body.dataset.home = 'shop';
      context('shop'); drawScene();
      document.documentElement.style.removeProperty('--home-accent');
      view.stop();
      for (const n of document.querySelectorAll('.blank')) n.classList.remove('blank');
      $('.flow').classList.remove('still'); $('.cover-sticker').hidden = false;
      renderShop();
      owner.textContent = '방울레코드';
      $('.profile-art').classList.remove('photo');
      edit.hidden = share.hidden = report.hidden = true; mine.hidden = false; message.textContent = '';
      const url = new URL(location.href); url.searchParams.delete('home'); history.replaceState(null, '', url);
      drawMember(); onChange(null); settle();
    },
    cheer() { if (shop) buddy?.act('cheer', 4000); },
    get shop() { return shop; },
    // 노래가 나오는 동안 관리자 홈의 방울이가 춤춘다. 방의 캐릭터는 늘 고른 춤을 춘다
    dance(on) { if (on === dancing) return; dancing = on; settle(); },
    markSong: markActor,
    get current() { return current; },
    update() { settle(); drawPurse(); if (current?.mine) { current.nick = getState().nick; current.owned = getState().owned; owner.textContent = `${current.nick}님의 미니홈피`; } roomSummary(); },
  };
}
