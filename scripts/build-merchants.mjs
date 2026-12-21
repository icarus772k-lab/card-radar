// 공공데이터(전국지역화폐가맹점표준데이터 등)에서 성남 가맹점만 골라 data/merchants.json 생성
//
// 사용법
//   파일:  node scripts/build-merchants.mjs 받은파일.csv        (CSV·JSON, UTF-8/EUC-KR 자동 판별)
//   API :  DATA_GO_KR_KEY=인증키 node scripts/build-merchants.mjs --url "API주소"
// 옵션
//   --region 4113    사용처지역코드 앞자리 (성남시 = 4113)
//   --addr 성남시    지역코드가 없으면 주소에 이 글자가 든 행만
import { readFileSync, writeFileSync } from 'node:fs';
import { pick, catOfType, toMerchant } from '../api/_merchant.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const REGION = opt('--region', '4113');
const ADDR = opt('--addr', '성남시');

export { catOfType };

function decode(buf) {
  const u = new TextDecoder('utf-8').decode(buf);
  return u.includes('\uFFFD') ? new TextDecoder('euc-kr').decode(buf) : u.replace(/^\uFEFF/, '');
}
function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(f); f = ''; }
    else if (ch === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (ch !== '\r') f += ch;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [h, ...body] = rows;
  return body.filter(r => r.length > 1).map(r => Object.fromEntries(h.map((k, i) => [k.trim(), r[i]])));
}
const itemsOf = j => j?.response?.body?.items?.item ?? j?.body?.items?.item ?? j?.body?.items ?? j?.items ?? j?.data ?? (Array.isArray(j) ? j : []);

async function fromApi(url) {
  const key = process.env.DATA_GO_KR_KEY;
  if (!key) throw new Error('DATA_GO_KR_KEY 환경변수가 필요해요');
  const out = [];
  for (let page = 1; page < 2000; page++) {
    const u = new URL(url);
    u.searchParams.set('serviceKey', key); u.searchParams.set('pageNo', page); u.searchParams.set('numOfRows', 1000); u.searchParams.set('type', 'json');
    const r = await fetch(u); if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const items = [].concat(itemsOf(await r.json()) || []);
    if (!items.length) break;
    out.push(...items); process.stdout.write(`\r${out.length}건 받음`);
  }
  console.log();
  return out;
}

export function build(records) {
  const rows = [];
  for (const r of records) {
    const m = toMerchant(r);
    if (!m) continue;
    const code = pick(r, 'region');
    const inRegion = code ? code.startsWith(REGION) : m.addr.includes(ADDR);
    if (inRegion) rows.push([m.n, m.lat, m.lng, m.c, m.addr]);
  }
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const url = opt('--url');
  const file = args.find(a => !a.startsWith('--') && a !== url && a !== opt('--region') && a !== opt('--addr'));
  let records;
  if (url) records = await fromApi(url);
  else if (file) {
    const text = decode(readFileSync(file));
    records = file.endsWith('.json') ? itemsOf(JSON.parse(text)) : parseCSV(text);
  } else { console.error('파일 경로나 --url 을 주세요'); process.exit(1); }
  const rows = build(records);
  if (!rows.length && records.length) console.warn('조건에 맞는 행이 없어요. 첫 행의 열 이름:', Object.keys(records[0]).join(', '));
  writeFileSync(new URL('../data/merchants.json', import.meta.url), JSON.stringify({ source: url || file, built: new Date().toISOString().slice(0, 10), rows }));
  console.log(`성남 가맹점 ${rows.length}곳 → data/merchants.json`);
}
