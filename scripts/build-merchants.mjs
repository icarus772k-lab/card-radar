// 공공데이터(전국지역화폐가맹점표준데이터 등)에서 성남 가맹점만 골라 data/merchants.json 생성
//
// 사용법
//   파일:  node scripts/build-merchants.mjs 받은파일.csv        (CSV·JSON, UTF-8/EUC-KR 자동 판별)
//   API :  DATA_GO_KR_KEY=인증키 node scripts/build-merchants.mjs --url "API주소"
// 옵션
//   --region 4113    사용처지역코드 앞자리 (성남시 = 4113)
//   --addr 성남시    지역코드가 없으면 주소에 이 글자가 든 행만
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const REGION = opt('--region', '4113');
const ADDR = opt('--addr', '성남시');

const COLS = {
  name: ['가맹점명', '상호명', '가맹점상호', 'frcsNm', 'affiliateNm', 'mrhstNm', 'bplcNm'],
  lat: ['위도', '정제WGS84위도', 'lat', 'la', 'latitude', 'REFINE_WGS84_LAT'],
  lng: ['경도', '정제WGS84경도', 'lot', 'lo', 'lng', 'longitude', 'REFINE_WGS84_LOGT'],
  region: ['사용처지역코드', '지역코드', 'usageRgnCd', 'ctpvSggCd'],
  type: ['표준산업분류코드명', '업종명', '업종', 'indutyNm', 'INDUTYPE_NM', 'stdIndustClsfNm'],
  addr: ['도로명주소', '소재지도로명주소', '가맹점도로명주소', '주소', 'roadNmAddr', 'REFINE_ROADNM_ADDR', '지번주소', '소재지지번주소']
};
const pick = (row, keys) => { for (const k of keys) if (row[k] != null && row[k] !== '') return String(row[k]).trim(); return ''; };

export function catOfType(t, n = '') {
  const s = t + ' ' + n;
  if (/커피|카페|다방/.test(s)) return 'cafe';
  if (/제과|빵|베이커리/.test(s)) return 'bakery';
  if (/약국|의약품/.test(s)) return 'pharm';
  if (/미용|이용원|헤어/.test(s)) return 'hair';
  if (/주유|석유/.test(s)) return 'gas';
  if (/편의점|슈퍼|잡화|생활용품/.test(s)) return 'cvs';
  if (/마트|식료품/.test(s)) return 'mart';
  if (/음식|식당|한식|중식|일식|양식|분식|치킨|피자|주점|요리/.test(s)) return 'food';
  return 'etc';
}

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
    const n = pick(r, COLS.name), lat = Number(pick(r, COLS.lat)), lng = Number(pick(r, COLS.lng));
    if (!n || !lat || !lng) continue;
    const code = pick(r, COLS.region), addr = pick(r, COLS.addr);
    const inRegion = code ? code.startsWith(REGION) : addr.includes(ADDR);
    if (!inRegion) continue;
    rows.push([n, +lat.toFixed(6), +lng.toFixed(6), catOfType(pick(r, COLS.type), n), addr]);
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
