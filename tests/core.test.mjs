import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS } from '../src/cards.js';
import { rank, mergeLocal, nameSim } from '../src/match.js';
import { autoTier, progress, tierFor, monthKey } from '../src/spend.js';
import { build, catOfType } from '../scripts/build-merchants.mjs';
import { catOf } from '../api/places.js';

const S = { own: { dd: 1, rpm: 1, ev: 1, wv: 1 }, tier: { dd: 2, rpm: 1, ev: 1, wv: 1 }, lcOn: 1, lcRate: 8 };
const tierOf = c => S.tier[c.id];
const mon = new Date('2026-12-21T12:00:00+09:00'); // 월요일

test('지역화폐 가맹점이면 지역화폐가 1순위', () => {
  const r = rank({ n: '모퉁이 커피', c: 'cafe', lc: 1 }, S, tierOf, mon);
  assert.equal(r[0].c.id, 'local');
});
test('스타벅스는 우리V 20%', () => {
  const r = rank({ n: '스타벅스', c: 'cafe', b: '스타벅스' }, S, tierOf, mon);
  assert.equal(r[0].c.id, 'wv');
});
test('평일 주유는 DD 주말적립 제외, RPM 우선', () => {
  const r = rank({ n: 'SK주유소', c: 'gas' }, S, tierOf, mon);
  assert.equal(r[0].c.id, 'rpm');
});
test('전기차 충전은 iD EV', () => {
  assert.equal(rank({ n: '충전소', c: 'ev' }, S, tierOf, mon)[0].c.id, 'ev');
});

test('이름 유사도와 가맹점 병합', () => {
  assert.equal(nameSim('스타벅스 성남모란점', '스타벅스성남모란점'), 1);
  const places = [{ n: '모퉁이 커피', c: 'cafe', lat: 37.42, lng: 127.12 }, { n: '스타벅스', c: 'cafe', lat: 37.421, lng: 127.121 }];
  const merchants = [{ n: '모퉁이커피', c: 'cafe', lat: 37.4201, lng: 127.1201 }, { n: '동네 꽃집', c: 'etc', lat: 37.425, lng: 127.125 }];
  const m = mergeLocal(places, merchants);
  assert.equal(m.find(x => x.n === '모퉁이 커피').lc, 1);
  assert.equal(m.find(x => x.n === '스타벅스').lc, 0);
  assert.ok(m.find(x => x.n === '동네 꽃집' && x.onlyLocal));
});

test('결제 알림으로 실적 구간 자동 판정', () => {
  const rpm = CARDS.find(c => c.id === 'rpm');
  const now = new Date('2026-12-21').getTime(), prev = new Date('2026-11-15').getTime();
  const tx = [
    { cardId: 'rpm', ts: prev, amount: 400000, cum: null },
    { cardId: 'rpm', ts: prev + 1000, amount: 230000, cum: null },
    { cardId: 'rpm', ts: now, amount: 120000, cum: 120000 }
  ];
  assert.deepEqual(autoTier(rpm, tx, now), { tier: 1, total: 630000 });
  const pg = progress(rpm, tx, now);
  assert.equal(pg.total, 120000); assert.equal(pg.next, 500000);
  assert.equal(autoTier(rpm, [], now), null);
  assert.equal(tierFor([0, 50, 100, 200], 2000000), 3);
  assert.equal(monthKey(new Date('2026-01-10').getTime(), -1), '2025-12');
});

test('공공데이터 → 성남 가맹점만', () => {
  const rows = build([
    { 가맹점명: '밀담베이커리', 위도: '37.4201', 경도: '127.1301', 사용처지역코드: '41135', 표준산업분류코드명: '제과점업', 도로명주소: '경기 성남시 분당구' },
    { 가맹점명: '수원 국밥', 위도: '37.26', 경도: '127.01', 사용처지역코드: '41111', 표준산업분류코드명: '한식 음식점업' },
    { 가맹점명: '좌표없음', 사용처지역코드: '41131' }
  ]);
  assert.equal(rows.length, 1); assert.equal(rows[0][0], '밀담베이커리'); assert.equal(rows[0][3], 'bakery');
  assert.equal(catOfType('한식 일반 음식점업'), 'food');
});

test('카카오 카테고리 매핑', () => {
  assert.equal(catOf({ category_group_code: 'FD6', category_name: '음식점 > 간식 > 제과,베이커리', place_name: '밀담' }), 'bakery');
  assert.equal(catOf({ category_group_code: 'OL7', category_name: '교통 > 주유소', place_name: 'S-OIL 성남' }), 'gas');
  assert.equal(catOf({ category_group_code: 'OL7', category_name: '교통 > 충전소', place_name: '전기차충전소' }), 'ev');
  assert.equal(catOf({ category_group_code: 'FD6', category_name: '음식점 > 양식', place_name: '아웃백 야탑점' }), 'rest');
});

test('가맹점 업종 분류 (상호명 + KSIC 코드)', async () => {
  const { catOfType: c } = await import('../api/_merchant.js');
  assert.equal(c('음식점 및 주점업', '카페프리헷 분당산들마을점', '562'), 'cafe');
  assert.equal(c('음식점 및 주점업', '보릿고개', '560'), 'food');
  assert.equal(c('식료품 제조업', '단춘떡 전문점', '100'), 'etc');
  assert.equal(c('식료품 제조업', '언니의식빵가게', '100'), 'bakery');
  assert.equal(c('교육 서비스업', '분당야탑점 멘토즈 스터디카페', '850'), 'etc');
  assert.equal(c('기타 개인 서비스업', '라온스터디카페야탑점', '960'), 'etc');
  assert.equal(c('교육 서비스업', '한국음식문화직업전문학교', '850'), 'etc');
  assert.equal(c('소매업; 자동차 제외', '스카이 안경마트', '960'), 'etc');
  assert.equal(c('음식점 및 주점업', '이마트24 성남MMA점', '562'), 'cvs');
  assert.equal(c('소매업; 자동차 제외', '모노마트 성남점', '471'), 'mart');
  assert.equal(c('소매업; 자동차 제외', '다정한슈퍼', '470'), 'cvs');
});
