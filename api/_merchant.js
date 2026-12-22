// 가맹점 원본 데이터(공공데이터 API·파일)의 열 이름을 앱 형식으로 바꾸는 공용 함수
// (파일명이 _ 로 시작하면 Vercel이 API 경로로 만들지 않음)
export const COLS = {
  name: ['가맹점명', 'frcs_nm', 'frcsNm', 'mrhst_nm', 'affiliateNm', 'bplcNm', '상호명'],
  lat: ['위도', 'lat', 'la', 'frcs_lat', 'latitude', 'REFINE_WGS84_LAT'],
  lng: ['경도', 'lot', 'lo', 'lng', 'lon', 'frcs_lot', 'longitude', 'REFINE_WGS84_LOGT'],
  region: ['사용처지역코드', 'usage_rgn_cd', 'usg_rgn_cd', 'usageRgnCd'],
  type: ['표준산업분류코드명', 'ksic_cd_nm', 'std_indst_clsf_cd_nm', '업종명', 'indutyNm'],
  addr: ['가맹점주소', 'frcs_addr', 'frcs_rdnm_addr', '도로명주소', '소재지도로명주소', '주소', 'addr'],
  state: ['가맹점 이용상태 구분명', '가맹점이용상태구분명', 'frcs_use_stts_se_nm', 'frcs_stts_nm']
};
const RX = {
  name: /(frcs|mrhst|가맹점).*(nm|명)$/i, lat: /(^|_)(lat|la)$|위도/i, lng: /(^|_)(lot|lon|lng|lo)$|경도/i,
  type: /(ksic|indst|산업|업종).*(nm|명)$/i, addr: /addr|주소/i, region: /rgn_cd|지역코드/i, state: /(stts|상태).*(nm|명)$/i
};

export function pick(row, k) {
  for (const c of COLS[k]) if (row[c] != null && row[c] !== '') return String(row[c]).trim();
  const key = Object.keys(row).find(x => RX[k].test(x) && row[x] != null && row[x] !== '');
  return key ? String(row[key]).trim() : '';
}

export function catOfType(t, n = '') {
  const s = t + ' ' + n;
  if (/커피|카페|다방/.test(s)) return 'cafe';
  if (/제과|빵|베이커리/.test(s)) return 'bakery';
  if (/약국|의약품/.test(s)) return 'pharm';
  if (/미용|이용원|헤어/.test(s)) return 'hair';
  if (/주유|석유|연료/.test(s)) return 'gas';
  if (/편의점|슈퍼|잡화|생활용품/.test(s)) return 'cvs';
  if (/마트|식료품/.test(s)) return 'mart';
  if (/음식|식당|한식|중식|일식|양식|분식|치킨|피자|주점|요리|국수|구내식당/.test(s)) return 'food';
  return 'etc';
}

// 영업 중이 아닌 가맹점 제외
export const active = row => !/해지|중지|탈퇴|폐업|휴업|정지/.test(pick(row, 'state'));

export function toMerchant(row) {
  const n = pick(row, 'name'), lat = Number(pick(row, 'lat')), lng = Number(pick(row, 'lng'));
  if (!n || !lat || !lng || !active(row)) return null;
  const addr = pick(row, 'addr');
  return { n, lat: +lat.toFixed(6), lng: +lng.toFixed(6), c: catOfType(pick(row, 'type'), n), addr, rgn: pick(row, 'region'), area: areaOf(addr) };
}

// 주소에서 지역화폐가 속한 시·군·구 이름 (예: '경기 성남시 중원구…' → 성남시, '서울 종로구…' → 종로구)
export function areaOf(addr) {
  const t = String(addr || '').split(/\s+/);
  return t.slice(1, 3).find(x => /[시군]$/.test(x)) || t.slice(1, 3).find(x => /구$/.test(x)) || '';
}
