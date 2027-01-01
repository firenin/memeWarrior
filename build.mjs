// 배포할 파일만 dist/에 모은다.
import { cpSync, existsSync, rmSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true });
for (const path of ['index.html', 'privacy.html', 'admin.html', 'admin.css', 'admin.js', 'style.css', 'stage.css', 'homes.css', 'cards.css', 'shop.css', 'app.js', 'song-player.js', 'home.js', 'home-editor.js', 'home-music.js', 'guest-setting.js', 'pixel.js', 'core.js', 'rates.js', 'game.js', 'decor.js', 'minimi.js', 'hair.js', 'pen.js', 'moves.js', 'mascot.js', 'goods.js', 'nickname.js', 'sound.js', 'sounds', 'data/memes.json', '_headers']) {
  if (existsSync(path)) cpSync(path, `dist/${path}`, { recursive: true });
}
