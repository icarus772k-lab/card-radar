// 커피 행사: data/deals.json 에서 읽어 오늘 유효한 것만 골라 줌
// ok 가 true 인 행사만 노출 (자동 수집 초안은 ok:false 로 넣고, 확인 후 true 로)
export const kstDate = (now = new Date()) => new Date(now.getTime() + 9 * 3600e3).toISOString().slice(0, 10);

const valid = d => d.ok === true && d.brand && d.title && /^https:\/\//.test(d.src || '');

// 한 번짜리 행사는 end 가 필수: 마감일을 모르면 노출하지 않음
export function isActive(d, today = kstDate()) {
  if (!valid(d)) return false;
  if (d.monthlyDay) return +today.slice(8) === d.monthlyDay && (!d.end || today <= d.end);
  return !!d.end && (!d.start || d.start <= today) && today <= d.end;
}
export const activeDeals = (deals, today = kstDate()) =>
  deals.filter(d => isActive(d, today)).sort((a, b) => (a.end || today).localeCompare(b.end || today));
export const monthlyDeals = (deals, today = kstDate()) =>
  deals.filter(d => valid(d) && d.monthlyDay && !isActive(d, today) && (!d.end || today <= d.end));

const md = s => `${+s.slice(5, 7)}월 ${+s.slice(8)}일`;
export const untilText = (d, today = kstDate()) => (d.monthlyDay || d.end === today ? '오늘까지' : `${md(d.end)}까지`);

export async function loadDeals() {
  try {
    const r = await fetch('data/deals.json');
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    return { updated: j.updated || '', deals: Array.isArray(j.deals) ? j.deals : [] };
  } catch (e) { return { updated: '', deals: [], error: true }; }
}
