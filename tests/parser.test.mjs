// 아래 문구는 흔한 카드 승인 문자 형태를 본뜬 예시입니다. 실제 알림으로 꼭 다시 확인하세요.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseNoti, sourceKey } from '../src/parser.js';

test('한 줄 승인 문자', () => {
  const p = parseNoti('신한카드(1234)승인 홍*동 12,000원(일시불)12/21 14:05 스타벅스 누적345,000원');
  assert.equal(p.issuer, '신한'); assert.equal(p.last4, '1234');
  assert.equal(p.amount, 12000); assert.equal(p.cum, 345000);
  assert.equal(p.merchant, '스타벅스'); assert.equal(sourceKey(p), '신한(1234)');
});

test('여러 줄 승인 문자', () => {
  const p = parseNoti('삼성1234승인 홍*동\n38,500원 일시불\n12/21 19:20 GS칼텍스 성남주유소\n누적1,204,300원');
  assert.equal(p.issuer, '삼성'); assert.equal(p.amount, 38500); assert.equal(p.cum, 1204300);
  assert.equal(p.merchant, 'GS칼텍스 성남주유소');
});

test('가맹점이 날짜 다음 줄에 있는 형식', () => {
  const p = parseNoti('우리(5678)승인\n홍*동\n7,800원 일시불\n12/21 08:10\n모퉁이 커피\n누적210,000원');
  assert.equal(p.issuer, '우리'); assert.equal(p.amount, 7800); assert.equal(p.merchant, '모퉁이 커피');
});

test('체크카드와 취소', () => {
  const p = parseNoti('[신한체크취소] 1234 홍*동 5,500원 12/20 13:00 CU 성남점');
  assert.equal(p.check, true); assert.equal(p.cancel, true); assert.equal(p.amount, -5500);
  assert.equal(sourceKey(p), '신한체크(1234)');
});

test('푸시 제목+본문 형식', () => {
  const p = parseNoti('신한SOL페이\n[결제] 23,000원 승인 | 우리동네 국밥 | 12/21 12:30');
  assert.equal(p.issuer, '신한'); assert.equal(p.amount, 23000);
});

test('카드 결제가 아닌 알림은 무시', () => {
  assert.equal(parseNoti('오늘의 특가! 지금 구매하면 5,000원 할인'), null);
  assert.equal(parseNoti('신한카드 승인거절 한도초과 12,000원'), null);
  assert.equal(parseNoti(''), null);
});

test('카카오톡 알림톡 (제목=보낸 곳, 본문 여러 줄)', () => {
  const p = parseNoti('신한카드\n[신한카드] 승인\n카드: 1234\n금액: 15,800원(일시불)\n일시: 12/22 12:10\n가맹점: 우리동네 국밥\n누적: 512,300원');
  assert.equal(p.issuer, '신한'); assert.equal(p.amount, 15800); assert.equal(p.cum, 512300);
  assert.equal(p.merchant, '우리동네 국밥'); assert.equal(p.last4, '1234');
});
