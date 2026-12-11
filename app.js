import * as store from "./data.js";
import { handoverDocument, paymentVoucher, documentReference } from "./documents.js";
import {
  OWNER,
  TYPES,
  CONDITIONS,
  today,
  money,
  date,
  longDate,
  sum,
  membership,
  agreementStatus,
  daysUntil,
  report,
  inPeriod,
  csv,
  escapeHTML as h,
} from "./model.js";
const $ = (s) => document.querySelector(s),
  root = $("#root"),
  modal = $("#modal");
const paths = {
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  box: "M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10 M7 5l9 4",
  users:
    "M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2 M16 3a4 4 0 010 8 M22 21v-2a4 4 0 00-3-3.87 M13 7a4 4 0 11-8 0 4 4 0 018 0",
  file: "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z M14 2v6h6 M8 13h8 M8 17h5",
  activity: "M3 11l18-6v14L3 13z M7 14l2 7h4l-2-6",
  chart: "M4 3v18h18 M9 16v-5 M14 16V7 M19 16v-9",
  settings:
    "M12 8a4 4 0 100 8 4 4 0 000-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2",
  plus: "M12 5v14 M5 12h14",
  arrow: "M5 12h14 M14 7l5 5-5 5",
  download: "M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5",
  search: "M21 21l-5-5 M18 10a8 8 0 11-16 0 8 8 0 0116 0",
  logout: "M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4 M16 17l5-5-5-5 M21 12H9",
  lock: "M6 11h12v10H6z M8 11V7a4 4 0 018 0v4",
  close: "M6 6l12 12 M6 18L18 6",
  calendar: "M4 5h16v16H4z M16 3v4 M8 3v4 M4 11h16",
  check: "M5 12l4 4L19 6",
  menu: "M3 6h18 M3 12h18 M3 18h18",
  clock: "M12 8v4l3 2 M22 12a10 10 0 11-20 0 10 10 0 0120 0",
  edit: "M16 3l5 5-12 12H4v-5z M14 5l5 5",
  heart:
    "M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 00-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 000-7.8",
};
const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name] || paths.file}"/></svg>`;
const nav = [
  ["dashboard", "Përmbledhja", "grid"],
  ["equipment", "Pajisjet asistive", "box"],
  ["members", "Anëtarësia", "users"],
  ["agreements", "Marrëveshjet", "file"],
  ["activities", "Aktivitetet", "activity"],
  ["reports", "Raportet", "chart"],
  ["settings", "Administrimi", "settings"],
];
let user = null,
  role = null,
  data = store.emptyData(),
  ready = false,
  stopData = () => {},
  route = "",
  tab = "",
  search = "",
  status = "",
  archived = false,
  page = 1,
  from = today().slice(0, 4) + "-01-01",
  to = today(),
  dataError = "";
const canEdit = () => ["admin", "editor"].includes(role);
const roleName = (r) =>
  ({ admin: "Administrator", editor: "Redaktor", viewer: "Vetëm lexim" })[r] ||
  "Pa qasje";
const act = (label, action, extra = "", cls = "") =>
  `<button type="button" class="btn ${cls}" data-action="${action}" ${extra}>${label}</button>`;
const badge = (s) =>
  `<span class="badge ${/skaduar|papaguar|Anuluar/.test(s) ? "bad" : /përfundim|riparim|Planifikuar|shfrytëzim/.test(s) ? "warn" : /ardhshme|Arkivuar/.test(s) ? "neutral" : ""}">${h(s)}</span>`;
const titleCell = (a, b = "") =>
  `<span class="cell-title">${h(a)}</span>${b ? `<span class="cell-sub">${h(b)}</span>` : ""}`;
const btnNew = (kind, label) =>
  canEdit()
    ? act(icon("plus") + label, "new", `data-kind="${kind}"`, "primary")
    : "";
