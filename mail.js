// 메일 한 통을 Gmail SMTP로 보낸다. 서버(Cloudflare)에서만 쓴다
const base64 = (text) => { let out = ''; for (const byte of new TextEncoder().encode(text)) out += String.fromCharCode(byte); return btoa(out); };
const word = (text) => `=?UTF-8?B?${base64(text)}?=`;

export function letter({ from, name, to, subject, text, id = crypto.randomUUID(), date = new Date() }) {
  return [`From: ${word(name)} <${from}>`, `To: <${to}>`, `Subject: ${word(subject)}`, `Date: ${date.toUTCString().replace('GMT', '+0000')}`, `Message-ID: <${id}@${from.split('@')[1]}>`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', ...base64(text).match(/.{1,76}/g)].join('\r\n');
}

export async function sendMail({ user, pass, name, to, subject, text }, connect, wait = 10000) {
  connect ??= (await import('cloudflare:sockets')).connect;
  const socket = connect({ hostname: 'smtp.gmail.com', port: 465 }, { secureTransport: 'on', allowHalfOpen: false });
  const reader = socket.readable.getReader(), writer = socket.writable.getWriter(), encoder = new TextEncoder(), decoder = new TextDecoder();
  let buffer = '';
  // 답은 여러 줄일 수 있다. '250 '처럼 번호 뒤가 빈칸인 줄이 끝이다
  const answer = async (want) => {
    for (;;) {
      const end = buffer.match(/^(\d{3}) .*\r\n/m);
      if (end) { buffer = buffer.slice(end.index + end[0].length); if (end[1] !== want) throw new Error(`smtp ${end[1]}, ${want}이어야 한다`); return; }
      const { value, done } = await reader.read();
      if (done) throw new Error('smtp 연결이 끊겼다');
      buffer += decoder.decode(value, { stream: true });
    }
  };
  const say = async (line, want) => { await writer.write(encoder.encode(`${line}\r\n`)); await answer(want); };
  let timer;
  const talk = async () => {
    await answer('220');
    await say('EHLO solsol', '250');
    await say(`AUTH PLAIN ${base64(`\0${user}\0${pass}`)}`, '235');
    await say(`MAIL FROM:<${user}>`, '250');
    await say(`RCPT TO:<${to}>`, '250');
    await say('DATA', '354');
    await say(`${letter({ from: user, name, to, subject, text })}\r\n.`, '250');
    await writer.write(encoder.encode('QUIT\r\n')).catch(() => {});
  };
  try { await Promise.race([talk(), new Promise((_, no) => { timer = setTimeout(() => no(new Error('smtp 시간 초과')), wait); })]); }
  finally { clearTimeout(timer); await Promise.resolve(socket.close()).catch(() => {}); }
}
