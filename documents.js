import { escapeHTML as h, date, money, inPeriod } from './model.js';

// The complete, case-sensitive Firestore ID keeps references unique and stable.
export const documentReference = (kind, id) => `${kind === 'loans' ? 'DP' : 'VP'}-${id}`;
const value = (label, text) => `<div><dt>${h(label)}</dt><dd>${h(text ?? '—')}</dd></div>`;
const signatures = (left, right) => `<div class="document-signatures"><div><strong>${h(left)}</strong><span>Emri dhe mbiemri: ____________________</span><span>Nënshkrimi: _________________________</span></div><div><strong>${h(right)}</strong><span>Emri dhe mbiemri: ____________________</span><span>Nënshkrimi / vula: ___________________</span></div></div>`;
const header = (title, reference, copy = '') => `<header class="document-header"><img src="./handikos-logo.png" alt="Handikos Ferizaj" width="156" height="40"><div><strong>HANDIKOS FERIZAJ</strong><span>${h(copy || 'Pajisjet asistive')}</span></div></header><h2>${h(title)}</h2><p class="document-reference">Nr. ${h(reference)}</p>`;
const footer = reference => `<p class="document-footer">Handikos Ferizaj · ${h(reference)} · Ruajeni këtë dokument në evidencën e organizatës.</p>`;

export function handoverDocument(loan, returns = []) {
  const reference = documentReference('loans', loan.id);
  const history = returns.filter(r => r.loanId === loan.id).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const remaining = Math.max(0, loan.quantity - (loan.returnedQuantity || 0));
  const returnRows = history.map(r => `<tr><td>${h(date(r.date))}</td><td>${h(r.quantity)}</td><td>${h(r.condition)}${r.notes ? `<br><span>${h(r.notes)}</span>` : ''}</td><td class="signature-cell">________________</td><td class="signature-cell">________________</td></tr>`).join('');
  const blankRow = '<tr class="blank-return"><td>____________</td><td>______</td><td>________________</td><td>________________</td><td>________________</td></tr>';
  return `<article class="business-document handover-document">${header('Dokument i dorëzimit, pranimit dhe kthimit të pajisjes', reference)}
    <h3>Dorëzimi dhe pranimi</h3><dl class="document-fields">${value('Dorëzuesi', 'Handikos Ferizaj')}${value('Data e dorëzimit', date(loan.loanDate))}${value('Përfituesi / pranuesi', loan.fullName)}${value('Numri personal', loan.personalNumber || '—')}${value('Telefoni', loan.phone || '—')}${value('Sasia e dorëzuar', loan.quantity)}<div class="document-wide"><dt>Pajisja</dt><dd>${h(loan.equipmentName || '—')}</dd></div></dl>
    <p class="document-write-line">Gjendja e pajisjes gjatë dorëzimit: __________________________________________________</p>
    ${loan.notes ? `<p class="document-notes"><strong>Shënime të dorëzimit:</strong> ${h(loan.notes)}</p>` : ''}
    <p>Handikos Ferizaj dorëzon pajisjen e përshkruar më sipër dhe përfituesi konfirmon pranimin e saj në sasinë dhe gjendjen e evidentuar.</p>
    ${signatures('Përfituesi / pranuesi', 'Përfaqësuesi i Handikos Ferizaj')}
    <section class="document-returns"><h3>Kthimi në Handikos Ferizaj</h3><p>Kthyer në evidencë: <strong>${h(loan.returnedQuantity || 0)}</strong> · Ende në shfrytëzim: <strong>${h(remaining)}</strong></p>
    <p>Në kthim plotësoni datën, sasinë dhe gjendjen. Përfituesi dorëzon dhe përfaqësuesi i Handikos Ferizaj pranon pajisjen me nënshkrimet përkatëse.</p>
    <div class="document-table-wrap"><table><thead><tr><th>Data e kthimit</th><th>Sasia</th><th>Gjendja / shënime</th><th>Nënshkrimi i përfituesit</th><th>Nënshkrimi i Handikos Ferizaj</th></tr></thead><tbody>${returnRows}${remaining > 0 ? blankRow : ''}</tbody></table></div>
    <p class="document-write-line">Emri i përfaqësuesit që pranon kthimin: ____________________________________________</p></section>
    ${footer(reference)}</article>`;
}

export function paymentVoucher(payment, member) {
  const reference = documentReference('payments', payment.id);
  const term = [...(member?.previousTerms || []), ...(member ? [{ start: member.start, end: member.end }] : [])].find(t => inPeriod(payment.date, t.start, t.end));
  const voucher = copy => `<article class="business-document payment-voucher${payment.voided ? ' voucher-voided' : ''}">${header('Vauçer i pagesës së anëtarësisë', reference, copy)}
    ${payment.voided ? `<div class="document-void"><strong>ANULUAR — Nuk vlen si dëshmi pagese</strong><p>Arsyeja: ${h(payment.voidReason || '—')}</p></div>` : ''}
    <dl class="document-fields">${value('Anëtari', member?.fullName || 'Anëtari nuk është i disponueshëm')}${value('Numri personal', member?.personalNumber || '—')}${value('Data e pagesës', date(payment.date))}${value('Mënyra e pagesës', payment.method)}${value('Qëllimi', 'Pagesë për anëtarësim')}${value('Periudha e anëtarësisë', term ? `${date(term.start)} – ${date(term.end)}` : '—')}</dl>
    <p class="document-amount"><span>Shuma e paguar</span><strong>${h(money(payment.amount))}</strong></p>
    ${payment.notes ? `<p class="document-notes"><strong>Referenca / shënime:</strong> ${h(payment.notes)}</p>` : ''}
    <p>${payment.voided ? 'Kjo pagesë është anuluar në evidencë.' : 'Handikos Ferizaj konfirmon pranimin e shumës së mësipërme për pagesën e anëtarësisë.'}</p>
    ${signatures('Anëtari / paguesi', 'Pagesën e pranoi — Handikos Ferizaj')}${footer(reference)}</article>`;
  return `<div class="voucher-copies">${voucher('Kopja e anëtarit')}${voucher('Kopja e Handikos Ferizaj')}</div>`;
}
