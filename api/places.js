// Vercel 서버리스: 카카오 로컬 카테고리 검색 프록시 (REST 키를 브라우저에 노출하지 않음)
// 환경변수 KAKAO_REST_KEY 필요
const GROUPS = ['CE7', 'FD6', 'CS2', 'MT1', 'OL7', 'PK6', 'CT1', 'PM9'];
const FAMILY = ['아웃백', 'TGI', '빕스', '애슐리'];

export function catOf(d) {
  const cn = d.category_name || '', n = d.place_name || '';
  if (/제과|베이커리/.test(cn)) return 'bakery';
  if (/백화점/.test(cn)) return 'dept';
  if (/미용/.test(cn)) return 'hair';
  switch (d.category_group_code) {
    case 'CE7': return 'cafe';
    case 'FD6': return FAMILY.some(f => n.startsWith(f)) ? 'rest' : 'food';
    case 'CS2': return 'cvs';
    case 'MT1': return 'mart';
    case 'OL7': return /충전/.test(n + cn) ? 'ev' : 'gas';
    case 'PK6': return 'parking';
    case 'CT1': return /영화/.test(cn) ? 'movie' : 'etc';
    case 'PM9': return 'pharm';
    default: return 'etc';
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const key = process.env.KAKAO_REST_KEY;
  const { lat, lng } = req.query;
  const r = Math.min(Number(req.query.r) || 1000, 2000);
  if (!key) return res.status(503).json({ error: 'KAKAO_REST_KEY 미설정' });
  if (!lat || !lng) return res.status(400).json({ error: 'lat,lng 필요' });
  const call = async (g, page) => {
    const u = `https://dapi.kakao.com/v2/local/search/category.json?category_group_code=${g}&x=${lng}&y=${lat}&radius=${r}&sort=distance&page=${page}&size=15`;
    const x = await fetch(u, { headers: { Authorization: `KakaoAK ${key}` } });
    return x.ok ? (await x.json()).documents : [];
  };
  try {
    const docs = (await Promise.all(GROUPS.flatMap(g => [call(g, 1), call(g, 2)]))).flat();
    const seen = new Set();
    const places = docs.filter(d => !seen.has(d.id) && seen.add(d.id)).map(d => ({
      n: d.place_name, c: catOf(d), lat: +d.y, lng: +d.x, addr: d.road_address_name || d.address_name, url: d.place_url
    }));
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    res.status(200).json({ places });
  } catch (e) {
    res.status(502).json({ error: String(e) });
  }
}
