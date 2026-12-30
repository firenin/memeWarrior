// 인증 메일이 실제로 나가는지 본다. 보내는 주소 자신에게 한 통 보낸다. 비밀번호는 화면에 찍지 않는다
//   node tools/mail.mjs <앱 비밀번호를 적은 파일>
import { readFileSync } from 'node:fs';
import { Duplex } from 'node:stream';
import tls from 'node:tls';
import { sendMail } from '../mail.js';

const user = process.env.MAIL_USER ?? 'memeWarriorGame@gmail.com', pass = readFileSync(process.argv[2], 'utf8').replace(/\s/g, '');
const connect = ({ hostname, port }) => { const socket = tls.connect({ host: hostname, port, servername: hostname }), { readable, writable } = Duplex.toWeb(socket); return { readable, writable, close: () => { socket.destroy(); } }; };
try { await sendMail({ user, pass, name: '솔솔노래', to: user, subject: '솔솔노래 메일 시험', text: '이 메일이 보이면 인증 메일을 보낼 수 있어요.' }, connect); console.log('보냈다. 받은편지함을 확인한다'); }
catch (error) { console.error(`보내지 못했다: ${error.message}${/535/.test(error.message) ? ' (주소나 앱 비밀번호가 다르다)' : ''}`); process.exitCode = 1; }