const brand = `<a class="brand" href="#dashboard" aria-label="Handikos Ferizaj · Përmbledhja"><img src="./handikos-logo.png" width="156" height="40" alt="Handikos"><span class="brand-location">FERIZAJ</span></a>`;
function toast(message, error = false) {
  const el = $("#toast");
  el.textContent = message;
  el.className = `show ${error ? "error" : ""}`;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (el.className = ""), 5000);
}
function friendly(e) {
  console.error(e);
  return (
    {
      "auth/popup-closed-by-user": "Dritarja e hyrjes u mbyll. Provoni sërish.",
      "auth/popup-blocked":
        "Lejoni dritaren e hyrjes në shfletues dhe provoni sërish.",
      "auth/unauthorized-domain":
        "Kjo adresë nuk është autorizuar ende për hyrje. Kontaktoni administratorin.",
      "auth/network-request-failed": "Lidhja dështoi. Kontrolloni internetin.",
      "permission-denied":
        "Nuk keni leje për këtë veprim. Kontrolloni llogarinë ose kontaktoni administratorin.",
      unavailable: "Shërbimi nuk është i disponueshëm. Provoni përsëri.",
    }[e.code] ||
    e.message ||
    "Veprimi dështoi. Provoni përsëri."
  );
}
function download(blob, name) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function empty(label, description, kind) {
  return `<div class="empty">${icon("file")}<strong>${h(label)}</strong><p>${h(description)}</p>${kind ? btnNew(kind, "Shto regjistrimin e parë") : ""}</div>`;
}
function head(title, description, actions = "") {
  return `<div class="page-head"><div><span class="eyebrow">MONITORIMI DHE VLERËSIMI</span><h1 id="page-title" tabindex="-1">${title}</h1><p class="subtitle">${description}</p></div><div class="head-actions">${actions}</div></div>`;
}
function stat(label, value, note, ic) {
  return `<article class="stat"><div class="stat-top"><span>${label}</span><span class="stat-icon">${icon(ic)}</span></div><div class="stat-value">${h(value)}</div><div class="stat-note">${h(note)}</div></article>`;
}
function panel(title, body, link = "", description = "") {
  return `<section class="panel"><div class="panel-head"><div><h2>${title}</h2>${description ? `<p>${description}</p>` : ""}</div>${link}</div>${body}</section>`;
}
function renderLogin() {
  root.innerHTML = `<div class="login-layout"><section class="login-story">${brand}<div><span class="eyebrow" style="color:#d9f4ff">ÇDO VEPRIM KA RËNDËSI</span><h1>Më pranë komunitetit.<br>Më të qartë në rezultate.</h1><p>Një hapësirë e përbashkët për të evidentuar punën, për të përcjellë mbështetjen dhe për të vlerësuar ndikimin e Handikos Ferizaj.</p><div class="login-features">${[
    ["box", "Pajisjet asistive"],
    ["users", "Anëtarësia"],
    ["file", "Marrëveshjet"],
    ["activity", "Aktivitetet"],
  ]
    .map(([i, t]) => `<div>${icon(i)}${t}</div>`)
    .join(
      "",
    )}</div></div><small>Në shërbim të një komuniteti gjithëpërfshirës.</small></section><main class="login-main" id="main"><div class="login-card"><div class="lock-icon">${icon("lock")}</div><span class="eyebrow">PLATFORMA E BRENDSHME</span><h2>${user ? "Qasja kërkon autorizim" : "Mirë se vini përsëri"}</h2><p>${user ? `Llogaria <strong>${h(user.email)}</strong> nuk është autorizuar. Kërkoni që administratori t’ju shtojë te përdoruesit.` : "Hyni me llogarinë tuaj të autorizuar Google për të hapur platformën e monitorimit dhe vlerësimit."}</p>${act(user ? "Ndrysho llogarinë" : "Vazhdo me Google", user ? "logout" : "login", "", "primary")}<p id="login-error" class="form-error" role="alert"></p><p class="login-note">${icon("lock")} Të dhënat janë të qasshme vetëm për stafin e autorizuar.<br>Handikos Ferizaj · Monitorimi dhe vlerësimi</p><a class="login-guide" href="./udhezuesi.html" target="_blank" rel="noopener">Udhëzuesi i përdorimit →</a></div></main></div>`;
}
function shell() {
  root.innerHTML = `<div class="shell"><aside class="sidebar">${brand}<div><p class="nav-label">HAPËSIRA E PUNËS</p><nav aria-label="Navigimi kryesor">${nav
    .filter((n) => n[0] !== "settings" || role === "admin")
    .map(
      ([id, label, i]) =>
        `<a href="#${id}" data-nav="${id}">${icon(i)}${label}</a>`,
    )
    .join(
      "",
    )}<a class="guide-link" href="./udhezuesi.html" target="_blank" rel="noopener">${icon("file")}Udhëzuesi</a></nav></div><div class="sidebar-bottom"><div class="help-card"><strong>${icon("heart")} Çdo e dhënë, një hap përpara.</strong>Evidentimi i rregullt na ndihmon të ofrojmë mbështetje më të mirë.</div><div class="user"><span class="avatar">${h(
    (user.displayName || "H")
      .split(" ")
      .map((s) => s[0])
      .slice(0, 2)
      .join(""),
  )}</span><div class="user-text"><strong>${roleName(role)}</strong><small title="${h(user.email)}">${h(user.email)}</small></div><button class="icon-button" data-action="logout" aria-label="Dil nga llogaria">${icon("logout")}</button></div></div></aside><div class="workspace"><header class="topbar"><a class="mobile-brand" href="#dashboard" aria-label="Handikos Ferizaj"><img src="./handikos-logo.png" alt="Handikos Ferizaj" width="156" height="40"></a><button class="icon-button mobile-menu" data-action="menu" aria-label="Hap menynë">${icon("menu")}</button><div class="crumb">HANDIKOS FERIZAJ <span>/</span> <strong id="crumb"></strong></div><span class="top-date">${longDate(today())}</span><span class="connection"><i class="dot"></i><span>Lidhur me platformën</span></span></header><div id="offline"></div><div id="loadline" class="loading-line"></div><div id="data-error" role="alert"></div><main id="main" aria-labelledby="page-title"></main></div></div>`;
  render();
  connectivity();
}
function connectivity() {
  const el = $("#offline");
  if (el)
    el.innerHTML = navigator.onLine
      ? ""
      : '<div class="notice offline-banner">Nuk ka lidhje me internetin. Të dhënat mund të mos jenë të përditësuara. Ndryshimet kërkojnë lidhje.</div>';
  document
    .querySelectorAll(".connection .dot")
    .forEach((e) => e.classList.toggle("off", !navigator.onLine));
}
function dashboard() {
  const live = (k) => data[k].filter((x) => !x.archived),
    equipment = live("equipment"),
    members = live("members"),
    agreements = live("agreements"),
    activities = live("activities");
  const activeMembers = members.filter(
      (m) => membership(m, data.payments).status === "Aktive",
    ).length,
    available = sum(equipment, "available"),
    inUse = sum(data.equipment, "inUse");
  const ending = agreements.filter(
      (a) => agreementStatus(a) === "Në përfundim",
    ),
    expired = members.filter(
      (m) => membership(m, data.payments).status === "E skaduar",
    ),
    unpaid = members.filter(
      (m) => membership(m, data.payments).status === "E papaguar",
    );
  const activeAgreements = agreements.filter((a) =>
    ["Aktive", "Në përfundim", "E vazhduar"].includes(agreementStatus(a)),
  ).length;
  const realized = activities.filter(
    (a) =>
      a.status === "Realizuar" && a.date.slice(0, 4) === today().slice(0, 4),
  );
  const totals = TYPES.map((t) => ({
      type: t,
      available: sum(
        equipment.filter((e) => e.type === t),
        "available",
      ),
    })),
    max = Math.max(...totals.map((t) => t.available), 1);
  const latest = [...data.activities.filter((a) => !a.archived)]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4);
  const alerts = [
    ...ending.map(
      (a) =>
        `<div class="alert-row">${icon("file")}<div><strong>${h(a.institution)}</strong><small>Përfundon më ${date(a.end)}</small></div>${badge("Në përfundim")}</div>`,
    ),
    ...(expired.length
      ? [
          `<a class="alert-row" href="#members" style="text-decoration:none">${icon("users")}<div><strong>${expired.length} anëtarësi të skaduara</strong><small>Kontrolloni periudhën dhe rinovimin.</small></div>${icon("arrow")}</a>`,
        ]
      : []),
    ...(unpaid.length
      ? [
          `<a class="alert-row" href="#members" style="text-decoration:none">${icon("clock")}<div><strong>${unpaid.length} anëtarësi të papaguara</strong><small>Evidentoni pagesat e pranuara.</small></div>${icon("arrow")}</a>`,
        ]
      : []),
  ];
  return (
    head(
      "Përmbledhja",
      "Një pamje e qartë e punës dhe mbështetjes sonë.",
      `<a class="btn" href="#reports">${icon("chart")}Hap raportet</a>`,
    ) +
    `<div class="intro-banner"><div><h2>Mirë se vini, ${h(user.displayName?.split(" ")[0] || "Handikos")}.</h2><p>Të dhënat e përditësuara sot, vendime më të mira nesër.</p></div><span class="intro-badge">${icon("lock")}Hapësirë e sigurt e stafit</span></div><div class="stats">${stat("Pajisje në dispozicion", available, `${inUse} pajisje në shfrytëzim`, "box")}${stat("Anëtarësi aktive", activeMembers, `${members.length} anëtarë në regjistër`, "users")}${stat("Marrëveshje aktive", activeAgreements, `${ending.length} në përfundim brenda 30 ditëve`, "file")}${stat("Aktivitete këtë vit", realized.length, `${sum(realized, "participants")} pjesëmarrje të evidentuara`, "activity")}</div><div class="grid-two">${panel("Gjendja e pajisjeve", equipment.length ? `<div class="panel-body">${totals.map((t) => `<div class="stock-row"><span>${h(t.type)}</span><div class="bar"><span style="width:${Math.round((t.available / max) * 100)}%"></span></div><strong>${t.available}</strong></div>`).join("")}<div class="legend"><span><i></i>Të disponueshme në depo</span><span>${sum(equipment, "maintenance")} për riparim</span></div></div>` : empty("Depoja juaj fillon këtu", "Regjistroni pajisjet e pranuara për të përcjellë gjendjen.", "equipment"), '<a class="text-link" href="#equipment">Shiko depon →</a>', "Pajisje të disponueshme sipas llojit")}${panel("Kërkojnë vëmendje", alerts.length ? alerts.join("") : empty("Çdo gjë është në rregull", "Këtu shfaqen anëtarësitë e skaduara dhe marrëveshjet në përfundim."), "", "Njoftime nga regjistrimet tuaja")}</div>${panel("Aktivitetet e fundit", latest.length ? `<div class="table-wrap"><table><thead><tr><th>AKTIVITETI</th><th>DATA</th><th>PJESËMARRËS</th><th>STATUSI</th><th></th></tr></thead><tbody>${latest.map((a) => `<tr><td>${titleCell(a.name, a.location)}</td><td>${date(a.date)}</td><td>${a.participants}</td><td>${badge(a.status)}</td><td>${act("Shiko", "detail", `data-kind="activities" data-id="${a.id}"`, "small")}</td></tr>`).join("")}</tbody></table></div>` : empty("Ende asnjë aktivitet", "Evidentoni aktivitetet dhe rezultatet e arritura.", "activities"), '<a class="text-link" href="#activities">Të gjitha aktivitetet →</a>')}<h2 class="section-title" style="border:0">Hapësirat e punës</h2><div class="quick-grid">${nav
      .slice(1, 5)
      .map(
        ([id, label, i]) =>
          `<a class="quick-card" href="#${id}">${icon(i)}${label}${icon("arrow")}</a>`,
      )
      .join("")}</div>`
  );
}
const schemas = {
  equipment: [
    ["name", "Emërtimi / identifikimi i pajisjes", "text", true],
    ["type", "Lloji i pajisjes", TYPES, true],
    ["receivedDate", "Data e pranimit", "date", true],
    ["quantity", "Sasia e pranuar", "number", true],
    ["source", "Burimi / donatori", "text", true],
    ["condition", "Gjendja në pranim", CONDITIONS, true],
    ["notes", "Shënime", "textarea"],
  ],
  members: [
    ["fullName", "Emri dhe mbiemri", "text", true],
    ["personalNumber", "Numri personal", "personal", true],
    ["birthDate", "Datëlindja", "date", true],
    [
      "gender",
      "Gjinia",
      ["Femër", "Mashkull", "Tjetër", "E padeklaruar"],
      true,
    ],
    ["address", "Adresa", "text", true],
    ["municipality", "Komuna", "text", true],
    ["phone", "Numri i telefonit", "tel", true],
    ["contact", "Kontakti shtesë / email", "text"],
    ["registeredDate", "Data e regjistrimit", "date", true],
    ["start", "Fillimi i anëtarësisë", "date", true],
    ["end", "Përfundimi i anëtarësisë", "date", true],
    ["fee", "Tarifa e anëtarësimit (€)", "money", true],
    ["notes", "Shënime", "textarea"],
  ],
  agreements: [
    ["institution", "Institucioni / organizata / donatori", "text", true],
    [
      "type",
      "Lloji i marrëveshjes",
      ["Mirëkuptim", "Bashkëpunim", "Financim", "Donacion", "Ofrim shërbimesh"],
      true,
    ],
    ["reference", "Numri / referenca", "text", true],
    ["responsible", "Personi përgjegjës", "text", true],
    ["signedDate", "Data e nënshkrimit", "date", true],
    ["start", "Data e fillimit", "date", true],
    ["end", "Data e përfundimit", "date", true],
    ["value", "Vlera financiare (€)", "money"],
    ["purpose", "Qëllimi dhe përshkrimi", "textarea", true],
    ["extended", "Marrëveshje e vazhduar", "checkbox"],
    ["notes", "Shënime", "textarea"],
  ],
  activities: [
    ["name", "Emërtimi i aktivitetit / fushatës", "text", true],
    [
      "type",
      "Lloji i aktivitetit",
      ["Sensibilizues", "Informues", "Edukativ", "Promovues", "Tjetër"],
      true,
    ],
    ["date", "Data e realizimit", "date", true],
    ["location", "Vendi i realizimit", "text", true],
    ["targetGroup", "Grupi i synuar", "text", true],
    ["participants", "Numri i pjesëmarrësve", "number", true],
    ["partners", "Institucionet / partnerët", "text"],
    ["responsible", "Personat përgjegjës", "text", true],
    ["funding", "Burimi i financimit", "text"],
    ["status", "Statusi", ["Realizuar", "Planifikuar", "Anuluar"], true],
    ["purpose", "Qëllimi dhe përshkrimi", "textarea", true],
    ["results", "Rezultatet e arritura", "textarea"],
    ["notes", "Shënime", "textarea"],
  ],
  loans: [
    ["equipmentId", "Pajisja", "equipment", true],
    ["quantity", "Sasia e dorëzuar", "number", true],
    ["fullName", "Emri dhe mbiemri i përfituesit", "text", true],
    ["personalNumber", "Numri personal", "personal", true],
    ["phone", "Numri i telefonit", "tel", true],
    ["loanDate", "Data e dorëzimit", "date", true],
    ["notes", "Shënime", "textarea"],
  ],
  renewals: [
    ["start", "Fillimi i periudhës së re", "date", true],
    ["end", "Përfundimi i periudhës së re", "date", true],
    ["fee", "Tarifa e anëtarësimit (€)", "money", true],
  ],
  repairs: [
    ["quantity", "Sasia e riparuar", "number", true],
    ["date", "Data e përfundimit të riparimit", "date", true],
    ["notes", "Përshkrimi i riparimit", "textarea"],
  ],
  returns: [
    ["quantity", "Sasia e kthyer", "number", true],
    ["date", "Data e kthimit", "date", true],
    ["condition", "Gjendja pas kthimit", CONDITIONS, true],
    ["notes", "Shënime", "textarea"],
  ],
  payments: [
    ["amount", "Shuma e pagesës (€)", "money", true],
    ["date", "Data e pagesës", "date", true],
    [
      "method",
      "Mënyra e pagesës",
      ["Para të gatshme", "Transfer bankar", "Tjetër"],
      true,
    ],
    ["notes", "Referenca / shënime", "textarea"],
  ],
};
const labels = {
  equipment: "Pajisje asistive",
  members: "Anëtar",
  agreements: "Marrëveshje",
  activities: "Aktivitet",
  loans: "Dorëzim pajisjeje",
  returns: "Kthim pajisjeje",
  repairs: "Riparim pajisjeje",
  renewals: "Rinovim anëtarësie",
  payments: "Pagesë anëtarësie",
};
const dateKey = {
  equipment: "receivedDate",
  members: "registeredDate",
  agreements: "signedDate",
  activities: "date",
  loans: "loanDate",
  returns: "date",
  repairs: "date",
  payments: "date",
};
const currentKind = () =>
  route === "equipment"
    ? tab || "equipment"
    : route === "members" && tab === "payments"
      ? "payments"
      : route;
