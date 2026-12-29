// 배포할 파일만 dist/에 모은다.
import { cpSync, existsSync, rmSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true });
for (const path of ['index.html', 'admin.html', 'admin.css', 'admin.js', 'style.css', 'stage.css', 'app.js', 'core.js', 'rates.js', 'game.js', 'nickname.js', 'sound.js', 'sounds', 'data/memes.json', '_headers']) {
  if (existsSync(path)) cpSync(path, `dist/${path}`, { recursive: true });
}
