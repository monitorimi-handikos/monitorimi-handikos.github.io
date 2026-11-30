import { test } from "node:test";
import assert from "node:assert/strict";
import {
  membership,
  agreementStatus,
  stockAt,
  loanChange,
  returnChange,
  report,
  csv,
  validate,
  escapeHTML,
} from "./model.js";
test("membership dates and payments determine status, including partial and voided payments", () => {
  const m = { id: "m", start: "2026-01-01", end: "2026-12-31", fee: 20 };
  const p = [
    { memberId: "m", amount: 10, date: "2026-02-01" },
    { memberId: "m", amount: 10, date: "2026-03-01" },
    { memberId: "m", amount: 100, date: "2025-12-31" },
    { memberId: "m", amount: 10, date: "2026-02-02", voided: true },
  ];
  assert.deepEqual(membership(m, p, "2026-02-28"), {
    paid: 10,
    due: 10,
    status: "E papaguar",
  });
  assert.equal(membership(m, p, "2026-12-31").status, "Aktive");
  assert.equal(membership(m, p, "2027-01-01").status, "E skaduar");
  assert.equal(membership(m, p, "2025-12-31").status, "E ardhshme");
});
test("agreement expiry includes the last day and the 30-day notice", () => {
  const a = { start: "2026-01-01", end: "2026-12-31" };
  assert.equal(agreementStatus(a, "2026-12-01"), "Në përfundim");
  assert.equal(agreementStatus(a, "2026-12-31"), "Në përfundim");
  assert.equal(agreementStatus(a, "2027-01-01"), "E skaduar");
  assert.equal(
    agreementStatus({ ...a, extended: true }, "2026-11-01"),
    "E vazhduar",
  );
});
test("renewal preserves the historical term and its payment status", () => {
  const m = {
    id: "m",
    start: "2027-01-01",
    end: "2027-12-31",
    fee: 30,
    previousTerms: [{ start: "2026-01-01", end: "2026-12-31", fee: 20 }],
  };
  const p = [{ memberId: "m", date: "2026-02-01", amount: 20 }];
  assert.equal(membership(m, p, "2026-05-01").status, "Aktive");
  assert.equal(membership(m, p, "2027-05-01").status, "E papaguar");
  assert.equal(membership(m, p, "2027-05-01").due, 30);
});
test("stock snapshot reconstructs prior periods, damaged returns and repairs", () => {
  const e = [
    { quantity: 5, receivedDate: "2026-01-01", condition: "E re" },
    {
      quantity: 2,
      receivedDate: "2026-04-01",
      condition: "Ka nevojë për riparim",
    },
  ];
  const l = [{ quantity: 3, loanDate: "2026-02-01" }],
    r = [
      { quantity: 1, date: "2026-03-01", condition: "E mirë" },
      { quantity: 1, date: "2026-04-01", condition: "Ka nevojë për riparim" },
    ];
  assert.deepEqual(stockAt(e, l, r, "2026-02-28"), {
    received: 5,
    available: 2,
    inUse: 3,
    maintenance: 0,
    returned: 0,
  });
  assert.deepEqual(
    stockAt(e, l, r, "2026-04-30", [{ quantity: 2, date: "2026-04-20" }]),
    { received: 7, available: 5, inUse: 1, maintenance: 1, returned: 2 },
  );
});
test("stock rejects over-allocation and excess returns", () => {
  const e = { quantity: 5, available: 2, inUse: 3, maintenance: 0 };
  assert.throws(() => loanChange(e, 3));
  assert.throws(() => loanChange(e, 0));
  assert.throws(() => loanChange(e, 1.5));
  assert.throws(() => loanChange({ ...e, archived: true }, 1));
  assert.deepEqual(loanChange(e, 2), {
    available: 0,
    inUse: 5,
    maintenance: 0,
  });
  assert.throws(() =>
    returnChange(e, { quantity: 3, returnedQuantity: 2 }, 2, "E mirë"),
  );
  assert.deepEqual(
    returnChange(
      e,
      { quantity: 3, returnedQuantity: 0 },
      1,
      "Ka nevojë për riparim",
    ),
    { available: 2, inUse: 2, maintenance: 1 },
  );
});
test("period reports separate signed agreements from activities and exclude cancelled payments", () => {
  const data = {
    equipment: [],
    loans: [],
    returns: [],
    repairs: [],
    members: [],
    agreements: [{ signedDate: "2026-02-01", value: 100 }],
    activities: [
      { date: "2026-02-02", participants: 20, status: "Realizuar" },
      { date: "2026-02-03", participants: 15, status: "Planifikuar" },
    ],
    payments: [
      { date: "2026-02-03", amount: 10 },
      { date: "2026-02-04", amount: 30, voided: true },
    ],
  };
  const r = Object.fromEntries(report(data, "2026-02-01", "2026-02-28"));
  assert.equal(r["Pagesa të anëtarësisë (€)"], 10);
  assert.equal(r["Aktivitete të realizuara"], 1);
  assert.equal(r["Pjesëmarrje në aktivitete"], 20);
  assert.equal(r["Vlera e marrëveshjeve të nënshkruara (€)"], 100);
});
test("CSV escapes quotes and spreadsheet formulas; HTML escapes stored content", () => {
  const result = csv([['=HYPERLINK("evil")', " +1", "normal", "a,b", 'a"b']]);
  assert.ok(result.startsWith("\uFEFF"));
  assert.ok(result.includes("'=HYPERLINK"));
  assert.ok(result.includes("' +1"));
  assert.ok(result.includes('"a""b"'));
  assert.equal(escapeHTML('<script>"&'), "&lt;script&gt;&quot;&amp;");
});
test("validation rejects invalid quantities, personal numbers and dates", () => {
  assert.throws(() =>
    validate("returns", {
      date: "2026-01-01",
      condition: "E mirë",
      quantity: -1,
    }),
  );
  assert.throws(() =>
    validate("payments", {
      memberId: "m",
      date: "2026-01-01",
      method: "Para",
      amount: -1,
    }),
  );
  assert.throws(() =>
    validate("equipment", {
      name: "Test",
      type: "Shtrat",
      source: "Test",
      receivedDate: "2026-01-01",
      condition: "E mirë",
      quantity: 0,
    }),
  );
  assert.throws(() =>
    validate("members", { fullName: "Test", personalNumber: "abc" }),
  );
});
