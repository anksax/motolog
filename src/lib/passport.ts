import {
  FuelLog,
  ServiceLog,
  Vehicle,
  VehicleDocument,
} from "./types";
import { computeFuelStats, formatDateDdMm, formatInr } from "./metrics";
import { ACCESSORY_PROBLEMS } from "./seed-data";
import { evaluateDocumentExpiry } from "./files";

/**
 * Opens a clean, print-ready Vehicle History & Ownership Passport
 * that buyers can save as PDF directly from the browser print dialog.
 */
export function openVehiclePassport(opts: {
  vehicle: Vehicle;
  fuelLogs: FuelLog[];
  serviceLogs: ServiceLog[];
  documents: VehicleDocument[];
}) {
  const { vehicle, fuelLogs, serviceLogs, documents } = opts;
  const fuelStats = computeFuelStats(fuelLogs);
  const sortedSrv = [...serviceLogs].sort((a, b) => b.odometerKm - a.odometerKm);
  const totalSrv = sortedSrv.reduce((a, b) => a + b.totalCost, 0);

  const installedMods: { brand: string; name: string; priceInr: number }[] = [];
  for (const g of ACCESSORY_PROBLEMS) {
    for (const o of g.options) {
      if (vehicle.installedAccessoryIds.includes(o.id)) {
        installedMods.push({ brand: o.brand, name: o.name, priceInr: o.priceInr });
      }
    }
  }
  const modSpend = installedMods.reduce((a, b) => a + b.priceInr, 0);

  const serviceRows = sortedSrv
    .map(
      (s) => `
      <tr>
        <td>${formatDateDdMm(s.date, true)}</td>
        <td>${s.odometerKm.toLocaleString("en-IN")} km</td>
        <td><strong>${s.title}</strong><br/><span class="muted">${s.category} · ${s.workshop}</span></td>
        <td class="num">${formatInr(s.partsCost)}</td>
        <td class="num">${formatInr(s.laborCost)}</td>
        <td class="num"><strong>${formatInr(s.totalCost)}</strong>${s.receipt ? ' <span class="badge">Bill</span>' : ""}</td>
      </tr>`
    )
    .join("");

  const docRows = documents
    .map((d) => {
      const exp = evaluateDocumentExpiry(d.expiryDate);
      return `
      <tr>
        <td><strong>${d.category}</strong></td>
        <td>${d.title}</td>
        <td class="mono">${d.documentNumber}</td>
        <td>${d.expiryDate ? formatDateDdMm(d.expiryDate, true) : "Permanent"}</td>
        <td><span class="badge">${exp.label}</span></td>
      </tr>`;
    })
    .join("");

  const modRows = installedMods
    .map(
      (m) =>
        `<tr><td><strong>${m.brand}</strong> ${m.name}</td><td class="num">${formatInr(m.priceInr)}</td></tr>`
    )
    .join("");

  const today = formatDateDdMm(new Date().toISOString().slice(0, 10), true);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>MotoLog Passport — ${vehicle.brand} ${vehicle.model} (${vehicle.registrationNo})</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      color: #0f172a;
      background: #f8fafc;
      margin: 0;
      padding: 28px;
    }
    .sheet {
      max-width: 820px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      padding: 32px;
    }
    .top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 3px solid #0f172a;
      padding-bottom: 16px;
      margin-bottom: 20px;
    }
    .brand { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #64748b; font-weight: 700; }
    h1 { margin: 4px 0 6px; font-size: 26px; font-weight: 900; letter-spacing: -0.02em; }
    .reg {
      font-family: ui-monospace, monospace;
      font-weight: 700;
      font-size: 13px;
      border: 2px solid #0f172a;
      padding: 6px 12px;
      background: #f1f5f9;
    }
    .specs { font-size: 12px; color: #475569; }
    .kpis {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      border: 1px solid #cbd5e1;
      margin-bottom: 24px;
    }
    .kpi { padding: 12px 14px; border-right: 1px solid #cbd5e1; }
    .kpi:last-child { border-right: none; }
    .kpi .lbl { font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #64748b; font-weight: 700; }
    .kpi .val { font-size: 18px; font-weight: 800; margin-top: 4px; font-family: ui-monospace, monospace; }
    h2 {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: #0f172a;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 6px;
      margin: 22px 0 10px;
    }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; border-bottom: 1px solid #cbd5e1; padding: 6px 8px; }
    td { padding: 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    .num { text-align: right; font-family: ui-monospace, monospace; }
    .mono { font-family: ui-monospace, monospace; }
    .muted { color: #64748b; font-size: 11px; }
    .badge {
      display: inline-block;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      border: 1px solid #0f172a;
      padding: 1px 5px;
      margin-left: 4px;
    }
    .actions { text-align: right; margin-bottom: 16px; }
    .btn {
      background: #0f172a;
      color: #fff;
      border: none;
      padding: 8px 16px;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      cursor: pointer;
    }
    .foot { margin-top: 26px; font-size: 10px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 10px; display: flex; justify-content: space-between; }
    @media print {
      body { padding: 0; background: #fff; }
      .sheet { border: none; padding: 0; }
      .actions { display: none; }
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
        <h1>${vehicle.brand} ${vehicle.model}</h1>
        <div class="specs">${vehicle.year} · ${vehicle.engineLabel} · ${vehicle.transmission} · ${vehicle.fuelType} · ${vehicle.color}</div>
      </div>
      <div class="reg">${vehicle.registrationNo}</div>
    </div>

    <div class="kpis">
      <div class="kpi"><div class="lbl">Odometer</div><div class="val">${vehicle.currentOdometerKm.toLocaleString("en-IN")} km</div></div>
      <div class="kpi"><div class="lbl">Avg Economy</div><div class="val">${fuelStats.avgMileage || "—"} km/L</div></div>
      <div class="kpi"><div class="lbl">Service Records</div><div class="val">${sortedSrv.length} (${formatInr(totalSrv)})</div></div>
      <div class="kpi"><div class="lbl">Fitted Upgrades</div><div class="val">${installedMods.length} (${formatInr(modSpend)})</div></div>
    </div>

    <h2>Verified Maintenance & Service Timeline</h2>
    ${
      sortedSrv.length > 0
        ? `<table><thead><tr><th>Date</th><th>Odo</th><th>Work Performed</th><th class="num">Parts</th><th class="num">Labor</th><th class="num">Total</th></tr></thead><tbody>${serviceRows}</tbody></table>`
        : `<p class="muted">No service records logged.</p>`
    }

    <h2>Document Validity Summary</h2>
    ${
      documents.length > 0
        ? `<table><thead><tr><th>Type</th><th>Document</th><th>Number</th><th>Expiry</th><th>Status</th></tr></thead><tbody>${docRows}</tbody></table>`
        : `<p class="muted">No documents stored.</p>`
    }

    ${
      installedMods.length > 0
        ? `<h2>Installed Equipment & Upgrades</h2><table><thead><tr><th>Part</th><th class="num">Approx. Value</th></tr></thead><tbody>${modRows}</tbody></table>`
        : ""
    }

    <div class="foot">
      <span>Generated by MotoLog on ${today}</span>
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
