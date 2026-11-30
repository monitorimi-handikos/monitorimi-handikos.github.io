export const OWNER = "monitorimihandikos@gmail.com";
export const TYPES = [
  "Karrocë manuale",
  "Karrocë elektrike",
  "Shëtitore",
  "Shtrat",
  "Pajisje tjetër",
];
export const CONDITIONS = ["E mirë", "E re", "Ka nevojë për riparim"];
export const today = () => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Tirane",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  return `${p.year}-${p.month}-${p.day}`;
};
export const money = (n) =>
  new Intl.NumberFormat("sq-AL", { style: "currency", currency: "EUR" }).format(
    Number(n) || 0,
  );
export const date = (v) => (v ? v.split("-").reverse().join(".") : "—");
export const longDate = (v) => {
  const [y, m, d] = v.split("-");
  return `${Number(d)} ${["janar", "shkurt", "mars", "prill", "maj", "qershor", "korrik", "gusht", "shtator", "tetor", "nëntor", "dhjetor"][Number(m) - 1]} ${y}`;
};
export const sum = (a, key) => a.reduce((n, r) => n + (Number(r[key]) || 0), 0);
export const inPeriod = (d, from, to) =>
  !!d && (!from || d >= from) && (!to || d <= to);
export function daysUntil(d, asOf = today()) {
  return Math.round(
    (Date.parse(d + "T12:00:00Z") - Date.parse(asOf + "T12:00:00Z")) / 86400000,
  );
}
export function membership(m, payments, asOf = today()) {
  const terms = [
    ...(m.previousTerms || []),
    { start: m.start, end: m.end, fee: m.fee },
  ].sort((a, b) => b.start.localeCompare(a.start));
  const term = terms.find((t) => t.start <= asOf) || terms.at(-1);
  const paid = sum(
    payments.filter(
      (p) =>
        !p.voided &&
        p.memberId === m.id &&
        inPeriod(p.date, term.start, term.end) &&
        p.date <= asOf,
    ),
    "amount",
  );
  return {
    paid,
    due: Math.max(0, Math.round(((Number(term.fee) || 0) - paid) * 100) / 100),
    status:
      term.end < asOf
        ? "E skaduar"
        : term.start > asOf
          ? "E ardhshme"
          : paid + 0.001 < (Number(term.fee) || 0)
            ? "E papaguar"
            : "Aktive",
  };
}
export function agreementStatus(a, asOf = today()) {
  if (a.end < asOf) return "E skaduar";
  if (a.start > asOf) return "E ardhshme";
  if (daysUntil(a.end, asOf) <= 30) return "Në përfundim";
  return a.extended ? "E vazhduar" : "Aktive";
}
export function stockAt(
  equipment,
  loans,
  returns,
  asOf = today(),
  repairs = [],
) {
  const received = sum(
    equipment.filter((e) => e.receivedDate <= asOf),
    "quantity",
  );
  const issued = sum(
    loans.filter((l) => l.loanDate <= asOf),
    "quantity",
  );
  const returned = sum(
    returns.filter((r) => r.date <= asOf),
    "quantity",
  );
  const repairInitial = sum(
    equipment.filter(
      (e) => e.receivedDate <= asOf && e.condition === "Ka nevojë për riparim",
    ),
    "quantity",
  );
  const repairReturned = sum(
    returns.filter(
      (r) => r.date <= asOf && r.condition === "Ka nevojë për riparim",
    ),
    "quantity",
  );
  const repaired = sum(
    repairs.filter((r) => r.date <= asOf),
    "quantity",
  );
  return {
    received,
    inUse: issued - returned,
    available:
      received - issued + returned - repairInitial - repairReturned + repaired,
    maintenance: repairInitial + repairReturned - repaired,
    returned,
  };
}
export function loanChange(e, quantity) {
  if (!Number.isSafeInteger(quantity) || quantity < 1)
    throw Error("Sasia duhet të jetë numër i plotë pozitiv.");
  if (e.archived || quantity > e.available)
    throw Error("Sasia e kërkuar nuk është në dispozicion.");
  return {
    available: e.available - quantity,
    inUse: e.inUse + quantity,
    maintenance: e.maintenance,
  };
}
export function returnChange(e, l, quantity, condition) {
  if (
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > l.quantity - l.returnedQuantity
  )
    throw Error("Sasia e kthimit tejkalon sasinë në shfrytëzim.");
  if (!CONDITIONS.includes(condition))
    throw Error("Zgjidhni gjendjen e pajisjes.");
  const repair = condition === "Ka nevojë për riparim";
  return {
    available: e.available + (repair ? 0 : quantity),
    inUse: e.inUse - quantity,
    maintenance: e.maintenance + (repair ? quantity : 0),
  };
}
export function validate(kind, d) {
  const required =
    {
      equipment: ["name", "type", "source", "receivedDate", "condition"],
      loans: ["equipmentId", "fullName", "personalNumber", "phone", "loanDate"],
      members: [
        "fullName",
        "personalNumber",
        "birthDate",
        "gender",
        "address",
        "municipality",
        "phone",
        "registeredDate",
        "start",
        "end",
      ],
      agreements: [
        "institution",
        "type",
        "reference",
        "purpose",
        "signedDate",
        "start",
        "end",
        "responsible",
      ],
      activities: [
        "name",
        "type",
        "date",
        "location",
        "purpose",
        "targetGroup",
        "responsible",
      ],
      payments: ["memberId", "date", "method"],
      returns: ["date", "condition"],
    }[kind] || [];
  for (const k of required)
    if (typeof d[k] !== "string" || !d[k].trim())
      throw Error("Plotësoni të gjitha fushat e detyrueshme.");
  if (d.start && d.end && d.end < d.start)
    throw Error("Data e përfundimit duhet të jetë pas datës së fillimit.");
  for (const k of ["quantity", "participants"])
    if (
      k in d &&
      (!Number.isSafeInteger(Number(d[k])) ||
        Number(d[k]) < (k === "quantity" ? 1 : 0))
    )
      throw Error("Sasia dhe pjesëmarrësit duhet të jenë numra të plotë.");
  for (const k of ["fee", "amount", "value"])
    if (k in d && (!Number.isFinite(Number(d[k])) || Number(d[k]) < 0))
      throw Error("Shuma nuk mund të jetë negative.");
  if (kind === "payments" && d.amount <= 0)
    throw Error("Pagesa duhet të jetë më e madhe se zero.");
  if (d.birthDate && d.birthDate > today())
    throw Error("Datëlindja nuk mund të jetë në të ardhmen.");
  for (const k of ["receivedDate", "loanDate", "registeredDate", "signedDate"])
    if (d[k] && d[k] > today())
      throw Error("Data e regjistrimit nuk mund të jetë në të ardhmen.");
  if (kind === "payments" && d.date > today())
    throw Error("Data e pagesës nuk mund të jetë në të ardhmen.");
  if (d.personalNumber && !/^\d{10}$/.test(d.personalNumber))
    throw Error("Numri personal duhet të përmbajë 10 shifra.");
  for (const v of Object.values(d))
    if (typeof v === "string" && v.length > 5000)
      throw Error("Teksti është tepër i gjatë (maksimumi 5 000 karaktere).");
  return d;
}
export function csv(rows) {
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((value) => {
            let s = String(value ?? "");
            if (/^[\s]*[=+\-@]/.test(s)) s = "'" + s;
            return '"' + s.replaceAll('"', '""') + '"';
          })
          .join(","),
      )
      .join("\r\n")
  );
}
export const escapeHTML = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function report(data, from, to) {
  const stock = stockAt(
    data.equipment,
    data.loans,
    data.returns,
    to,
    data.repairs || [],
  );
  const counts = [
    [
      "Pajisje të pranuara",
      sum(
        data.equipment.filter((x) => inPeriod(x.receivedDate, from, to)),
        "quantity",
      ),
    ],
    [
      "Pajisje të shpërndara",
      sum(
        data.loans.filter((x) => inPeriod(x.loanDate, from, to)),
        "quantity",
      ),
    ],
    [
      "Pajisje të kthyera",
      sum(
        data.returns.filter((x) => inPeriod(x.date, from, to)),
        "quantity",
      ),
    ],
    ["Pajisje të disponueshme në fund të periudhës", stock.available],
    ["Pajisje në shfrytëzim në fund të periudhës", stock.inUse],
    ["Pajisje për riparim në fund të periudhës", stock.maintenance],
    [
      "Anëtarë të regjistruar",
      data.members.filter((x) => inPeriod(x.registeredDate, from, to)).length,
    ],
    [
      "Anëtarësi aktive në fund të periudhës",
      data.members.filter(
        (x) =>
          !x.archived &&
          x.registeredDate <= to &&
          membership(x, data.payments, to).status === "Aktive",
      ).length,
    ],
    [
      "Anëtarësi të skaduara në fund të periudhës",
      data.members.filter(
        (x) =>
          !x.archived &&
          x.registeredDate <= to &&
          membership(x, data.payments, to).status === "E skaduar",
      ).length,
    ],
    [
      "Anëtarësi të papaguara në fund të periudhës",
      data.members.filter(
        (x) =>
          !x.archived &&
          x.registeredDate <= to &&
          membership(x, data.payments, to).status === "E papaguar",
      ).length,
    ],
    [
      "Pagesa të anëtarësisë (€)",
      sum(
        data.payments.filter((x) => !x.voided && inPeriod(x.date, from, to)),
        "amount",
      ),
    ],
    [
      "Marrëveshje të nënshkruara",
      data.agreements.filter((x) => inPeriod(x.signedDate, from, to)).length,
    ],
    [
      "Vlera e marrëveshjeve të nënshkruara (€)",
      sum(
        data.agreements.filter((x) => inPeriod(x.signedDate, from, to)),
        "value",
      ),
    ],
    [
      "Aktivitete të realizuara",
      data.activities.filter(
        (x) => x.status === "Realizuar" && inPeriod(x.date, from, to),
      ).length,
    ],
    [
      "Pjesëmarrje në aktivitete",
      sum(
        data.activities.filter(
          (x) => x.status === "Realizuar" && inPeriod(x.date, from, to),
        ),
        "participants",
      ),
    ],
  ];
  return counts;
}
