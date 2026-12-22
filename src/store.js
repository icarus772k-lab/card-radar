// 모든 개인 데이터(보유 카드, 지역화폐, 결제 알림)는 이 기기의 localStorage에만 저장
const K = 'cardradar.v2';
// 새 사용자는 빈 지갑에서 시작
const DEF = { own: {}, tier: {}, photo: {}, locals: {}, custom: [], map: {}, tx: [] };

export function load() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(K) || '{}'); } catch {}
  const S = { ...DEF, ...saved };
  // 예전 버전(성남사랑 하나만 켜고 끄던 설정) → 지역별 지역화폐 목록으로 옮김
  if (!saved.locals && 'lcOn' in saved) {
    S.locals = { '성남시': { name: '성남사랑상품권', rate: saved.lcRate || 8, on: saved.lcOn ? 1 : 0 } };
  }
  delete S.lcOn; delete S.lcRate;
  return S;
}
export function save(S) {
  try { localStorage.setItem(K, JSON.stringify(S)); } catch {}
}
