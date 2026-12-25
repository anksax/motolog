import {
  CommunityBenchmark,
  FuelLog,
  ServiceLog,
  ServiceReminder,
  VehicleDocument,
} from "./types";
import { computeFuelStats, evaluateReminder, formatInr } from "./metrics";
import { evaluateDocumentExpiry } from "./files";

export interface HealthAlert {
  id: string;
  severity: "critical" | "warning" | "info";
  category: "Economy" | "Service" | "Document" | "Interval";
  title: string;
  detail: string;
}

export function detectVehicleAnomalies(opts: {
  fuelLogs: FuelLog[];
  serviceLogs: ServiceLog[];
  reminders: ServiceReminder[];
  documents: VehicleDocument[];
  currentOdometerKm: number;
  benchmark?: CommunityBenchmark;
}): HealthAlert[] {
  const alerts: HealthAlert[] = [];

  // 1. Economy drop detection (latest fill vs prior rolling avg)
  const stats = computeFuelStats(opts.fuelLogs);
  if (stats.points.length >= 3) {
    const latest = stats.points[stats.points.length - 1];
    const prior = stats.points.slice(0, -1);
    const priorAvg = prior.reduce((a, b) => a + b.mileageKmpl, 0) / prior.length;
    const dropPct = ((priorAvg - latest.mileageKmpl) / priorAvg) * 100;
    if (dropPct >= 10) {
      alerts.push({
        id: "anom-econ-drop",
        severity: dropPct >= 18 ? "critical" : "warning",
        category: "Economy",
        title: `Economy dropped ${dropPct.toFixed(0)}% on latest fill`,
        detail: `${latest.mileageKmpl} km/L vs ${priorAvg.toFixed(1)} km/L prior avg. Check cold tyre PSI, air filter, or brake drag.`,
      });
    } else if (latest.mileageKmpl > priorAvg * 1.1) {
      const gainPct = ((latest.mileageKmpl - priorAvg) / priorAvg) * 100;
      alerts.push({
        id: "anom-econ-gain",
        severity: "info",
        category: "Economy",
        title: `Peak efficiency +${gainPct.toFixed(0)}% above avg`,
        detail: `Latest fill hit ${latest.mileageKmpl} km/L (${latest.fuelGrade}, ${latest.ridingMode}).`,
      });
    }
  }

  // 2. Fuel price spike detection
  if (stats.sorted.length >= 3) {
    const latest = stats.sorted[stats.sorted.length - 1];
    const avgRate =
      stats.sorted.slice(0, -1).reduce((a, b) => a + b.pricePerLitre, 0) /
      (stats.sorted.length - 1);
    if (latest.pricePerLitre - avgRate >= 4) {
      alerts.push({
        id: "anom-price-spike",
        severity: "info",
        category: "Economy",
        title: `Paid ₹${(latest.pricePerLitre - avgRate).toFixed(1)}/L above your average`,
        detail: `Latest fill at ${latest.station} was ₹${latest.pricePerLitre}/L vs your usual ₹${avgRate.toFixed(1)}/L.`,
      });
    }
  }

  // 3. Overdue / imminent service intervals
  for (const r of opts.reminders) {
    const st = evaluateReminder(r, opts.currentOdometerKm);
    if (st.status === "overdue") {
      alerts.push({
        id: `anom-rem-${r.id}`,
        severity: "critical",
        category: "Interval",
        title: `${r.title} overdue`,
        detail: `${st.label}. Log work order or reset interval once completed.`,
      });
    }
  }

  // 4. Document expiry alerts (<= 14 days or expired)
  for (const d of opts.documents) {
    const exp = evaluateDocumentExpiry(d.expiryDate);
    if (exp.status === "expired") {
      alerts.push({
        id: `anom-doc-${d.id}`,
        severity: "critical",
        category: "Document",
        title: `${d.category} expired`,
        detail: `${d.title} (${d.documentNumber}) — ${exp.label}.`,
      });
    } else if (exp.status === "expiring" && (exp.daysLeft ?? 99) <= 14) {
      alerts.push({
        id: `anom-doc-${d.id}`,
        severity: "warning",
        category: "Document",
        title: `${d.category} expiring soon`,
        detail: `${d.title} (${d.documentNumber}) — ${exp.label}.`,
      });
    }
  }

  // 5. Service bill spike vs peer average (when benchmark available)
  if (opts.benchmark && opts.serviceLogs.length > 0) {
    const latestSrv = [...opts.serviceLogs].sort((a, b) => b.odometerKm - a.odometerKm)[0];
    if (
      latestSrv.category === "Periodic Service" &&
      opts.benchmark.secondServiceAvgInr > 0 &&
      latestSrv.totalCost > opts.benchmark.secondServiceAvgInr * 1.25
    ) {
      alerts.push({
        id: "anom-srv-spike",
        severity: "warning",
        category: "Service",
        title: `Service bill above typical avg`,
        detail: `${latestSrv.title} cost ${formatInr(latestSrv.totalCost)} vs ~${formatInr(opts.benchmark.secondServiceAvgInr)} typical peer periodic bill.`,
      });
    }
  }

  // Sort critical first, then warning, then info
  const rank = { critical: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
