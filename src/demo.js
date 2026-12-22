// 키가 없거나 API가 실패할 때 보여주는 샘플 (위치 기준 상대 좌표)
const P = [
  ['스타벅스', 'cafe', 120, 40, 0], ['모퉁이 커피', 'cafe', 80, 200, 1], ['CU', 'cvs', 60, 300, 1], ['올리브영', 'cvs', 210, 110, 0],
  ['밀담 베이커리', 'bakery', 150, 250, 1], ['우리동네 국밥', 'food', 240, 15, 1], ['온누리 약국', 'pharm', 180, 140, 1],
  ['헤어살롱 봄', 'hair', 330, 280, 1], ['이마트', 'mart', 900, 250, 0], ['S-OIL 주유소', 'gas', 620, 160, 1],
  ['SK에너지 주유소', 'gas', 1250, 20, 0], ['공영 전기차 충전소', 'ev', 400, 330, 0], ['공영주차장', 'parking', 300, 75, 0],
  ['CGV', 'movie', 1100, 120, 0], ['아웃백', 'rest', 1450, 220, 0], ['현대백화점', 'dept', 2300, 295, 0]
];
const BR = { '스타벅스': '스타벅스', '올리브영': '올리브영', 'S-OIL 주유소': 'S-OIL', 'CGV': 'CGV', '아웃백': '아웃백', '현대백화점': '현대백화점' };

export function demoData(pos) {
  const off = (d, a) => {
    const t = a * Math.PI / 180, dy = -Math.sin(t) * d, dx = Math.cos(t) * d;
    return { lat: pos.lat + dy / 111320, lng: pos.lng + dx / (111320 * Math.cos(pos.lat * Math.PI / 180)) };
  };
  const places = [], merchants = [];
  for (const [n, c, d, a, lc] of P) {
    const p = { n, c, d, b: BR[n] || null, ...off(d, a) };
    places.push(p);
    if (lc) merchants.push({ n, c, d, area: '성남시', ...off(d, a) });
  }
  return { places, merchants };
}
