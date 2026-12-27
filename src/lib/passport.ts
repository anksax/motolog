import {
  FuelLog,
  OwnershipEvent,
  ServiceLog,
  TransportLog,
  UserProfile,
  Vehicle,
  VehicleDocument,
} from "./types";
import { computeFuelStats, formatDateDdMm, formatInr } from "./metrics";
import { ACCESSORY_PROBLEMS } from "./seed-data";
import { evaluateDocumentExpiry, getServiceReceipts, isAuthorizedGarage } from "./files";

function esc(value: string | undefined | null): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Splits a free-text service note into individual GitHub-style changelog items
 * without breaking numbers like "1,000 km".
 */
function parseServiceItems(log: ServiceLog): string[] {
  const raw = (log.notes ?? "").trim();
  if (!raw) {
    return [`${log.category} completed at ${log.workshop}`];
  }
  const normalized = raw.replace(/\s*\.\s*$/, "");
  const parts = normalized
    .split(/\r?\n|;|\||\s+·\s+|,\s*(?![0-9]{3}\b)/)
    .map((s) => s.replace(/^[-*+•]\s*/, "").trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [raw];
}

function renderCoverageCard(
  kind: "Insurance" | "Warranty",
  docs: VehicleDocument[]
): string {
  if (docs.length === 0) {
    return `
      <div class="cov-card cov-empty">
        <div class="cov-head">
          <span class="cov-kind">${kind}</span>
          <span class="pill pill-muted">Not Logged</span>
        </div>
        <div class="cov-body">
          <p class="muted" style="margin:0;">
            No ${kind.toLowerCase()} document saved in MotoLog yet. Add a <strong>${kind}</strong> entry under <em>Docs</em> to include coverage details here.
          </p>
        </div>
      </div>`;
  }

  return docs
    .map((d) => {
      const exp = evaluateDocumentExpiry(d.expiryDate);
      const pillClass =
        exp.status === "expired"
          ? "pill-bad"
          : exp.status === "expiring"
          ? "pill-warn"
          : "pill-ok";
      const issueStr = d.issueDate ? formatDateDdMm(d.issueDate, true) : "—";
      const expiryStr = d.expiryDate ? formatDateDdMm(d.expiryDate, true) : "Permanent";
      return `
      <div class="cov-card">
        <div class="cov-head">
          <span class="cov-kind">${kind}</span>
          <span class="pill ${pillClass}">${esc(exp.label)}</span>
        </div>
        <div class="cov-body">
          <div class="cov-title">${esc(d.title)}</div>
          <div class="cov-grid">
            <div>
              <div class="cov-lbl">Provider / Issuer</div>
              <div class="cov-val">${esc(d.issuer || "—")}</div>
            </div>
            <div>
              <div class="cov-lbl">Policy / Ref No.</div>
              <div class="cov-val mono">${esc(d.documentNumber)}</div>
            </div>
            <div>
              <div class="cov-lbl">Start Date</div>
              <div class="cov-val mono">${issueStr}</div>
            </div>
            <div>
              <div class="cov-lbl">Valid Until</div>
              <div class="cov-val mono">${expiryStr}</div>
            </div>
          </div>
          ${
            d.notes
              ? `<div class="cov-note">${esc(d.notes)}</div>`
              : ""
          }
        </div>
      </div>`;
    })
    .join("");
}

/**
 * Opens a clean, print-ready GitHub-style Vehicle Ownership Passport
 * that buyers can save as PDF directly from the browser print dialog.
 */
export function openVehiclePassport(opts: {
  vehicle: Vehicle;
  fuelLogs: FuelLog[];
  serviceLogs: ServiceLog[];
  documents: VehicleDocument[];
  transportLogs?: TransportLog[];
  ownershipEvents?: OwnershipEvent[];
  ownerProfile?: UserProfile;
}) {
  const {
    vehicle,
    fuelLogs,
    serviceLogs,
    documents,
    transportLogs = [],
    ownershipEvents = [],
    ownerProfile,
  } = opts;
  const fuelStats = computeFuelStats(fuelLogs);

  const ownerTransfersCount = ownershipEvents.filter((e) => e.type === "Owner Change").length;
  const ownerNumber = ownerTransfersCount + 1;
  const ownerOrdinal =
    ownerNumber === 1
      ? "1st Owner"
      : ownerNumber === 2
      ? "2nd Owner"
      : ownerNumber === 3
      ? "3rd Owner"
      : `${ownerNumber}th Owner`;

  const numberedOwnership = [...ownershipEvents]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((ev, idx) => ({ ev, eventNo: idx + 1 }))
    .reverse();

  const ownershipHtml = numberedOwnership
    .map(({ ev, eventNo }) => {
      const tag = `OW-${String(eventNo).padStart(2, "0")}`;
      const badgeClass =
        ev.type === "Owner Change"
          ? "pill-warn"
          : ev.type === "Hypothecation Removal"
          ? "pill-ok"
          : "pill-muted";
      return `
      <div class="tl-item">
        <div class="tl-node">${eventNo}</div>
        <div class="gh-card">
          <div class="gh-head">
            <div class="gh-head-left">
              <span class="srv-num">${tag}</span>
              <span class="srv-title">${esc(ev.title)}</span>
              <span class="pill ${badgeClass}">${esc(ev.type)}</span>
              ${ev.attachment ? `<span class="pill pill-ok">Proof Attached</span>` : ""}
            </div>
            <div class="gh-cost">${ev.feeInr ? formatInr(ev.feeInr) : "—"}</div>
          </div>
          <div class="gh-meta">
            <span class="mono"><strong>Date:</strong> ${formatDateDdMm(ev.date, true)}</span>
            ${ev.rtoOrCity ? `<span class="dot">·</span><span><strong>RTO / City:</strong> ${esc(ev.rtoOrCity)}</span>` : ""}
            ${ev.referenceNo ? `<span class="dot">·</span><span class="mono"><strong>Ref:</strong> ${esc(ev.referenceNo)}</span>` : ""}
            ${ev.odometerKm ? `<span class="dot">·</span><span class="mono"><strong>Odo:</strong> ${ev.odometerKm.toLocaleString("en-IN")} km</span>` : ""}
          </div>
          <div class="gh-diff">
            <div class="gh-diff-label">Record change</div>
            ${
              ev.previousValue
                ? `<div class="diff-line diff-del"><span class="diff-minus">&minus;</span><span class="diff-text">${esc(ev.previousValue)}</span></div>`
                : ""
            }
            <div class="diff-line"><span class="diff-plus">+</span><span class="diff-text">${esc(ev.newValue)}</span></div>
            ${ev.notes ? `<div class="reason-line">${esc(ev.notes)}</div>` : ""}
          </div>
        </div>
      </div>`;
    })
    .join("");

  const numberedTransports = [...transportLogs]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t, idx) => ({ log: t, transportNo: idx + 1 }))
    .reverse();

  const transportHtml = numberedTransports
    .map(({ log, transportNo }) => {
      const tag = `T-${String(transportNo).padStart(2, "0")}`;
      const isTow = log.reason === "Breakdown / Tow";
      const reasonClass = isTow ? "pill-warn" : "pill-muted";
      return `
      <div class="tl-item">
        <div class="tl-node">${transportNo}</div>
        <div class="gh-card">
          <div class="gh-head">
            <div class="gh-head-left">
              <span class="srv-num">${tag}</span>
              <span class="srv-title">${esc(log.fromLocation)} &rarr; ${esc(log.toLocation)}</span>
              <span class="pill ${reasonClass}">${esc(log.reason)}</span>
              ${log.receipt ? `<span class="pill pill-ok">LR / Receipt Attached</span>` : ""}
            </div>
            <div class="gh-cost">${log.costInr !== undefined ? (log.costInr === 0 ? "Free / RSA" : formatInr(log.costInr)) : "—"}</div>
          </div>
          <div class="gh-meta">
            <span><strong>Mode:</strong> ${esc(log.mode)}</span>
            ${log.carrier ? `<span class="dot">·</span><span><strong>Carrier:</strong> ${esc(log.carrier)}</span>` : ""}
            <span class="dot">·</span>
            <span class="mono"><strong>Date:</strong> ${formatDateDdMm(log.date, true)}</span>
            ${log.odometerKm ? `<span class="dot">·</span><span class="mono"><strong>Odo:</strong> ${log.odometerKm.toLocaleString("en-IN")} km</span>` : ""}
          </div>
          <div class="gh-diff">
            <div class="gh-diff-label">Reasoning for transport</div>
            <div class="reason-line">
              <strong>${esc(log.reason)}:</strong> ${esc(log.reasonDetails || "No additional reason details provided.")}
            </div>
          </div>
        </div>
      </div>`;
    })
    .join("");

  // Number services chronologically (#1 oldest -> #N latest), then display newest first
  const numberedServices = [...serviceLogs]
    .sort((a, b) => a.odometerKm - b.odometerKm || a.date.localeCompare(b.date))
    .map((s, idx) => ({ log: s, serviceNo: idx + 1 }))
    .reverse();

  const totalSrv = numberedServices.reduce((a, b) => a + b.log.totalCost, 0);

  const insuranceDocs = documents.filter((d) => d.category === "Insurance");
  const warrantyDocs = documents.filter((d) => d.category === "Warranty");

  const installedMods: { brand: string; name: string; priceInr: number }[] = [];
  for (const g of ACCESSORY_PROBLEMS) {
    for (const o of g.options) {
      if (vehicle.installedAccessoryIds.includes(o.id)) {
        installedMods.push({ brand: o.brand, name: o.name, priceInr: o.priceInr });
      }
    }
  }
  const modSpend = installedMods.reduce((a, b) => a + b.priceInr, 0);

  const timelineHtml = numberedServices
    .map(({ log, serviceNo }) => {
      const items = parseServiceItems(log);
      const diffLines = items
        .map(
          (item) => `
          <div class="diff-line">
            <span class="diff-plus">+</span>
            <span class="diff-text">${esc(item)}</span>
          </div>`
        )
        .join("");

      const numLabel = `Service #${String(serviceNo).padStart(2, "0")}`;
      const receipts = getServiceReceipts(log);
      const authorized = isAuthorizedGarage(log);

      return `
      <div class="tl-item">
        <div class="tl-node">${serviceNo}</div>
        <div class="gh-card">
          <div class="gh-head">
            <div class="gh-head-left">
              <span class="srv-num">${numLabel}</span>
              <span class="srv-title">${esc(log.title)}</span>
              <span class="pill pill-muted">${esc(log.category)}</span>
              ${receipts.length > 0 ? `<span class="pill pill-ok">${receipts.length} Receipt${receipts.length === 1 ? "" : "s"}</span>` : ""}
            </div>
            <div class="gh-cost">${formatInr(log.totalCost)}</div>
          </div>
          <div class="gh-garage">
            <span class="garage-name">${esc(log.workshop)}</span>
            ${authorized ? `<span class="pill pill-ok">Authorized Service Center</span>` : `<span class="pill pill-muted">Independent / DIY</span>`}
          </div>
          <div class="gh-meta">
            <span class="mono"><strong>Date:</strong> ${formatDateDdMm(log.date, true)}</span>
            <span class="dot">·</span>
            <span class="mono"><strong>Odo:</strong> ${log.odometerKm.toLocaleString("en-IN")} km</span>
            <span class="dot">·</span>
            <span class="mono muted">Parts ${formatInr(log.partsCost)} / Labor ${formatInr(log.laborCost)}</span>
            ${
              receipts.length > 0
                ? `<span class="dot">·</span><span class="muted"><strong>Files:</strong> ${receipts.map((r) => esc(r.name)).join(", ")}</span>`
                : ""
            }
          </div>
          <div class="gh-diff">
            <div class="gh-diff-label">Items changed / work performed (${items.length})</div>
            ${diffLines}
          </div>
        </div>
      </div>`;
    })
    .join("");

  const docRows = documents
    .map((d) => {
      const exp = evaluateDocumentExpiry(d.expiryDate);
      const pillClass =
        exp.status === "expired"
          ? "pill-bad"
          : exp.status === "expiring"
          ? "pill-warn"
          : "pill-ok";
      return `
      <tr>
        <td><strong>${esc(d.category)}</strong></td>
        <td>${esc(d.title)}</td>
        <td class="mono">${esc(d.documentNumber)}</td>
        <td class="mono">${d.expiryDate ? formatDateDdMm(d.expiryDate, true) : "Permanent"}</td>
        <td><span class="pill ${pillClass}">${esc(exp.label)}</span></td>
      </tr>`;
    })
    .join("");

  const modRows = installedMods
    .map(
      (m) =>
        `<tr><td><strong>${esc(m.brand)}</strong> ${esc(m.name)}</td><td class="num">${formatInr(m.priceInr)}</td></tr>`
    )
    .join("");

  const today = formatDateDdMm(new Date().toISOString().slice(0, 10), true);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>MotoLog Passport — ${esc(vehicle.brand)} ${esc(vehicle.model)} (${esc(vehicle.registrationNo)})</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #1f2328;
      background: #f6f8fa;
      margin: 0;
      padding: 24px;
      line-height: 1.45;
    }
    .sheet {
      max-width: 860px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #d0d7de;
      border-radius: 8px;
      padding: 32px;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 16px;
    }
    .btn {
      background: #1f2328;
      color: #ffffff;
      border: 1px solid #1f2328;
      border-radius: 6px;
      padding: 7px 14px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn:hover { background: #32383f; }
    .top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 1px solid #d0d7de;
      padding-bottom: 16px;
      margin-bottom: 20px;
    }
    .brand {
      font-size: 11px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #656d76;
      font-weight: 700;
    }
    h1 {
      margin: 4px 0 6px;
      font-size: 24px;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #1f2328;
    }
    .specs { font-size: 12px; color: #656d76; }
    .reg {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-weight: 700;
      font-size: 13px;
      border: 1px solid #1f2328;
      border-left: 5px solid #0969da;
      border-radius: 6px;
      padding: 6px 12px;
      background: #f6f8fa;
      white-space: nowrap;
    }
    .kpis {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      border: 1px solid #d0d7de;
      border-radius: 6px;
      overflow: hidden;
      margin-bottom: 24px;
    }
    .kpi { padding: 12px 14px; border-right: 1px solid #d0d7de; background: #f6f8fa; }
    .kpi:last-child { border-right: none; }
    .kpi .lbl { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #656d76; font-weight: 700; }
    .kpi .val { font-size: 17px; font-weight: 700; margin-top: 3px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: #1f2328; }

    h2 {
      font-size: 13px;
      font-weight: 700;
      color: #1f2328;
      border-bottom: 1px solid #d0d7de;
      padding-bottom: 8px;
      margin: 24px 0 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    h2 .sub { font-size: 11px; font-weight: 500; color: #656d76; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }

    /* Coverage Cards (Insurance & Warranty) */
    .cov-row {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
    }
    .cov-card {
      border: 1px solid #d0d7de;
      border-radius: 6px;
      overflow: hidden;
      background: #ffffff;
      page-break-inside: avoid;
    }
    .cov-empty { background: #f6f8fa; }
    .cov-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 12px;
      background: #f6f8fa;
      border-bottom: 1px solid #d0d7de;
    }
    .cov-kind { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #1f2328; }
    .cov-body { padding: 12px; font-size: 12px; }
    .cov-title { font-weight: 700; color: #1f2328; margin-bottom: 8px; }
    .cov-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 12px; }
    .cov-lbl { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #656d76; font-weight: 600; }
    .cov-val { font-size: 11.5px; color: #1f2328; font-weight: 600; margin-top: 1px; }
    .cov-note {
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1px solid #eaeef2;
      font-size: 11px;
      color: #57606a;
    }

    /* GitHub-style Service Timeline */
    .timeline {
      position: relative;
      padding-left: 34px;
    }
    .timeline::before {
      content: "";
      position: absolute;
      left: 11px;
      top: 10px;
      bottom: 10px;
      width: 2px;
      background: #d0d7de;
    }
    .tl-item {
      position: relative;
      margin-bottom: 14px;
      page-break-inside: avoid;
    }
    .tl-node {
      position: absolute;
      left: -34px;
      top: 10px;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: #ffffff;
      border: 2px solid #57606a;
      color: #1f2328;
      font-size: 10px;
      font-weight: 700;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .gh-card {
      border: 1px solid #d0d7de;
      border-radius: 6px;
      overflow: hidden;
      background: #ffffff;
    }
    .gh-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 9px 12px;
      background: #f6f8fa;
      border-bottom: 1px solid #d0d7de;
    }
    .gh-head-left {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 7px;
      min-width: 0;
    }
    .srv-num {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      font-weight: 700;
      background: #1f2328;
      color: #ffffff;
      padding: 2px 7px;
      border-radius: 4px;
    }
    .srv-title { font-size: 13px; font-weight: 700; color: #1f2328; }
    .gh-cost {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 13px;
      font-weight: 700;
      color: #1f2328;
      white-space: nowrap;
    }
    .gh-garage {
      padding: 8px 12px;
      background: #ffffff;
      border-bottom: 1px solid #eaeef2;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .garage-name {
      font-size: 12.5px;
      font-weight: 700;
      color: #1f2328;
    }
    .gh-meta {
      padding: 7px 12px;
      font-size: 11px;
      color: #424a53;
      border-bottom: 1px solid #eaeef2;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .dot { color: #8c959f; }
    .gh-diff { padding: 8px 0 6px; }
    .gh-diff-label {
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #656d76;
      padding: 0 12px 6px;
    }
    .diff-line {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 3px 12px;
      background: #dafbe1;
      border-top: 1px solid #e6ffec;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11.5px;
      color: #1f2328;
    }
    .diff-plus { color: #1a7f37; font-weight: 700; user-select: none; }
    .diff-del { background: #ffebe9; border-top-color: #ffcecb; }
    .diff-minus { color: #cf222e; font-weight: 700; user-select: none; }
    .diff-text { flex: 1; }
    .reason-line {
      padding: 6px 12px 8px;
      font-size: 12px;
      color: #1f2328;
      background: #f6f8fa;
      border-top: 1px solid #eaeef2;
    }

    /* Pills */
    .pill {
      display: inline-block;
      font-size: 10px;
      font-weight: 600;
      padding: 1px 7px;
      border-radius: 999px;
      border: 1px solid #d0d7de;
      white-space: nowrap;
    }
    .pill-muted { background: #eaeef2; color: #57606a; border-color: #d0d7de; }
    .pill-ok { background: #dafbe1; color: #1a7f37; border-color: #aceebb; }
    .pill-warn { background: #fff8c5; color: #9a6700; border-color: #f2cc60; }
    .pill-bad { background: #ffebe9; color: #cf222e; border-color: #ffcecb; }

    /* Tables */
    table { width: 100%; border-collapse: collapse; font-size: 12px; border: 1px solid #d0d7de; border-radius: 6px; overflow: hidden; }
    th {
      text-align: left;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #57606a;
      background: #f6f8fa;
      border-bottom: 1px solid #d0d7de;
      padding: 8px 10px;
    }
    td { padding: 8px 10px; border-bottom: 1px solid #eaeef2; vertical-align: middle; }
    tr:last-child td { border-bottom: none; }
    .num { text-align: right; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .muted { color: #656d76; font-size: 11px; }

    .foot {
      margin-top: 26px;
      font-size: 10px;
      color: #656d76;
      border-top: 1px solid #d0d7de;
      padding-top: 12px;
      display: flex;
      justify-content: space-between;
    }
    @media print {
      body { padding: 0; background: #ffffff; }
      .sheet { border: none; padding: 0; border-radius: 0; }
      .actions { display: none; }
      .diff-line { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .pill, .srv-num, .gh-head, .cov-head, .kpi, th, .reg {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="actions">
      <button class="btn" onclick="window.print()">Print / Save as PDF</button>
    </div>

    <div class="top">
      <div>
        <div class="brand">MotoLog · Vehicle Ownership Passport</div>
        <h1>${esc(vehicle.brand)} ${esc(vehicle.model)}</h1>
        <div class="specs">${vehicle.year} · ${esc(vehicle.engineLabel)} · ${esc(vehicle.transmission)} · ${esc(vehicle.fuelType)} · ${esc(vehicle.color)}</div>
        ${
          ownerProfile
            ? `<div style="margin-top:8px;font-size:12px;color:#1f2328;"><strong>Owner:</strong> ${esc(ownerProfile.name)} <span class="mono" style="color:#6f42c1;font-weight:700;">${esc(ownerProfile.nametag)}</span>${ownerProfile.overviewTag ? ` · <span class="pill pill-muted">${esc(ownerProfile.overviewTag)}</span>` : ""}</div>`
            : ""
        }
      </div>
      <div class="reg">${esc(vehicle.registrationNo)}</div>
    </div>

    <div class="kpis">
      <div class="kpi"><div class="lbl">Title / Owners</div><div class="val">${ownerOrdinal}</div></div>
      <div class="kpi"><div class="lbl">Odometer</div><div class="val">${vehicle.currentOdometerKm.toLocaleString("en-IN")} km</div></div>
      <div class="kpi"><div class="lbl">Service Events</div><div class="val">${numberedServices.length} · ${formatInr(totalSrv)}</div></div>
      <div class="kpi"><div class="lbl">Avg Economy</div><div class="val">${fuelStats.avgMileage || "—"} km/L</div></div>
    </div>

    <h2>
      <span>Warranty &amp; Insurance Coverage</span>
      <span class="sub">${insuranceDocs.length} insurance · ${warrantyDocs.length} warranty</span>
    </h2>
    <div class="cov-row">
      ${renderCoverageCard("Insurance", insuranceDocs)}
      ${renderCoverageCard("Warranty", warrantyDocs)}
    </div>

    <h2>
      <span>Service History Log</span>
      <span class="sub">${numberedServices.length} record${numberedServices.length === 1 ? "" : "s"} · newest first</span>
    </h2>
    ${
      numberedServices.length > 0
        ? `<div class="timeline">${timelineHtml}</div>`
        : `<p class="muted">No service records logged.</p>`
    }

    ${
      numberedOwnership.length > 0
        ? `<h2><span>Ownership Chain &amp; RTO Changes</span><span class="sub">${ownerOrdinal} · ${numberedOwnership.length} record${numberedOwnership.length === 1 ? "" : "s"}</span></h2><div class="timeline">${ownershipHtml}</div>`
        : ""
    }

    ${
      numberedTransports.length > 0
        ? `<h2><span>Transport &amp; Relocation History</span><span class="sub">${numberedTransports.length} move${numberedTransports.length === 1 ? "" : "s"} · newest first</span></h2><div class="timeline">${transportHtml}</div>`
        : ""
    }

    <h2>
      <span>All Document Records</span>
      <span class="sub">${documents.length} stored</span>
    </h2>
    ${
      documents.length > 0
        ? `<table><thead><tr><th>Type</th><th>Document</th><th>Number</th><th>Expiry</th><th>Status</th></tr></thead><tbody>${docRows}</tbody></table>`
        : `<p class="muted">No documents stored.</p>`
    }

    ${
      installedMods.length > 0
        ? `<h2><span>Installed Equipment &amp; Upgrades</span><span class="sub">${installedMods.length} items · ${formatInr(modSpend)}</span></h2><table><thead><tr><th>Part</th><th class="num">Approx. Value</th></tr></thead><tbody>${modRows}</tbody></table>`
        : ""
    }

    <div class="foot">
      <span>Generated by MotoLog on ${today}${ownerProfile ? ` · Owner: ${esc(ownerProfile.name)} (${esc(ownerProfile.nametag)})` : ""}</span>
      <span>Self-maintained logbook report · Verify physical originals before purchase</span>
    </div>
  </div>
</body>
</html>`;

  const w = window.open("", "_blank");
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
}
