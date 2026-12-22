// Vercel 서버리스: 반경 내 지역화폐 가맹점
// 1순위: data/merchants.json (scripts/build-merchants.mjs 로 만든 파일)
// 2순위: 실시간 조회 — 카카오로 내 위치의 읍면동코드를 구하고, 한국조폐공사 가맹점 API를 그 동네 단위로 조회
//   환경변수: DATA_GO_KR_KEY(공공데이터 인증키), KAKAO_REST_KEY, (선택) MINT_API_URL
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { toMerchant, areaOf } from './_merchant.js';

const MINT = process.env.MINT_API_URL || 'https://apis.data.go.kr/B190001/localFranchisesV3/franchiseV3';
let FILE = null;
const loadFile = () => {
  if (FILE) return FILE;
  try { FILE = JSON.parse(readFileSync(join(process.cwd(), 'data', 'merchants.json'), 'utf8')).rows || []; }
  catch { FILE = []; }
  return FILE;
};

const dist = (a, b) => {
  const R = 6371000, r = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

// 반경을 덮도록 중심 + 주변 8점의 법정동코드(앞 8자리)를 모음
async function emdCodes(lat, lng, r) {
  const key = process.env.KAKAO_REST_KEY;
  const dLat = (r * 0.7) / 111320, dLng = (r * 0.7) / (111320 * Math.cos(lat * Math.PI / 180));
  const pts = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const codes = new Set();
  await Promise.all(pts.map(async ([a, b]) => {
    const u = `https://dapi.kakao.com/v2/local/geo/coord2regioncode.json?x=${lng + b * dLng}&y=${lat + a * dLat}`;
    const x = await fetch(u, { headers: { Authorization: `KakaoAK ${key}` } });
    if (!x.ok) return;
    const d = (await x.json()).documents?.find(v => v.region_type === 'B');
    if (d?.code) codes.add(String(d.code).slice(0, 8));
  }));
  return [...codes];
}

const cache = new Map(); // 읍면동코드 → { t, rows }
const TTL = 6 * 3600 * 1000;
let last = null; // 디버그용 마지막 응답 정보

async function byEmd(code) {
  const hit = cache.get(code);
  if (hit && Date.now() - hit.t < TTL) return hit.rows;
  const rows = [];
  for (let page = 1; page <= 10; page++) {
    const u = new URL(MINT);
    u.searchParams.set('serviceKey', process.env.DATA_GO_KR_KEY);
    u.searchParams.set('page', page); u.searchParams.set('perPage', 1000); u.searchParams.set('returnType', 'JSON');
    u.searchParams.set('cond[emd_cd::EQ]', code);
    const x = await fetch(u);
    const text = await x.text();
    let j = null; try { j = JSON.parse(text); } catch {}
    last = { code, status: x.status, totalCount: j?.totalCount, sampleKeys: j?.data?.[0] ? Object.keys(j.data[0]) : null, sample: j?.data?.[0] || null, body: x.ok && j ? null : text.slice(0, 500), url: u.toString().replace(/serviceKey=[^&]+/, 'serviceKey=***') };
    if (!x.ok || !j) throw new Error(`가맹점 API ${x.status}`);
    const data = j.data || j.response?.body?.items?.item || [];
    rows.push(...data);
    const total = j.matchCount ?? j.totalCount;
    if (data.length < 1000 || (total && rows.length >= total)) break;
  }
  cache.set(code, { t: Date.now(), rows });
  return rows;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const lat = Number(req.query.lat), lng = Number(req.query.lng);
  const r = Math.min(Number(req.query.r) || 1000, 2000);
  if (!lat || !lng) return res.status(400).json({ error: 'lat,lng 필요' });
  const me = { lat, lng };
  // 이 지역화폐가 쓰이는 지역만 (예: 성남시 4113). 비우면 전 지역
  // 기본은 전 지역. ?only=4113 처럼 주면 그 지역만
  const region = String(req.query.only || process.env.LOCAL_REGION || '').replace(/\D/g, '');
  const inRegion = code => !region || String(code || '').startsWith(region);
  try {
    let merchants = [], source;
    const file = loadFile();
    if (file.length) {
      source = 'file';
      for (const [n, la, lo, c, addr] of file) { const m = { n, lat: la, lng: lo, c, addr, area: areaOf(addr) }; if (dist(me, m) <= r) merchants.push(m); }
    } else if (process.env.DATA_GO_KR_KEY && process.env.KAKAO_REST_KEY) {
      source = 'live';
      const codes = await emdCodes(lat, lng, r);
      const lists = await Promise.all(codes.map(byEmd));
      const seen = new Set();
      const tally = {};
      for (const row of lists.flat()) {
        const m = toMerchant(row);
        if (m && req.query.debug === 'cats') { const k = `${m.c} | ${row.ksic_cd_nm || ''} | ${row.ksic_cd || ''}`; (tally[k] ||= { n: 0, ex: m.n }).n++; }
        if (!m || dist(me, m) > r || (m.rgn && !inRegion(m.rgn))) continue;
        const k = m.n + m.lat + m.lng; if (seen.has(k)) continue; seen.add(k);
        merchants.push(m);
      }
      if (req.query.debug === 'fields') {
        const F = ['pvsn_inst_cd', 'frcs_reg_se', 'frcs_reg_se_nm', 'frcs_stlm_info_se', 'frcs_stlm_info_se_nm', 'te_gds_hd_yn', 'bk_awa_perf_hd_yn', 'sale_base_excs_frcs_yn', 'ppr_frcs_aply_yn', 'onl_dlvy_ent_use_yn', 'pos_use_yn', 'alt_text', 'qr_reg_conm', 'usage_rgn_cd'];
        const out = {};
        for (const row of lists.flat()) for (const f of F) { const v = String(row[f] ?? '(없음)').slice(0, 40); ((out[f] ||= {})[v] = (out[f][v] || 0) + 1); }
        for (const f of F) out[f] = Object.entries(out[f] || {}).sort((a, b) => b[1] - a[1]).slice(0, 12);
        return res.status(200).json(out);
      }
      if (req.query.debug === 'cats') return res.status(200).json(Object.entries(tally).sort((a, b) => b[1].n - a[1].n).slice(0, 60).map(([k, v]) => `${v.n}  ${k}  (예: ${v.ex})`));
      if (req.query.debug) return res.status(200).json({ source, region, codes, count: merchants.length, last, first: merchants.slice(0, 3) });
    } else source = 'none';
    merchants.sort((a, b) => dist(me, a) - dist(me, b));
    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
    res.status(200).json({ source, merchants: merchants.slice(0, 500) });
  } catch (e) {
    res.status(req.query.debug ? 200 : 502).json({ error: String(e.message || e), stack: req.query.debug ? String(e.stack).slice(0, 400) : undefined, last: req.query.debug ? last : undefined });
  }
}
