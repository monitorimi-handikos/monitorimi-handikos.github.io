import test from 'node:test';
import assert from 'node:assert/strict';
import { handoverDocument, paymentVoucher, documentReference } from './documents.js';

const loan = { id: 'Abc123', documentNumber: 1, fullName: 'Anëtari Test', personalNumber: '0000000001', phone: '000', equipmentName: 'Karrocë manuale', quantity: 3, returnedQuantity: 1, loanDate: '2026-02-01' };
const member = { id: 'member', fullName: 'Anëtari Test', personalNumber: '0000000001', start: '2027-01-01', end: '2027-12-31', previousTerms: [{ start: '2026-01-01', end: '2026-12-31' }] };
const payment = { id: 'Pay123', documentNumber: 1, memberId: member.id, date: '2026-02-01', amount: 10, method: 'Para të gatshme' };

test('equipment document contains only linked returns in date order and leaves space for the remainder', () => {
  const html = handoverDocument(loan, [
    { id: 'b', loanId: loan.id, date: '2026-04-01', quantity: 1, condition: 'E mirë' },
    { id: 'other', loanId: 'another', date: '2026-01-01', quantity: 99, condition: 'JO KJO' },
    { id: 'a', loanId: loan.id, date: '2026-03-01', quantity: 1, condition: 'E re' },
  ]);
  assert.ok(html.indexOf('01.03.2026') < html.indexOf('01.04.2026'));
  assert.ok(!html.includes('JO KJO'));
  assert.match(html, /blank-return/);
  assert.equal((html.match(/class="business-document handover-document"/g) || []).length, 2);
  assert.match(html, /Kopja e përfituesit/);
  assert.match(html, /Kopja e Handikos Ferizaj/);
  assert.match(html, /Ende në shfrytëzim: <strong>2/);
  assert.match(html, /Nënshkrimi i përfituesit/);
  assert.match(html, /Nënshkrimi i Handikos Ferizaj/);
});

test('reference survives returns and completed loans do not offer blank return rows', () => {
  const complete = handoverDocument({ ...loan, returnedQuantity: 3 });
  assert.ok(!complete.includes('blank-return'));
  assert.ok(complete.includes(documentReference('loans', loan.documentNumber)));
  assert.equal(documentReference('loans', 30000), 'DP-30000');
  assert.equal(documentReference('loans', 30000000), 'DP-30000000');
  assert.throws(() => documentReference('loans', undefined));
});

test('voucher produces matching copies for the paid amount and the historical membership term', () => {
  const html = paymentVoucher(payment, member);
  assert.match(html, /Kopja e anëtarit/);
  assert.match(html, /Kopja e Handikos Ferizaj/);
  assert.equal((html.match(/Vauçer i pagesës së anëtarësisë/g) || []).length, 2);
  assert.match(html, /01.01.2026 – 31.12.2026/);
  assert.ok(!html.includes('01.01.2027'));
  assert.equal((html.match(/VP-00001/g) || []).length, 4);
  assert.match(html, /10,00/);
});

test('cancelled vouchers mark both copies invalid and retain the reason', () => {
  const html = paymentVoucher({ ...payment, voided: true, voidReason: 'Gabim në shumë' }, member);
  assert.equal((html.match(/Nuk vlen si dëshmi pagese/g) || []).length, 2);
  assert.equal((html.match(/Gabim në shumë/g) || []).length, 2);
  assert.ok(!html.includes('konfirmon pranimin e shumës'));
});

test('private record values are escaped, including notes, references and return conditions', () => {
  const payload = '<img src=x onerror=alert(1)>';
  for (const html of [handoverDocument({ ...loan, fullName: payload, notes: payload, id: payload }, [{ id: 'x', loanId: payload, date: '2026-02-02', quantity: 1, condition: payload }]), paymentVoucher({ ...payment, notes: payload, voided: true, voidReason: payload }, { ...member, fullName: payload })]) {
    assert.ok(!html.includes(payload));
    assert.match(html, /&lt;img/);
  }
});

test('anonymization does not reintroduce personal details and missing members remain printable', () => {
  const html = paymentVoucher(payment, { ...member, fullName: '[Anonimizuar]', personalNumber: '' });
  assert.match(html, /\[Anonimizuar\]/);
  assert.ok(!html.includes('0000000001'));
  assert.match(paymentVoucher(payment), /Anëtari nuk është i disponueshëm/);
});
