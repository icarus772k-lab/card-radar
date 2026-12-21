// 결제 알림으로 카드별 월 실적 계산
export const monthKey = (ts, off = 0) => { const d = new Date(ts); d.setDate(1); d.setMonth(d.getMonth() + off); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

export function monthTotal(txs, cardId, mk) {
  let sum = 0, cum = null, cumTs = 0, n = 0;
  for (const t of txs) {
    if (t.cardId !== cardId || monthKey(t.ts) !== mk) continue;
    sum += t.amount; n++;
    if (t.cum != null && t.ts >= cumTs) { cum = t.cum; cumTs = t.ts; }
  }
  // 카드사 알림의 '누적'이 있으면 더 정확하므로 우선 사용
  return { total: cum != null ? Math.max(cum, sum) : sum, n };
}

// th(만원) 기준 구간 인덱스
export const tierFor = (th, won) => { let i = 0; th.forEach((t, k) => { if (won >= t * 10000) i = k; }); return i; };

// 지난달 알림이 있으면 자동 구간, 없으면 null
export function autoTier(card, txs, now = Date.now()) {
  if (!card.th) return null;
  const prev = monthTotal(txs, card.id, monthKey(now, -1));
  if (!prev.n) return null;
  return { tier: tierFor(card.th, prev.total), total: prev.total };
}

export function progress(card, txs, now = Date.now()) {
  const cur = monthTotal(txs, card.id, monthKey(now));
  if (!card.th) return { ...cur, next: null };
  const nx = card.th.find(t => t * 10000 > cur.total);
  return { ...cur, next: nx != null ? nx * 10000 : null };
}
