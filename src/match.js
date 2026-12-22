import { CARDS, LOCAL } from './cards.js';

const weekend = (now = new Date()) => [0, 6].includes(now.getDay());

// 장소 하나에 대해 결제수단별 최선 혜택을 높은 순으로
export function rank(p, S, tierOf, now = new Date(), cards = CARDS) {
  const out = [];
  if (p.lc) {
    if (S.locals) {
      // 이 가게 지역(시·군·구)의 지역화폐를 내가 등록해 뒀을 때만
      const L = S.locals[p.area];
      if (L && L.on) out.push({ c: { ...LOCAL, name: L.name }, b: { t: `충전 할인 ${L.rate}%가 적용된 지역화폐로 결제` }, v: L.rate, lc: 1 });
    } else if (p.own !== false && S.lcOn) out.push({ c: LOCAL, b: { t: `충전 할인 ${S.lcRate}%가 적용된 지역화폐로 결제` }, v: S.lcRate, lc: 1 });
  }
  for (const c of cards) {
    if (!S.own[c.id]) continue;
    const ti = tierOf(c);
    let best = null;
    for (const b of c.ben) {
      const hit = b.cats.includes(p.c) && (!b.brands || b.brands.includes(p.b));
      const any = b.cats[0] === '*' && !p.online;
      if (!hit && !any) continue;
      let v = b.v[ti] || 0;
      if (b.weekend && !weekend(now)) v = 0;
      if (!best || v > best.v) best = { c, b, v };
    }
    if (best) out.push(best);
  }
  return out.sort((x, y) => y.v - x.v);
}

// 상호명 정규화와 유사도 (카카오 장소 ↔ 지역화폐 가맹점 매칭)
export const norm = s => String(s || '').toLowerCase().replace(/\(주\)|주식회사|㈜/g, '').replace(/[\s\-_.·()]/g, '');
const bigrams = s => { const a = new Set(); for (let i = 0; i < s.length - 1; i++) a.add(s.slice(i, i + 2)); return a; };
export function nameSim(a, b) {
  a = norm(a); b = norm(b);
  if (!a || !b) return 0;
  if (a === b || a.includes(b) || b.includes(a)) return 1;
  const A = bigrams(a), B = bigrams(b);
  let n = 0; A.forEach(x => B.has(x) && n++);
  return (2 * n) / (A.size + B.size || 1);
}

export function haversine(a, b) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// 카카오 장소 목록에 가맹점 여부(lc)를 붙이고, 매칭 안 된 가맹점은 따로 추가
export function mergeLocal(places, merchants) {
  const used = new Set();
  const out = places.map(p => {
    let hit = -1;
    merchants.forEach((m, i) => {
      if (used.has(i) || hit >= 0) return;
      if (haversine(p, m) <= 80 && nameSim(p.n, m.n) >= 0.5) hit = i;
    });
    if (hit >= 0) { used.add(hit); const m = merchants[hit]; return { ...p, lc: 1, rgn: m.rgn, area: m.area, pay: m.pay }; }
    return { ...p, lc: 0 };
  });
  merchants.forEach((m, i) => { if (!used.has(i)) out.push({ ...m, lc: 1, onlyLocal: 1 }); });
  return out;
}
