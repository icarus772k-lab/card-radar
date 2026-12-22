// 카드 승인 알림(푸시·문자) 파서
// 카드사마다 문구가 달라 규칙을 느슨하게 잡고, 실제 알림으로 검증·보완해야 한다.
const ISSUER_RE = [
  ['신한', /신한/], ['삼성', /삼성/], ['현대', /현대카드|현대\(?\d{4}|^현대/], ['KB국민', /KB|국민/],
  ['롯데', /롯데/], ['하나', /하나/], ['우리', /우리/], ['NH농협', /NH|농협/], ['BC', /BC|비씨/], ['IBK기업', /IBK|기업/]
];

const num = s => Number(String(s).replace(/[^\d]/g, ''));

export function parseNoti(raw, ts = Date.now()) {
  const text = String(raw || '').replace(/\r/g, '').trim();
  if (!text) return null;
  const flat = text.replace(/\s*\n\s*/g, ' ');
  if (!/[\d,]+\s*원/.test(flat)) return null;
  if (!/승인|결제|취소|사용/.test(flat)) return null;
  if (/거절|한도초과|오류|실패/.test(flat)) return null;

  const issuer = (ISSUER_RE.find(([, re]) => re.test(flat)) || [null])[0];
  const cancel = /취소/.test(flat);
  const check = /체크/.test(flat);
  const last4 = (flat.match(/카드(?:번호)?\s*[:：]\s*[^\d]*(\d{4})/) || flat.match(/[(\[]?(\d{4})[)\]]?\s*(?:승인|취소|체크|결제)/)
    || flat.match(/카드\s*[(\[]?(\d{4})[)\]]?/)
    || flat.match(/(?:승인|취소|체크)\]?\s*(\d{4})(?![\d,])/) || [])[1] || null;

  // 누적 금액은 제외하고 첫 금액을 결제 금액으로
  const noCum = flat.replace(/누적\s*[:：]?\s*[\d,]+\s*원/g, ' ');
  const am = noCum.match(/([\d]{1,3}(?:,\d{3})+|\d+)\s*원/);
  if (!am) return null;
  const amount = num(am[1]);
  if (!amount) return null;
  const cumM = flat.match(/누적\s*[:：]?\s*([\d,]+)\s*원/);
  const cum = cumM ? num(cumM[1]) : null;

  // 가맹점: '가맹점: OO' 같은 항목형(알림톡)이 있으면 그것, 없으면 날짜·시각 뒤 ~ 누적/잔액 앞
  let merchant = (text.match(/(?:가맹점|사용처|이용처|가맹점명)\s*[:：]\s*([^\n]+)/) || [])[1]?.trim() || null;
  const lines = text.split('\n').map(s => s.trim()).filter(Boolean);
  const dt = flat.match(/(\d{1,2})[\/.-](\d{1,2})\s*(\d{1,2}):(\d{2})\s*([^\n]*)/);
  if (!merchant && dt) {
    merchant = dt[5].replace(/누적.*$|잔액.*$|일시불.*$/, '').trim();
    if (!merchant) {
      const i = lines.findIndex(l => /\d{1,2}[\/.-]\d{1,2}\s*\d{1,2}:\d{2}/.test(l));
      const nx = lines[i + 1];
      if (nx && !/누적|잔액/.test(nx)) merchant = nx;
    }
  }
  if (!merchant) {
    const cand = lines.filter(l => !/승인|취소|원|누적|잔액|\d{1,2}:\d{2}|\*|카드/.test(l));
    merchant = cand[cand.length - 1] || null;
  }
  if (merchant) merchant = merchant.replace(/^[\s\-:·]+|[\s\-:·]+$/g, '').slice(0, 40) || null;

  return { issuer, last4, check, cancel, amount: cancel ? -amount : amount, cum, merchant, ts, raw: text };
}

export const sourceKey = p => `${p.issuer || '알수없음'}${p.check ? '체크' : ''}${p.last4 ? '(' + p.last4 + ')' : ''}`;
