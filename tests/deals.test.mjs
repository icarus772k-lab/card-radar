import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { activeDeals, monthlyDeals, untilText, kstDate } from '../src/deals.js';
import { brandOf, BRANDS } from '../src/cards.js';

const base = { brand: '더벤티', title: 't', src: 'https://a.b', ok: true };
test('행사: 기간 안에서만, 마감 당일까지 노출', () => {
  const d = [{ ...base, start: '2026-12-24', end: '2026-12-30' }];
  assert.equal(activeDeals(d, '2026-12-23').length, 0);
  assert.equal(activeDeals(d, '2026-12-30').length, 1);
  assert.equal(untilText(d[0], '2026-12-30'), '오늘까지');
  assert.equal(activeDeals(d, '2026-12-31').length, 0);
});
test('행사: 미승인·마감일 없음은 숨김', () => {
  assert.equal(activeDeals([{ ...base, end: '2026-12-31', ok: false }, { ...base }], '2026-12-30').length, 0);
});
test('행사: 매월 반복은 그날만', () => {
  const d = [{ ...base, monthlyDay: 20 }];
  assert.equal(activeDeals(d, '2027-01-20').length, 1);
  assert.equal(activeDeals(d, '2027-01-21').length, 0);
  assert.equal(monthlyDeals(d, '2027-01-21').length, 1);
});
test('행사: 날짜는 한국 시간 기준', () => assert.equal(kstDate(new Date('2026-12-30T15:00:00Z')), '2026-12-31'));
test('저가 커피 브랜드 인식', () => {
  assert.equal(brandOf('메가MGC커피 야탑역점'), '메가MGC커피');
  assert.equal(brandOf('매머드익스프레스 판교점'), '매머드커피');
  assert.equal(brandOf('컴포즈커피 모란점'), '컴포즈커피');
});
test('deals.json 의 브랜드는 모두 인식 가능한 이름', () => {
  const names = new Set(BRANDS.map(b => b[1]));
  for (const d of JSON.parse(readFileSync(new URL('../data/deals.json', import.meta.url))).deals) assert.ok(names.has(d.brand), d.brand);
});
