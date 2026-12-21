// Vercel 서버리스: 지역화폐 가맹점 중 반경 내 목록
// data/merchants.json 은 scripts/build-merchants.mjs 로 공공데이터에서 만든 파일
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

let DATA = null;
const load = () => DATA ??= JSON.parse(readFileSync(join(process.cwd(), 'data', 'merchants.json'), 'utf8'));

const dist = (a, b) => {
  const R = 6371000, r = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const lat = Number(req.query.lat), lng = Number(req.query.lng);
  const r = Math.min(Number(req.query.r) || 1000, 2000);
  if (!lat || !lng) return res.status(400).json({ error: 'lat,lng 필요' });
  const { rows } = load();
  const me = { lat, lng }, dLat = r / 111320, dLng = r / (111320 * Math.cos(lat * Math.PI / 180));
  const merchants = [];
  for (const [n, la, lo, c, addr] of rows) {
    if (Math.abs(la - lat) > dLat || Math.abs(lo - lng) > dLng) continue;
    const m = { n, lat: la, lng: lo, c, addr };
    if (dist(me, m) <= r) merchants.push(m);
  }
  res.setHeader('Cache-Control', 's-maxage=3600');
  res.status(200).json({ merchants: merchants.slice(0, 400) });
}