const statusOf = (kind, r) =>
  r.archived
    ? "Arkivuar"
    : kind === "members"
      ? membership(r, data.payments).status
      : kind === "agreements"
        ? agreementStatus(r)
        : kind === "activities"
          ? r.status
          : kind === "loans"
            ? r.returnedQuantity === r.quantity
              ? "Të kthyera"
              : "Në shfrytëzim"
            : kind === "payments"
              ? r.voided
                ? "Anuluar"
                : "E pranuar"
              : r.available > 0
                ? "Në dispozicion"
                : r.inUse > 0
                  ? "Në shfrytëzim"
                  : "Për riparim";
function filtered(kind) {
  let rows = data[kind] || [];
  rows = rows.filter((r) => (archived ? !!r.archived : !r.archived));
  if (search) {
    const q = search.toLocaleLowerCase("sq");
    rows = rows.filter(
      (r) =>
        Object.entries(r)
          .filter(([k]) => !["createdAt", "updatedAt"].includes(k))
          .some(
            ([, v]) =>
              typeof v === "string" && v.toLocaleLowerCase("sq").includes(q),
          ) ||
        (kind === "payments" &&
          data.members
            .find((m) => m.id === r.memberId)
            ?.fullName.toLocaleLowerCase("sq")
            .includes(q)),
    );
  }
  if (status) rows = rows.filter((r) => statusOf(kind, r) === status);
  const start = $("#list-from")?.value || "",
    end = $("#list-to")?.value || "";
  if (start || end)
    rows = rows.filter((r) => inPeriod(r[dateKey[kind]], start, end));
  return [...rows].sort(
    (a, b) =>
      (b[dateKey[kind]] || "").localeCompare(a[dateKey[kind]] || "") ||
      (a.fullName || a.name || a.institution || "").localeCompare(
        b.fullName || b.name || b.institution || "",
        "sq",
      ),
  );
}
const columns = {
  equipment: [
    "PAJISJA",
    "PRANUAR",
    "SASIA",
    "NË DEPO",
    "NË SHFRYTËZIM",
    "PËR RIPARIM",
  ],
  members: ["ANËTARI", "KOMUNA", "PERIUDHA", "PAGESAT", "STATUSI"],
  agreements: [
    "INSTITUCIONI / DONATORI",
    "LLOJI",
    "PËRFUNDON",
    "VLERA",
    "STATUSI",
  ],
  activities: [
    "AKTIVITETI",
    "DATA / VENDI",
    "PJESËMARRËS",
    "PËRGJEGJËSI",
    "STATUSI",
  ],
  loans: ["PËRFITUESI", "PAJISJA", "DORËZUAR", "SASIA", "KTHYER", "STATUSI"],
  returns: ["PAJISJA", "DATA E KTHIMIT", "SASIA", "GJENDJA"],
  payments: ["ANËTARI", "DATA", "SHUMA", "MËNYRA", "STATUSI"],
};
function cells(kind, r) {
  switch (kind) {
    case "equipment":
      return [
        titleCell(r.name, r.type),
        date(r.receivedDate),
        r.quantity,
        r.available,
        r.inUse,
        r.maintenance,
      ];
    case "members": {
      const m = membership(r, data.payments);
      const terms = [...(r.previousTerms || []), r].sort((a, b) =>
        b.start.localeCompare(a.start),
      );
      const term = terms.find((t) => t.start <= today()) || terms.at(-1);
      return [
        titleCell(r.fullName, r.phone),
        h(r.municipality),
        `${date(term.start)}<span class="cell-sub">deri ${date(term.end)}</span>`,
        `${money(m.paid)}<span class="cell-sub">Tarifa: ${money(term.fee)}</span>`,
        badge(statusOf(kind, r)),
      ];
    }
    case "agreements":
      return [
        titleCell(r.institution, r.reference),
        h(r.type),
        date(r.end),
        money(r.value),
        badge(statusOf(kind, r)),
      ];
    case "activities":
      return [
        titleCell(r.name, r.type),
        titleCell(date(r.date), r.location),
        r.participants,
        h(r.responsible),
        badge(statusOf(kind, r)),
      ];
    case "loans":
      return [
        titleCell(r.fullName, r.phone),
        h(r.equipmentName),
        date(r.loanDate),
        r.quantity,
        r.returnedQuantity,
        badge(statusOf(kind, r)),
      ];
    case "returns":
      return [
        h(
          data.equipment.find((e) => e.id === r.equipmentId)?.name || "Pajisje",
        ),
        date(r.date),
        r.quantity,
        badge(r.condition),
      ];
    case "payments":
      return [
        h(data.members.find((m) => m.id === r.memberId)?.fullName || "Anëtar"),
        date(r.date),
        money(r.amount),
        h(r.method),
        badge(statusOf(kind, r)),
      ];
    default:
      return [];
  }
}
function tableContent(kind) {
  const rows = filtered(kind),
    size = 15,
    pages = Math.max(1, Math.ceil(rows.length / size));
  page = Math.min(page, pages);
  return rows.length
    ? `<div class="table-wrap"><table><thead><tr>${columns[kind].map((c) => `<th>${c}</th>`).join("")}<th><span class="muted">VEPRIME</span></th></tr></thead><tbody>${rows
        .slice((page - 1) * size, page * size)
        .map(
          (r) =>
            `<tr>${cells(kind, r)
              .map((c) => `<td>${c}</td>`)
              .join(
                "",
              )}<td>${act("Shiko", "detail", `data-kind="${kind}" data-id="${r.id}"`, "small")}</td></tr>`,
        )
        .join(
          "",
        )}</tbody></table></div><div class="table-foot"><span>${rows.length} regjistrime · Faqja ${page} nga ${pages}</span><div>${act("←", "prev", "", "small")} ${act("→", "next", `data-pages="${pages}"`, "small")}</div></div>`
    : empty(
        search ||
          status ||
          archived ||
          $("#list-from")?.value ||
          $("#list-to")?.value
          ? "Nuk u gjet asnjë regjistrim"
          : "Ende asnjë regjistrim",
        search || status || archived
          ? "Provoni kritere të tjera të kërkimit."
          : "Shtoni të dhënat tuaja për të filluar.",
        ["equipment", "members", "agreements", "activities"].includes(kind) &&
          !archived &&
          !search &&
          !status
          ? kind
          : null,
      );
}
function listPage() {
  const kind = currentKind(),
    info = {
      equipment: [
        "Pajisjet asistive",
        "Pranimi, depoja, shpërndarja dhe kthimi i pajisjeve.",
      ],
      members: [
        "Anëtarësia",
        "Regjistri i anëtarëve, periudhat dhe pagesat e anëtarësimit.",
      ],
      agreements: [
        "Marrëveshjet",
        "Bashkëpunimet, financimet dhe dokumentet e nënshkruara.",
      ],
      activities: [
        "Aktivitetet dhe fushatat",
        "Evidentoni realizimin, pjesëmarrjen dhe rezultatet.",
      ],
    }[route];
  const tabs =
    route === "equipment"
      ? [
          ["equipment", "Depoja"],
          ["loans", "Në shfrytëzim / Dorëzimet"],
          ["returns", "Kthimet"],
        ]
      : route === "members"
        ? [
            ["members", "Anëtarët"],
            ["payments", "Pagesat"],
          ]
        : [];
  const newButton =
    route === "equipment" && tab === "loans"
      ? btnNew("loans", "Dorëzo pajisje")
      : btnNew(
          route,
          route === "equipment"
            ? "Prano pajisje"
            : route === "members"
              ? "Shto anëtar"
              : route === "agreements"
                ? "Shto marrëveshje"
                : "Shto aktivitet",
        );
  const opts =
    {
      members: ["Aktive", "E skaduar", "E papaguar", "E ardhshme"],
      agreements: [
        "Aktive",
        "Në përfundim",
        "E skaduar",
        "E vazhduar",
        "E ardhshme",
      ],
      activities: ["Realizuar", "Planifikuar", "Anuluar"],
      equipment: ["Në dispozicion", "Në shfrytëzim", "Për riparim"],
      loans: ["Në shfrytëzim", "Të kthyera"],
      payments: ["E pranuar", "Anuluar"],
    }[kind] || [];
  return (
    head(
      info[0],
      info[1],
      act(icon("download") + "Eksporto CSV", "export") + newButton,
    ) +
    (tabs.length
      ? `<div class="tabs" role="navigation" aria-label="Nënseksionet">${tabs.map(([id, label]) => `<a class="tab ${id === kind ? "active" : ""}" href="#${route}/${id}">${label}</a>`).join("")}</div>`
      : "") +
    `<section class="panel"><div class="toolbar"><div class="search">${icon("search")}<input id="search" type="search" autocomplete="off" placeholder="Kërko në regjistër…" aria-label="Kërko në regjistër" value="${h(search)}"></div><div class="filters">${opts.length ? `<select id="status-filter" aria-label="Filtro sipas statusit"><option value="">Të gjitha statuset</option>${opts.map((o) => `<option ${o === status ? "selected" : ""}>${o}</option>`).join("")}</select>` : ""}${!["returns", "payments", "loans"].includes(kind) ? `<label><input type="checkbox" id="archived" ${archived ? "checked" : ""}>Arkivi</label>` : ""}</div><div class="filters"><label>Nga<input type="date" id="list-from" aria-label="Nga data"></label><label>Deri<input type="date" id="list-to" aria-label="Deri në datën"></label></div></div><div id="table-content">${tableContent(kind)}</div></section><p class="subtitle" style="font-size:11px;margin-top:14px">${kind === "equipment" ? "Sasia e pranuar ruhet si historik. Për pranime të reja krijoni regjistrim të ri; kthimet regjistrohen te dorëzimi përkatës." : kind === "members" ? "Statusi llogaritet nga periudha e anëtarësisë dhe pagesat e evidentuara brenda saj." : kind === "payments" ? "Për të shtuar një pagesë, hapni anëtarin përkatës. Pagesat e gabuara mund të anulohen duke ruajtur historikun." : kind === "agreements" ? "Statusi përditësohet sipas datave. Marrëveshjet që përfundojnë brenda 30 ditëve shënohen “Në përfundim”." : kind === "returns" ? "Kthimet mbeten në historik. Pajisjet që kanë nevojë për riparim evidentohen veçmas nga stoku i disponueshëm." : "Filtri i datave përdor datën e " + (kind === "activities" ? "realizimit." : "regjistrimit.")}</p>`
  );
}
function reportPage() {
  const rows = report(data, from, to);
  return (
    head(
      "Raportet",
      "Zgjidhni periudhën për monitorim dhe vlerësim.",
      act(icon("download") + "Eksporto raportin", "export-report") +
        act("Printo / Ruaj PDF", "print"),
    ) +
    `<div class="panel panel-body period-panel"><div class="period-fields"><label class="field">Nga data<input type="date" id="report-from" value="${from}" required></label><label class="field">Deri në datën<input type="date" id="report-to" value="${to}" required></label>${act("Zbato periudhën", "apply-period", "", "primary")}</div><div class="filters">${act("Ky muaj", "period", `data-period="month"`, "small")}${act("Ky tremujor", "period", `data-period="quarter"`, "small")}${act("Ky vit", "period", `data-period="year"`, "small")}</div></div><p class="subtitle" style="margin-bottom:20px">Periudha: <strong>${date(from)} – ${date(to)}</strong> · Gjendja e stokut llogaritet deri në fund të periudhës.</p><div class="report-grid">${rows.map(([label, value]) => `<article class="report-card"><small>${h(label)}</small><strong>${label.includes("(€)") ? money(value) : h(value)}</strong></article>`).join("")}</div><div class="grid-two" style="margin-top:24px">${panel("Anëtarësia sipas gjinisë", `<div class="panel-body">${["Femër", "Mashkull", "Tjetër", "E padeklaruar"].map((g) => `<div class="stock-row"><span>${g}</span><div></div><strong>${data.members.filter((m) => m.gender === g && inPeriod(m.registeredDate, from, to)).length}</strong></div>`).join("")}</div>`, "", "Anëtarë të regjistruar gjatë periudhës")}${panel("Aktivitetet sipas llojit", `<div class="panel-body">${["Sensibilizues", "Informues", "Edukativ", "Promovues", "Tjetër"].map((t) => `<div class="stock-row"><span>${t}</span><div></div><strong>${data.activities.filter((a) => a.type === t && a.status === "Realizuar" && inPeriod(a.date, from, to)).length}</strong></div>`).join("")}</div>`, "", "Aktivitete të realizuara gjatë periudhës")}</div><div class="notice">“Pjesëmarrje” është shuma e pjesëmarrësve të evidentuar në aktivitete; një person mund të marrë pjesë në më shumë se një aktivitet. Arkivimi ruan regjistrimet në raportet historike. Anëtarësitë aktive përjashtojnë anëtarët e arkivuar.</div>`
  );
}
function settingsPage() {
  return (
    head(
      "Administrimi",
      "Menaxhoni qasjen, kopjet rezervë dhe historikun e ndryshimeve.",
    ) +
    `<div class="grid-two">${panel("Përdoruesit e autorizuar", `<div class="panel-body"><p class="subtitle">Administratori kryesor: <strong>${OWNER}</strong></p><div class="notice" style="margin-top:15px">Secili përdorues hyn me llogarinë e vet Google. Redaktori ndryshon regjistrimet; lexuesi i shikon dhe i eksporton.</div><form id="access-form" class="form-grid"><label class="field wide">Email i përdoruesit<input name="email" type="email" required maxlength="254"></label><label class="field">Roli<select name="role"><option value="editor">Redaktor</option><option value="viewer">Vetëm lexim</option><option value="admin">Administrator</option></select></label><div style="align-self:end">${act("Autorizo përdoruesin", "grant", "", "primary")}</div></form><div id="access-list" style="margin-top:20px">Duke ngarkuar…</div></div>`)}${panel("Kopje rezervë", `<div class="panel-body"><p class="subtitle">Shkarkoni të gjitha regjistrimet dhe PDF-të në një skedar JSON. Ruajeni në një vend të sigurt; përmban të dhëna personale.</p><div class="action-row">${act(icon("download") + "Shkarko kopjen rezervë", "backup", "", "primary")}</div><p class="subtitle" style="margin-top:18px;font-size:11px">PDF-të ruhen si dokumente private, deri në 5 MB për skedar. Kopja përfshin listën e përdoruesve dhe 100 veprimet më të fundit. Rikthimi nga kopja kërkon administrator teknik.</p></div>`)}</div>${panel("Historiku i ndryshimeve", '<div id="audit-list" class="audit-list">Duke ngarkuar…</div>', "", "100 veprimet më të fundit · Pa kopje të të dhënave personale")}`
  );
}
function render() {
  if (!user || !role) return;
  const parts = location.hash.replace("#", "").split("/"),
    next = parts[0] || "dashboard";
  if (next !== route || (parts[1] || "") !== tab) {
    search = "";
    status = "";
    archived = false;
    page = 1;
  }
  route = nav.some((n) => n[0] === next) ? next : "dashboard";
  tab = parts[1] || "";
  if (
    route === "equipment" &&
    !["", "equipment", "loans", "returns"].includes(tab)
  )
    tab = "";
  if (route === "members" && !["", "members", "payments"].includes(tab))
    tab = "";
  if (route === "settings" && role !== "admin") route = "dashboard";
  const selected = document.activeElement?.id,
    sel = document.activeElement?.selectionStart,
    oldStart = $("#list-from")?.value,
    oldEnd = $("#list-to")?.value;
  $("#crumb").textContent = nav.find((n) => n[0] === route)[1];
  document.querySelectorAll("[data-nav]").forEach((e) => {
    e.classList.toggle("active", e.dataset.nav === route);
    if (e.dataset.nav === route) e.setAttribute("aria-current", "page");
    else e.removeAttribute("aria-current");
  });
  $("#main").innerHTML =
    route === "dashboard"
      ? dashboard()
      : route === "reports"
        ? reportPage()
        : route === "settings"
          ? settingsPage()
          : listPage();
  if (oldStart && $("#list-from")) $("#list-from").value = oldStart;
  if (oldEnd && $("#list-to")) $("#list-to").value = oldEnd;
  if ((oldStart || oldEnd) && $("#table-content"))
    $("#table-content").innerHTML = tableContent(currentKind());
  if (selected && document.getElementById(selected)) {
    document.getElementById(selected).focus({ preventScroll: true });
    if (sel != null && selected === "search")
      $("#search").setSelectionRange(sel, sel);
  }
  $("#loadline").hidden = ready;
  $("#data-error").innerHTML = dataError
    ? `<div class="notice error page-error">${h(dataError)} ${act("Provo sërish", "reload", "", "small")}</div>`
    : "";
  $("#main").insertAdjacentHTML(
    "beforeend",
    `<footer><span>© Handikos Ferizaj · Monitorimi dhe vlerësimi</span><a href="./udhezuesi.html" target="_blank" rel="noopener">Udhëzuesi i përdorimit</a><span>Një komunitet. Mundësi të barabarta.</span></footer>`,
  );
  if (route === "settings") loadAdmin();
}
async function loadAdmin() {
  try {
    const [access, audit] = await Promise.all([
      store.getAccess(),
      store.getAudit(),
    ]);
    if (!$("#access-list")) return;
    $("#access-list").innerHTML = access.length
      ? access
          .map(
            (a) =>
              `<div class="alert-row" style="padding-left:0"><div><strong>${h(a.id)}</strong><small>${roleName(a.role)} · ${a.active ? "Aktiv" : "Pa qasje"}</small></div>${act(a.active ? "Hiq qasjen" : "Riaktivizo", "toggle-access", `data-email="${h(a.id)}" data-role="${a.role}" data-active="${!a.active}"`, "small")}</div>`,
          )
          .join("")
      : '<p class="subtitle">Ende asnjë përdorues shtesë.</p>';
    $("#audit-list").innerHTML = audit.length
      ? `<table><thead><tr><th>VEPRIMI</th><th>REGJISTRI</th><th>PËRDORUESI</th><th>KOHA</th></tr></thead><tbody>${audit.map((a) => `<tr><td>${h(a.action)}</td><td>${h(labels[a.kind] || a.kind)}</td><td>${h(a.actor)}</td><td>${h(a.at?.toDate?.().toLocaleString("sq-AL", { timeZone: "Europe/Tirane" }) || "")}</td></tr>`).join("")}</tbody></table>`
      : empty("Asnjë ndryshim ende", "Veprimet e stafit do të shfaqen këtu.");
  } catch (e) {
    toast(friendly(e), true);
  }
}
let currentDocument = null;
function showDialog(title, body, actions = "") {
  currentDocument = null;
  modal.classList.remove("document-dialog");
  modal.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${h(title)}</h2><button type="button" class="icon-button" data-action="close" aria-label="Mbyll dritaren">${icon("close")}</button></div><div class="dialog-body">${body}</div>${actions ? `<div class="dialog-actions">${actions}</div>` : ""}`;
  if (!modal.open) modal.showModal();
}
async function openDocument(kind, id) {
  const record = data[kind]?.find(x => x.id === id);
  if (!record || !["loans", "payments"].includes(kind))
    throw Error("Dokumenti nuk u gjet. Hapeni sërish regjistrimin.");
  const documentUser = user, documentRole = role;
  const number = await store.getDocumentNumber(kind, id);
  if (user !== documentUser || role !== documentRole) return;
  showDialog(
    kind === "loans" ? "Dokumenti i dorëzimit dhe kthimit" : "Vauçeri i pagesës",
    `<p class="document-help no-print">Kontrolloni të dhënat, pastaj printoni ose zgjidhni “Ruaj si PDF” në dritaren e printimit. Nënshkrimet plotësohen në letër.${kind === "loans" ? " Dorëzojani njërën kopje përfituesit dhe ruajeni tjetrën për Handikos Ferizaj. Të dyja përfshijnë kthimin e pajisjes." : " Dorëzojani njërën kopje anëtarit dhe ruajeni tjetrën për Handikos Ferizaj."}</p><div class="document-preview"></div>`,
    act("Kthehu te regjistrimi", "detail", `data-kind="${kind}" data-id="${h(id)}"`) + act("Printo / Ruaj PDF", "print-document", "", "primary"),
  );
  currentDocument = { kind, id, number };
  modal.classList.add("document-dialog");
  refreshDocument();
}
function refreshDocument() {
  if (!currentDocument || !modal.open) return;
  const { kind, id } = currentDocument;
  const record = data[kind]?.find(x => x.id === id);
  if (!record || !user || !role) { modal.close(); return; }
  modal.querySelector(".document-preview").innerHTML = kind === "loans"
    ? handoverDocument({ ...record, documentNumber: currentDocument.number }, data.returns)
    : paymentVoucher({ ...record, documentNumber: currentDocument.number }, data.members.find(x => x.id === record.memberId));
}
modal.addEventListener("close", () => {
  currentDocument = null;
  modal.classList.remove("document-dialog");
});
window.addEventListener("beforeprint", refreshDocument);
function field(def, value, readonly = false) {
  const [key, label, type, required] = def,
    req = required ? "required" : "",
    val = value ?? "",
    wide = ["textarea", "checkbox"].includes(type) ? "wide" : "";
  let options = Array.isArray(type) ? type : null;
  if (type === "equipment")
    options = data.equipment
      .filter((e) => (!e.archived && e.available > 0) || e.id === val)
      .map((e) => [e.id, `${e.name} · ${e.available} në dispozicion`]);
  if (type === "checkbox")
    return `<label class="check-label wide"><input type="checkbox" name="${key}" ${val ? "checked" : ""}>${h(label)}</label>`;
  let input = options
    ? `<select id="f-${key}" name="${key}" ${req} ${readonly ? "disabled" : ""}><option value="">Zgjidhni…</option>${options
        .map((o) => {
          const [v, t] = Array.isArray(o) ? o : [o, o];
          return `<option value="${h(v)}" ${String(v) === String(val) ? "selected" : ""}>${h(t)}</option>`;
        })
        .join(
          "",
        )}</select>${readonly ? `<input type="hidden" name="${key}" value="${h(val)}">` : ""}`
    : type === "textarea"
      ? `<textarea id="f-${key}" name="${key}" maxlength="5000" ${req}>${h(val)}</textarea>`
      : `<input id="f-${key}" name="${key}" type="${type === "money" ? "number" : type === "personal" ? "text" : type}" ${["number", "money"].includes(type) ? `min="${key === "quantity" ? 1 : 0}" max="1000000" step="${type === "money" ? "0.01" : "1"}"` : ""} ${type === "personal" ? 'inputmode="numeric" pattern="[0-9]{10}" minlength="10" maxlength="10"' : type === "text" ? 'maxlength="300"' : ""} ${readonly ? "readonly" : ""} ${req} value="${h(val)}">`;
  return `<label class="field ${wide}" for="f-${key}">${h(label)}${required ? " *" : ""}${input}</label>`;
}
function form(kind, record = null, related = null) {
  if (!canEdit()) return;
  const defaults = {
    receivedDate: today(),
    registeredDate: today(),
    signedDate: today(),
    loanDate: today(),
    date: today(),
    start: today(),
    municipality: "Ferizaj",
    quantity: 1,
    participants: 0,
    fee: 0,
    value: 0,
    status: "Realizuar",
    condition: "E mirë",
    ...record,
  };
  if (
    kind === "loans" &&
    !record &&
    !data.equipment.some((e) => !e.archived && e.available > 0)
  ) {
    toast(
      "Nuk ka pajisje në dispozicion. Regjistroni fillimisht pranimin e pajisjes.",
      true,
    );
    return;
  }
  showDialog(
    (record ? "Ndrysho: " : "Shto: ") + labels[kind],
    `<p class="subtitle" style="margin-bottom:20px">Fushat me * janë të detyrueshme.${kind === "members" ? " Pagesa evidentohet veçmas pasi të ruani anëtarin." : ""}</p><form id="record-form" class="form-grid">${schemas[kind].map((def) => field(def, defaults[def[0]], !!record && ((kind === "equipment" && record.hasMovement && ["receivedDate", "quantity", "condition"].includes(def[0])) || (kind === "loans" && ["equipmentId", "quantity", "loanDate"].includes(def[0]))))).join("")}<p id="form-error" class="form-error" role="alert"></p></form>`,
    act("Anulo", "close") +
      `<button class="btn primary" type="submit" form="record-form">Ruaj regjistrimin</button>`,
  );
  $("#record-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = modal.querySelector('[type="submit"]');
    submit.disabled = true;
    $("#form-error").textContent = "";
    try {
      const f = new FormData(event.target),
        values = {};
      for (const [key, , type] of schemas[kind])
        values[key] =
          type === "checkbox"
            ? f.has(key)
            : ["number", "money"].includes(type)
              ? Number(f.get(key))
              : String(f.get(key) || "").trim();
      if (
        ["members", "loans"].includes(kind) &&
        !record?.anonymized &&
        data[kind].some(
          (r) =>
            r.id !== record?.id &&
            !r.archived &&
            r.personalNumber &&
            r.personalNumber === values.personalNumber,
        ) &&
        kind === "members"
      )
        throw Error(
          "Ky numër personal ekziston në regjistër. Kërkoni anëtarin ekzistues.",
        );
      if (
        kind === "activities" &&
        values.status === "Realizuar" &&
        values.date > today()
      )
        throw Error(
          "Aktiviteti i realizuar nuk mund të ketë datë të ardhshme.",
        );
      if (kind === "loans" && !record) await store.issue(values);
      else if (kind === "returns") await store.receiveReturn(related, values);
      else if (kind === "repairs") await store.repairEquipment(related, values);
      else if (kind === "renewals")
        await store.renewMembership(related, values);
      else if (kind === "payments") await store.addPayment(related, values);
      else await store.saveRecord(kind, values, record);
      modal.close();
      toast("Regjistrimi u ruajt me sukses.");
    } catch (e) {
      $("#form-error").textContent = friendly(e);
    } finally {
      submit.disabled = false;
    }
  });
}
function detail(kind, id) {
  const r = data[kind]?.find((x) => x.id === id);
  if (!r) return;
  const defs = schemas[kind] || [];
  let body = `<dl class="detail-grid">${defs
    .filter((d) => d[2] !== "checkbox")
    .map(([key, label, type]) => {
      let val = r[key];
      if (key === "equipmentId")
        val = r.equipmentName || data.equipment.find((e) => e.id === val)?.name;
      if (["money"].includes(type)) val = money(val);
      else if (type === "date") val = date(val);
      return `<div class="${type === "textarea" ? "wide" : ""}"><dt>${h(label)}</dt><dd>${h(val || "—")}</dd></div>`;
    })
    .join("")}</dl>`;
  let actions = act("Mbyll", "close");
  const attrs = `data-kind="${kind}" data-id="${id}"`;
  if (
    canEdit() &&
    !["returns", "repairs", "payments"].includes(kind) &&
    !r.archived
  )
    actions += act(icon("edit") + "Ndrysho", "edit", attrs, "primary");
  if (
    canEdit() &&
    ["equipment", "members", "agreements", "activities"].includes(kind)
  )
    actions += act(
      r.archived ? "Rikthe" : "Arkivo",
      "archive",
      attrs + ` data-archived="${!r.archived}"`,
    );
  if (kind === "equipment")
    body += `<div class="stats" style="grid-template-columns:repeat(3,1fr);margin-top:25px">${stat("Në dispozicion", r.available, "", "box")}${stat("Në shfrytëzim", r.inUse, "", "users")}${stat("Për riparim", r.maintenance, "", "settings")}</div>`;
  if (kind === "equipment" && r.maintenance > 0 && canEdit())
    body += `<div class="action-row">${act("Regjistro riparimin", "repair", attrs, "primary")}</div>`;
  if (kind === "members") {
    const m = membership(r, data.payments),
      payments = data.payments
        .filter((p) => p.memberId === id)
        .sort((a, b) => b.date.localeCompare(a.date));
    body += `<h3 class="section-title">Pagesat dhe statusi</h3><p>${badge(m.status)} <span class="subtitle">Të paguara në periudhën aktuale: ${money(m.paid)} · Mbeten: ${money(m.due)}</span></p>${canEdit() && !r.archived ? act(icon("plus") + "Shto pagesë", "payment", attrs) + " " + act("Rinovo anëtarësinë", "renew", attrs) : ""}<div class="table-wrap"><table><thead><tr><th>DATA</th><th>SHUMA</th><th>MËNYRA</th><th>STATUSI</th><th></th></tr></thead><tbody>${payments.map((p) => `<tr><td>${date(p.date)}</td><td>${money(p.amount)}</td><td>${h(p.method)}</td><td>${badge(p.voided ? "Anuluar" : "E pranuar")}</td><td>${act("Vauçer", "document", `data-kind="payments" data-id="${h(p.id)}"`, "small") + (!p.voided && canEdit() ? " " + act("Anulo", "void-payment", `data-id="${p.id}"`, "small") : "")}</td></tr>`).join("")}</tbody></table></div>`;
  }
  if (kind === "equipment" && data.repairs.some((x) => x.equipmentId === id))
    body += `<h3 class="section-title">Riparimet e përfunduara</h3>${data.repairs
      .filter((x) => x.equipmentId === id)
      .map(
        (x) =>
          `<div class="alert-row"><div><strong>${date(x.date)} · ${x.quantity} pajisje</strong><small>${h(x.notes)}</small></div></div>`,
      )
      .join("")}`;
  if (kind === "members" && r.previousTerms?.length)
    body += `<h3 class="section-title">Periudhat e mëparshme</h3>${r.previousTerms.map((t) => `<div class="alert-row"><div><strong>${date(t.start)} – ${date(t.end)}</strong><small>Tarifa: ${money(t.fee)}</small></div></div>`).join("")}`;
  if (kind === "loans") {
    body += `<h3 class="section-title">Kthimet</h3><p class="subtitle">Dorëzuar: ${r.quantity} · Kthyer: ${r.returnedQuantity} · Në shfrytëzim: ${r.quantity - r.returnedQuantity}</p><div class="action-row">${canEdit() && r.returnedQuantity < r.quantity ? act("Regjistro kthimin", "return", attrs, "primary") : ""}</div>${data.returns
      .filter((x) => x.loanId === id)
      .map(
        (x) =>
          `<div class="alert-row"><div><strong>${date(x.date)} · ${x.quantity} pajisje</strong><small>${h(x.notes)}</small></div>${badge(x.condition)}</div>`,
      )
      .join("")}`;
  }
  if (["loans", "payments"].includes(kind))
    body += `<div class="action-row">${act(icon("file") + (kind === "loans" ? "Dokumenti i dorëzimit dhe kthimit" : "Vauçeri i pagesës"), "document", attrs)}</div><p class="subtitle">${kind === "loans" ? "Një dokument i vetëm për pranimin e pajisjes nga përfituesi dhe kthimin e saj në Handikos Ferizaj." : "Hapni dhe printoni vauçerin e kësaj pagese. Kopjet mbeten të qasshme nga ky regjistrim."}</p>`;
  if (kind === "returns")
    body += `<div class="action-row">${act("Dokumenti i dorëzimit dhe kthimit", "document", `data-kind="loans" data-id="${h(r.loanId)}"`)}</div>`;
  if (kind === "payments" && r.voided)
    body += `<div class="notice">Pagesë e anuluar: ${h(r.voidReason)}</div>`;
  if (kind === "payments" && !r.voided && canEdit())
    actions += act("Anulo pagesën", "void-payment", attrs);
  if (kind === "agreements") {
    body += `<h3 class="section-title">Dokumentet e nënshkruara</h3><div id="pdf-list">Duke ngarkuar…</div>${canEdit() && !r.archived ? `<div class="action-row"><label class="btn">${icon("plus")}Bashkëngjit PDF<input id="pdf-upload" type="file" accept="application/pdf,.pdf" hidden data-agreement="${id}"></label><span class="subtitle" style="font-size:11px">Deri në 5 MB për skedar</span></div>` : ""}<p id="pdf-error" class="form-error" role="alert"></p>`;
  }
  if (role === "admin" && ["members", "loans"].includes(kind) && !r.anonymized)
    body += `<h3 class="section-title">Privatësia</h3><p class="subtitle" style="font-size:11px">Anonimizimi heq të dhënat personale nga ky regjistrim dhe ruan statistikat. Nëse personi është edhe përfitues pajisjesh, anonimizoni edhe dorëzimet përkatëse.</p><div class="action-row">${act("Anonimizo të dhënat personale", "anonymize", attrs, "danger")}</div>`;
  showDialog(labels[kind], body, actions);
  if (kind === "agreements") loadPDFs(id);
}
async function loadPDFs(id) {
  try {
    const files = await store.listPDFs(id);
    if (!$("#pdf-list")) return;
    $("#pdf-list").innerHTML = files.length
      ? files
          .map(
            (f) =>
              `<div class="alert-row" style="padding:12px 0"><div><strong>${h(f.name)}</strong><small>${Math.ceil(f.size / 1024)} KB</small></div>${act("Shkarko", "pdf-download", `data-agreement="${id}" data-file="${f.id}"`, "small")}${canEdit() ? act("Hiq", "pdf-delete", `data-agreement="${id}" data-file="${f.id}"`, "small") : ""}</div>`,
          )
          .join("")
      : '<p class="subtitle">Asnjë PDF i bashkëngjitur.</p>';
  } catch (e) {
    if ($("#pdf-list")) $("#pdf-list").textContent = friendly(e);
  }
}
async function confirmAction(title, message, run, danger = false) {
  showDialog(
    title,
    `<p class="subtitle">${h(message)}</p><p id="confirm-error" class="form-error" role="alert"></p>`,
    act("Anulo", "close") +
      `<button class="btn ${danger ? "danger" : "primary"}" id="confirm-action">Konfirmo</button>`,
  );
  $("#confirm-action").onclick = async () => {
    const b = $("#confirm-action");
    b.disabled = true;
    try {
      await run();
      modal.close();
      toast("Veprimi u krye me sukses.");
    } catch (e) {
      $("#confirm-error").textContent = friendly(e);
    } finally {
      b.disabled = false;
    }
  };
}
function exportList() {
  const kind = currentKind(),
    rows = filtered(kind);
  const fields = schemas[kind].filter((d) => d[2] !== "checkbox");
  if (kind === "equipment")
    fields.push(
      ["available", "Në depo"],
      ["inUse", "Në shfrytëzim"],
      ["maintenance", "Për riparim"],
    );
  if (kind === "loans") fields.push(["returnedQuantity", "Sasia e kthyer"]);
  const exported = [
    ["Handikos Ferizaj", labels[kind], `Eksportuar më ${today()}`],
    ["Filtri i statusit", status || "Të gjitha"],
    [
      "Nga",
      $("#list-from")?.value || "Fillimi",
      "Deri",
      $("#list-to")?.value || "Sot",
    ],
    [...fields.map((d) => d[1]), "Statusi"],
  ];
  for (const r of rows)
    exported.push([
      ...fields.map(([key, , type]) =>
        key === "equipmentId"
          ? r.equipmentName
          : type === "date"
            ? date(r[key])
            : (r[key] ?? ""),
      ),
      statusOf(kind, r),
    ]);
  download(
    new Blob([csv(exported)], { type: "text/csv;charset=utf-8" }),
    `handikos-${kind}-${today()}.csv`,
  );
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-action]");
  if (!b || b.disabled) return;
  const a = b.dataset.action,
    kind = b.dataset.kind,
    id = b.dataset.id,
    r = data[kind]?.find((x) => x.id === id);
  try {
    switch (a) {
      case "login":
        b.disabled = true;
        try {
          await store.login();
        } catch (err) {
          $("#login-error").textContent = friendly(err);
        } finally {
          b.disabled = false;
        }
        break;
      case "logout":
        await store.logout();
        modal.close();
        break;
      case "menu":
        $(".sidebar").classList.toggle("open");
        break;
      case "reload":
        location.reload();
        break;
      case "new":
        form(kind);
        break;
      case "edit":
        form(kind, r);
        break;
      case "detail":
        detail(kind, id);
        break;
      case "document":
        await openDocument(kind, id);
        break;
      case "print-document": {
        refreshDocument();
        if (!currentDocument || !modal.open) break;
        await document.fonts.ready;
        await Promise.all([...modal.querySelectorAll("img")].map(img => img.decode().catch(() => {})));
        if (!currentDocument || !modal.open) break;
        const previousTitle = document.title;
        document.title = `Handikos-Ferizaj-${documentReference(currentDocument.kind, currentDocument.number)}`;
        try { window.print(); } finally { document.title = previousTitle; }
        break;
      }
      case "close":
        modal.close();
        break;
      case "archive":
        await confirmAction(
          b.dataset.archived === "true"
            ? "Arkivo regjistrimin"
            : "Rikthe regjistrimin",
          "Regjistrimi do të ruhet në historik dhe në raportet e periudhave.",
          () => store.setArchived(kind, r, b.dataset.archived === "true"),
        );
        break;
      case "anonymize":
        await confirmAction(
          "Anonimizimi i të dhënave",
          "Emri, numri personal, telefoni dhe të dhënat e tjera personale të këtij regjistrimi do të hiqen përgjithmonë. Ky veprim nuk mund të zhbëhet.",
          () => store.anonymize(kind, r),
          true,
        );
        break;
      case "payment":
        form("payments", null, r);
        break;
      case "renew":
        form("renewals", null, r);
        break;
      case "return":
        form("returns", null, r);
        break;
      case "repair":
        form("repairs", null, r);
        break;
      case "void-payment": {
        const p = data.payments.find((x) => x.id === id);
        showDialog(
          "Anulo pagesën",
          `<label class="field">Arsyeja<textarea id="void-reason" maxlength="5000" required></textarea></label><p id="void-error" class="form-error" role="alert"></p>`,
          act("Mbyll", "close") +
            act("Anulo pagesën", "confirm-void", `data-id="${id}"`, "danger"),
        );
        break;
      }
      case "confirm-void":
        await store.voidPayment(
          data.payments.find((x) => x.id === id),
          $("#void-reason").value,
        );
        modal.close();
        toast("Pagesa u anulua.");
        break;
      case "prev":
        page = Math.max(1, page - 1);
        $("#table-content").innerHTML = tableContent(currentKind());
        break;
      case "next":
        page = Math.min(Number(b.dataset.pages), page + 1);
        $("#table-content").innerHTML = tableContent(currentKind());
        break;
      case "export":
        exportList();
        break;
      case "print":
        window.print();
        break;
      case "apply-period": {
        const f = $("#report-from").value,
          t = $("#report-to").value;
        if (!f || !t || f > t || t > today())
          throw Error(
            "Zgjidhni një periudhë të vlefshme deri në datën e sotme.",
          );
        from = f;
        to = t;
        render();
        break;
      }
      case "period": {
        to = today();
        const y = to.slice(0, 4),
          m = Number(to.slice(5, 7));
        from =
          b.dataset.period === "year"
            ? `${y}-01-01`
            : b.dataset.period === "month"
              ? to.slice(0, 7) + "-01"
              : `${y}-${String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, "0")}-01`;
        render();
        break;
      }
      case "export-report":
        download(
          new Blob(
            [
              csv([
                ["Handikos Ferizaj", "Raporti i monitorimit dhe vlerësimit"],
                ["Nga", from, "Deri", to],
                ["Treguesi", "Vlera"],
                ...report(data, from, to),
              ]),
            ],
            { type: "text/csv;charset=utf-8" },
          ),
          `handikos-raporti-${from}-${to}.csv`,
        );
        break;
      case "grant": {
        const f = $("#access-form");
        if (!f.reportValidity()) break;
        await store.setAccess(
          f.elements.email.value,
          f.elements.role.value,
          true,
        );
        f.reset();
        await loadAdmin();
        toast("Përdoruesi u autorizua.");
        break;
      }
      case "toggle-access":
        await confirmAction(
          "Ndrysho qasjen",
          `${b.dataset.email}: ${b.dataset.active === "true" ? "riaktivizo" : "hiq"} qasjen në platformë.`,
          () =>
            store.setAccess(
              b.dataset.email,
              b.dataset.role,
              b.dataset.active === "true",
            ),
        );
        break;
      case "backup":
        b.disabled = true;
        download(
          new Blob([JSON.stringify(await store.backup(data), null, 2)], {
            type: "application/json",
          }),
          `handikos-kopje-rezerve-${today()}.json`,
        );
        toast("Kopja rezervë u shkarkua.");
        break;
      case "pdf-download":
      case "pdf-delete": {
        const files = await store.listPDFs(b.dataset.agreement),
          f = files.find((x) => x.id === b.dataset.file);
        if (!f) throw Error("Dokumenti nuk u gjet.");
        if (a === "pdf-download") {
          b.disabled = true;
          download(await store.readPDF(b.dataset.agreement, f), f.name);
        } else
          await confirmAction(
            "Hiq dokumentin PDF",
            "Dokumenti do të hiqet përgjithmonë nga marrëveshja.",
            () => store.deletePDF(b.dataset.agreement, f),
            true,
          );
        break;
      }
    }
  } catch (err) {
    toast(friendly(err), true);
  } finally {
    if (b.isConnected) b.disabled = false;
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "search") {
    search = e.target.value;
    page = 1;
    $("#table-content").innerHTML = tableContent(currentKind());
  }
});
document.addEventListener("change", async (e) => {
  const id = e.target.id;
  if (id === "status-filter") status = e.target.value;
  if (id === "archived") archived = e.target.checked;
  if (["status-filter", "archived", "list-from", "list-to"].includes(id)) {
    page = 1;
    $("#table-content").innerHTML = tableContent(currentKind());
  }
  if (id === "pdf-upload") {
    const input = e.target,
      file = input.files[0];
    if (!file) return;
    input.disabled = true;
    try {
      $("#pdf-error").textContent = "Duke ruajtur dokumentin…";
      await store.uploadPDF(input.dataset.agreement, file);
      await loadPDFs(input.dataset.agreement);
      $("#pdf-error").textContent = "";
      toast("PDF u ruajt me sukses.");
    } catch (err) {
      if ($("#pdf-error")) $("#pdf-error").textContent = friendly(err);
    } finally {
      input.disabled = false;
      input.value = "";
    }
  }
});
window.addEventListener("hashchange", () => {
  modal.close();
  $(".sidebar")?.classList.remove("open");
  render();
});
window.addEventListener("online", connectivity);
window.addEventListener("offline", connectivity);
modal.addEventListener("click", (e) => {
  if (e.target === modal) {
    const rect = modal.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    )
      modal.close();
  }
});
store.watchSession(
  (nextUser, nextRole) => {
    stopData();
    modal.close();
    user = nextUser;
    role = nextRole;
    data = store.emptyData();
    ready = false;
    dataError = "";
    if (!user || !role) {
      modal.close();
      renderLogin();
      return;
    }
    shell();
    stopData = store.watchData(
      (next, loaded) => {
        data = next;
        ready = loaded;
        dataError = "";
        refreshDocument();
        render();
      },
      (err) => {
        dataError = friendly(err);
        ready = true;
        render();
      },
    );
  },
  (err) => {
    dataError = friendly(err);
    renderLogin();
    $("#login-error").textContent = dataError;
  },
);
