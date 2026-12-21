// 모든 개인 데이터(보유 카드, 결제 알림)는 이 기기의 localStorage에만 저장
const K = 'cardradar.v2';
const DEF = { own: { dd: 1, rpm: 1, ev: 1, wv: 1 }, tier: { dd: 2, rpm: 1, ev: 1, wv: 1 }, photo: {}, lcOn: 1, lcRate: 8, map: {}, tx: [] };

export function load() {
  try { return { ...DEF, ...JSON.parse(localStorage.getItem(K) || '{}') }; } catch { return { ...DEF }; }
}
export function save(S) {
  try { localStorage.setItem(K, JSON.stringify(S)); } catch {}
}
