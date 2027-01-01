// 같은 코드로 만드는 다른 게임. node games/build.mjs gif|song → out/<이름>/에 바로 실행·배포할 수 있는 폴더를 만든다.
//   확인: PORT=5180 node out/gif/serve.mjs    배포: out/<이름>/에서 npx wrangler pages deploy --branch main
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const key = process.argv[2];
if (!['gif', 'song'].includes(key)) throw new Error('gif 또는 song');
const from = `games/${key}`, out = `out/${key}`;
rmSync(out, { recursive: true, force: true });
for (const path of ['app.js', 'song-player.js', 'home.js', 'home-editor.js', 'home-music.js', 'guest-setting.js', 'pixel.js', 'admin.html', 'admin.css', 'admin.js', 'core.js', 'nickname.js', 'mail.js', 'sound.js', 'sounds', 'functions', 'migrations', 'dev-db.js', 'serve.mjs', '_headers', 'package.json', 'build.mjs']) cpSync(path, `${out}/${path}`, { recursive: true });
for (const path of ['game.js', 'decor.js', 'minimi.js', 'hair.js', 'pen.js', 'moves.js', 'mascot.js', 'goods.js', 'stage.css', 'homes.css', 'cards.css', 'shop.css', 'dance.html', 'privacy.html', 'wrangler.toml']) if (existsSync(`${from}/${path}`)) cpSync(`${from}/${path}`, `${out}/${path}`);
cpSync(existsSync(`${from}/rates.js`) ? `${from}/rates.js` : 'rates.js', `${out}/rates.js`);
cpSync(`${from}/memes.json`, `${out}/data/memes.json`);

const { text, css } = JSON.parse(readFileSync(`${from}/page.json`, 'utf8'));
let html = readFileSync('index.html', 'utf8').replaceAll('\r\n', '\n');
for (const [before, after] of Object.entries(text)) {
  if (!html.includes(before)) throw new Error(`index.html에 없는 문구: ${before}`);
  html = html.replaceAll(before, after);
}
// 가운데 그림(봉투)을 그 게임의 그림으로 바꾼다
const drawing = /<svg viewBox="0 0 300 200"[\s\S]*?<\/svg>/;
if (!drawing.test(html)) throw new Error('index.html에 봉투 그림이 없다');
html = html.replace(drawing, readFileSync(`${from}/object.svg`, 'utf8').trim());
writeFileSync(`${out}/index.html`, html);
writeFileSync(`${out}/style.css`, `${readFileSync('style.css', 'utf8')}\n${css.join('\n')}\n`);
process.chdir(out);
await import(new URL(`../${out}/build.mjs`, import.meta.url));
console.log(`${out} 완성`);
