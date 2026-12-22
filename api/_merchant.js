// 가맹점 원본 데이터(공공데이터 API·파일)의 열 이름을 앱 형식으로 바꾸는 공용 함수
// (파일명이 _ 로 시작하면 Vercel이 API 경로로 만들지 않음)
export const COLS = {
  name: ['가맹점명', 'frcs_nm', 'frcsNm', 'mrhst_nm', 'affiliateNm', 'bplcNm', '상호명'],
  lat: ['위도', 'lat', 'la', 'frcs_lat', 'latitude', 'REFINE_WGS84_LAT'],
  lng: ['경도', 'lot', 'lo', 'lng', 'lon', 'frcs_lot', 'longitude', 'REFINE_WGS84_LOGT'],
  region: ['사용처지역코드', 'usage_rgn_cd', 'usg_rgn_cd', 'usageRgnCd'],
  code: ['ksic_cd', '표준산업분류코드', 'std_indst_clsf_cd'],
  type: ['표준산업분류코드명', 'ksic_cd_nm', 'std_indst_clsf_cd_nm', '업종명', 'indutyNm'],
  addr: ['가맹점주소', 'frcs_addr', 'frcs_rdnm_addr', '도로명주소', '소재지도로명주소', '주소', 'addr'],
  state: ['가맹점 이용상태 구분명', '가맹점이용상태구분명', 'frcs_use_stts_se_nm', 'frcs_stts_nm']
};
const RX = {
  name: /(frcs|mrhst|가맹점).*(nm|명)$/i, lat: /(^|_)(lat|la)$|위도/i, lng: /(^|_)(lot|lon|lng|lo)$|경도/i,
  code: /^ksic_cd$|산업분류코드$/i, type: /(ksic|indst|산업|업종).*(nm|명)$/i, addr: /addr|주소/i, region: /rgn_cd|지역코드/i, state: /(stts|상태).*(nm|명)$/i
};

export function pick(row, k) {
  for (const c of COLS[k]) if (row[c] != null && row[c] !== '') return String(row[c]).trim();
  const key = Object.keys(row).find(x => RX[k].test(x) && row[x] != null && row[x] !== '');
  return key ? String(row[key]).trim() : '';
}

// 업종 분류: 조폐공사 데이터의 업종은 '음식점 및 주점업(56x)'처럼 큰 분류뿐이라
// 상호명을 먼저 보고, 그다음 업종 코드(KSIC 앞 3자리)로 판단한다.
export function catOfType(t = '', n = '', code = '') {
  const nm = String(n), c3 = String(code).slice(0, 3);
  // 이름에 '카페'가 들어가도 카페가 아닌 곳
  const notCafe = /스터디|독서실|키즈|룸카페|보드게임|만화|PC|피씨|애견|고양이|과일|네일|공부|당구|노래|도서관/i.test(nm);
  if (/^(85|86)/.test(c3)) return 'etc';                         // 교육·보건(학원·병원)
  if (/약국/.test(nm)) return 'pharm';
  if (/미용|헤어|hair|이발|바버|barber/i.test(nm)) return 'hair';
  if (/주유|오일뱅크|에너지|칼텍스|S-?OIL|에쓰오일/i.test(nm)) return 'gas';
  if (/편의점|^CU|^GS25|세븐일레븐|이마트24|미니스톱|씨스페이스/i.test(nm)) return 'cvs';
  if (/베이커리|제과|빵|브레드|bakery|도넛|케이크|cake/i.test(nm)) return 'bakery';
  if (!notCafe && /카페|커피|coffee|cafe|다방|티하우스|찻집|빙수|디저트|로스터/i.test(nm)) return 'cafe';
  if (/안경/.test(nm)) return 'etc';
  if (/마트|하나로|식자재|슈퍼|super/i.test(nm)) return /슈퍼|super/i.test(nm) ? 'cvs' : 'mart';
  if (c3 === '561') return 'food';                               // 음식점업
  if (c3 === '562') return 'food';                               // 주점·음료점(카페 이름이 아니면 술집 등)
  if (c3 === '560') return 'food';
  if (c3 === '471') return 'mart';                               // 종합 소매(슈퍼·마트)
  if (c3) return 'etc';
  // 업종 코드가 없을 때(파일 데이터 등)만 업종명으로 추정
  if (/커피|카페|다방/.test(t)) return 'cafe';
  if (/제과|빵/.test(t)) return 'bakery';
  if (/약국|의약품/.test(t)) return 'pharm';
  if (/미용|이용원/.test(t)) return 'hair';
  if (/주유|연료/.test(t)) return 'gas';
  if (/편의점|슈퍼/.test(t)) return 'cvs';
  if (/음식점|식당|한식|중식|일식|양식|분식|치킨|피자|주점/.test(t)) return 'food';
  return 'etc';
}

// 영업 중이 아닌 가맹점 제외
// 가맹점 해지(이용상태 '해지'·코드 03)와 사업자 폐업·휴업 제외
export const active = row =>
  !/해지|중지|탈퇴/.test(String(row.frcs_reg_se_nm ?? row['가맹점 이용상태 구분명'] ?? '')) && String(row.frcs_reg_se ?? '') !== '03' &&
  !/해지|중지|탈퇴|폐업|휴업|정지/.test(pick(row, 'state'));

// 결제 유형: 카드 / 모바일 / 지류(종이상품권)
export const payOf = row => {
  const s = String(row.frcs_stlm_info_se_nm ?? row['가맹점 결제유형 구분명'] ?? '');
  return ['카드', '모바일', '지류'].filter(k => s.includes(k));
};

export function toMerchant(row) {
  const n = pick(row, 'name'), lat = Number(pick(row, 'lat')), lng = Number(pick(row, 'lng'));
  if (!n || !lat || !lng || !active(row)) return null;
  const addr = pick(row, 'addr');
  return { n, lat: +lat.toFixed(6), lng: +lng.toFixed(6), c: catOfType(pick(row, 'type'), n, pick(row, 'code')), addr, rgn: pick(row, 'region'), area: areaOf(addr), pay: payOf(row) };
}

// 주소에서 지역화폐가 속한 시·군·구 이름 (예: '경기 성남시 중원구…' → 성남시, '서울 종로구…' → 종로구)
export function areaOf(addr) {
  const t = String(addr || '').split(/\s+/);
  return t.slice(1, 3).find(x => /[시군]$/.test(x)) || t.slice(1, 3).find(x => /구$/.test(x)) || '';
}
