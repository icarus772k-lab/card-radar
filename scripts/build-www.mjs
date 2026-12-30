// 안드로이드 앱에 넣을 웹 파일을 www/ 로 복사
import { cpSync, rmSync, mkdirSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const www = new URL('www/', root);
rmSync(www, { recursive: true, force: true });
mkdirSync(www);
for (const f of ['index.html', 'styles.css', 'config.js', 'src', 'coffee.html', 'data/deals.json']) cpSync(new URL(f, root), new URL(f, www), { recursive: true });
console.log('www/ 준비 완료 — 앱용 config.js 의 apiBase 를 Vercel 주소로 바꿨는지 확인하세요');
