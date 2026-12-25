import {
  ExtraExpense,
  FuelGrade,
  FuelLog,
  ServiceLog,
  ServiceReminder,
} from "./types";

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatDuration(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hrs === 0) return `${mins}m`;
  return `${hrs}h ${mins}m`;
}

/** Formats YYYY-MM-DD as DD/MM (or DD/MM/YY when withYear is true). */
export function formatDateDdMm(isoDate?: string, withYear = false): string {
  if (!isoDate) return "—";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const [yyyy, mm, dd] = parts;
  return withYear ? `${dd}/${mm}/${yyyy.slice(2)}` : `${dd}/${mm}`;
}

export interface MileagePoint {
  id: string;
  date: string;
  odometerKm: number;
  distanceKm: number;
  litres: number;
  totalCost: number;
  pricePerLitre: number;
  mileageKmpl: number;
  costPerKm: number;
  ridingMode: FuelLog["ridingMode"];
  fuelGrade: FuelGrade;
  station: string;
  includedPartials: number;
}

export interface GradeStat {
  grade: FuelGrade;
  fills: number;
  avgMileage: number;
  avgPricePerLitre: number;
  avgCostPerKm: number;
}

export interface StationStat {
  station: string;
  fills: number;
  avgPricePerLitre: number;
  lastPricePerLitre: number;
  lastDate: string;
}

export interface MonthlySpendPoint {
  monthKey: string; // YYYY-MM
  label: string;    // MM/YY
  fuel: number;
  service: number;
  other: number;
  total: number;
}

/**
 * Fuelio-style tank-to-tank mileage calculation with partial fill-up
 * accumulation and missed-previous-fill handling.
 */
export function computeFuelStats(logs: FuelLog[]) {
  const sorted = [...logs].sort((a, b) => a.odometerKm - b.odometerKm);
  const points: MileagePoint[] = [];

  let anchorOdo: number | null = null;
  let pendingLitres = 0;
  let pendingCost = 0;
  let partialCount = 0;

  for (const log of sorted) {
    if (log.missedPrevious) {
      // Reset anchor because intermediate fuel volume is unknown
      anchorOdo = log.isFullTank ? log.odometerKm : null;
      pendingLitres = 0;
      pendingCost = 0;
      partialCount = 0;
      continue;
    }

    if (anchorOdo === null) {
      if (log.isFullTank) {
        anchorOdo = log.odometerKm;
      }
      continue;
    }

    pendingLitres += log.litres;
    pendingCost += log.totalCost;

    if (!log.isFullTank) {
      partialCount += 1;
      continue;
    }

    const dist = log.odometerKm - anchorOdo;
    if (dist > 0 && pendingLitres > 0) {
      const kmpl = Number((dist / pendingLitres).toFixed(1));
      const costPerKm = Number((pendingCost / dist).toFixed(2));
      points.push({
        id: log.id,
        date: log.date,
        odometerKm: log.odometerKm,
        distanceKm: dist,
        litres: Number(pendingLitres.toFixed(2)),
        totalCost: Math.round(pendingCost),
        pricePerLitre: log.pricePerLitre,
        mileageKmpl: kmpl,
        costPerKm,
        ridingMode: log.ridingMode,
        fuelGrade: log.fuelGrade ?? "Regular",
        station: log.station,
        includedPartials: partialCount,
      });
    }

    // Move anchor forward to this full tank
    anchorOdo = log.odometerKm;
    pendingLitres = 0;
    pendingCost = 0;
    partialCount = 0;
  }

  const totalFuelSpend = sorted.reduce((acc, l) => acc + l.totalCost, 0);
  const totalLitres = sorted.reduce((acc, l) => acc + l.litres, 0);
  const trackedDistance =
    points.reduce((acc, p) => acc + p.distanceKm, 0) ||
    (sorted.length >= 2
      ? sorted[sorted.length - 1].odometerKm - sorted[0].odometerKm
      : 0);

  const avgMileage =
    points.length > 0
      ? Number(
          (points.reduce((acc, p) => acc + p.mileageKmpl, 0) / points.length).toFixed(1)
        )
      : 0;

  const bestMileage =
    points.length > 0 ? Math.max(...points.map((p) => p.mileageKmpl)) : 0;

  const fuelCostPerKm =
    points.length > 0
      ? Number(
          (
            points.reduce((acc, p) => acc + p.totalCost, 0) /
            Math.max(1, points.reduce((acc, p) => acc + p.distanceKm, 0))
          ).toFixed(2)
        )
      : 0;

  const cityPoints = points.filter((p) => p.ridingMode === "City");
  const hwyPoints = points.filter((p) => p.ridingMode === "Highway");

  const cityMileage =
    cityPoints.length > 0
      ? Number(
          (cityPoints.reduce((a, b) => a + b.mileageKmpl, 0) / cityPoints.length).toFixed(1)
        )
      : avgMileage;

  const highwayMileage =
    hwyPoints.length > 0
      ? Number(
          (hwyPoints.reduce((a, b) => a + b.mileageKmpl, 0) / hwyPoints.length).toFixed(1)
        )
      : avgMileage;

  // Grade stats
  const gradeMap = new Map<FuelGrade, MileagePoint[]>();
  for (const pt of points) {
    const arr = gradeMap.get(pt.fuelGrade) ?? [];
    arr.push(pt);
    gradeMap.set(pt.fuelGrade, arr);
  }
  const gradeStats: GradeStat[] = Array.from(gradeMap.entries())
    .map(([grade, pts]) => ({
      grade,
      fills: pts.length,
      avgMileage: Number(
        (pts.reduce((a, b) => a + b.mileageKmpl, 0) / pts.length).toFixed(1)
      ),
      avgPricePerLitre: Number(
        (pts.reduce((a, b) => a + b.pricePerLitre, 0) / pts.length).toFixed(1)
      ),
      avgCostPerKm: Number(
        (pts.reduce((a, b) => a + b.costPerKm, 0) / pts.length).toFixed(2)
      ),
    }))
    .sort((a, b) => b.avgMileage - a.avgMileage);

  // Station stats
  const stationMap = new Map<string, FuelLog[]>();
  for (const l of sorted) {
    const key = l.station.trim() || "Unknown Station";
    const arr = stationMap.get(key) ?? [];
    arr.push(l);
    stationMap.set(key, arr);
  }
  const stationStats: StationStat[] = Array.from(stationMap.entries())
    .map(([station, items]) => {
      const last = items[items.length - 1];
      return {
        station,
        fills: items.length,
        avgPricePerLitre: Number(
          (items.reduce((a, b) => a + b.pricePerLitre, 0) / items.length).toFixed(2)
        ),
        lastPricePerLitre: last.pricePerLitre,
        lastDate: last.date,
      };
    })
    .sort((a, b) => a.avgPricePerLitre - b.avgPricePerLitre);

  return {
    sorted,
    points,
    totalFuelSpend,
    totalLitres: Number(totalLitres.toFixed(1)),
    trackedDistance,
    avgMileage,
    bestMileage,
    cityMileage,
    highwayMileage,
    fuelCostPerKm,
    gradeStats,
    stationStats,
  };
}

export function computeMonthlySpend(
  fuelLogs: FuelLog[],
  serviceLogs: ServiceLog[],
  expenses: ExtraExpense[]
): MonthlySpendPoint[] {
  const map = new Map<string, { fuel: number; service: number; other: number }>();

  const bump = (date: string, key: "fuel" | "service" | "other", amount: number) => {
    const mk = date.slice(0, 7);
    if (!mk || mk.length !== 7) return;
    const curr = map.get(mk) ?? { fuel: 0, service: 0, other: 0 };
    curr[key] += amount;
    map.set(mk, curr);
  };

  fuelLogs.forEach((l) => bump(l.date, "fuel", l.totalCost));
  serviceLogs.forEach((s) => bump(s.date, "service", s.totalCost));
  expenses.forEach((e) => bump(e.date, "other", e.amount));

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([mk, v]) => {
      const [yyyy, mm] = mk.split("-");
      return {
        monthKey: mk,
        label: `${mm}/${yyyy.slice(2)}`,
        fuel: Math.round(v.fuel),
        service: Math.round(v.service),
        other: Math.round(v.other),
        total: Math.round(v.fuel + v.service + v.other),
      };
    });
}

export function computeServiceStats(logs: ServiceLog[]) {
  const totalServiceSpend = logs.reduce((acc, l) => acc + l.totalCost, 0);
  const totalParts = logs.reduce((acc, l) => acc + l.partsCost, 0);
  const totalLabor = logs.reduce((acc, l) => acc + l.laborCost, 0);
  return {
    totalServiceSpend,
    totalParts,
    totalLabor,
    count: logs.length,
  };
}

export interface ReminderStatus {
  status: "overdue" | "due-soon" | "ok";
  progressPct: number;
  kmRemaining?: number;
  daysRemaining?: number;
  label: string;
}

export function evaluateReminder(
  reminder: ServiceReminder,
  currentOdometerKm: number
): ReminderStatus {
  let kmProgress = 0;
  let kmRemaining: number | undefined;
  if (reminder.intervalKm && reminder.lastDoneOdometerKm !== undefined) {
    const used = currentOdometerKm - reminder.lastDoneOdometerKm;
    kmRemaining = reminder.intervalKm - used;
    kmProgress = Math.max(0, Math.min(100, (used / reminder.intervalKm) * 100));
  }

  let dayProgress = 0;
  let daysRemaining: number | undefined;
  if (reminder.intervalMonths && reminder.lastDoneDate) {
    const last = new Date(reminder.lastDoneDate);
    const due = new Date(last);
    due.setMonth(due.getMonth() + reminder.intervalMonths);
    const now = new Date();
    const totalMs = Math.max(1, due.getTime() - last.getTime());
    const elapsedMs = now.getTime() - last.getTime();
    daysRemaining = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    dayProgress = Math.max(0, Math.min(100, (elapsedMs / totalMs) * 100));
  }

  const progressPct = Math.round(Math.max(kmProgress, dayProgress));

  const overdue =
    (kmRemaining !== undefined && kmRemaining <= 0) ||
    (daysRemaining !== undefined && daysRemaining <= 0);
  const dueSoon =
    !overdue &&
    ((kmRemaining !== undefined &&
      kmRemaining <= Math.max(150, (reminder.intervalKm ?? 1000) * 0.15)) ||
      (daysRemaining !== undefined && daysRemaining <= 30));

  let label = "On track";
  if (kmRemaining !== undefined && daysRemaining !== undefined) {
    label =
      kmRemaining <= 0
        ? `Overdue by ${Math.abs(kmRemaining)} km`
        : daysRemaining <= 0
        ? `Overdue by ${Math.abs(daysRemaining)}d`
        : `In ${kmRemaining.toLocaleString("en-IN")} km · ${daysRemaining}d`;
  } else if (kmRemaining !== undefined) {
    label =
      kmRemaining <= 0
        ? `Overdue by ${Math.abs(kmRemaining)} km`
        : `In ${kmRemaining.toLocaleString("en-IN")} km`;
  } else if (daysRemaining !== undefined) {
    label =
      daysRemaining <= 0
        ? `Overdue by ${Math.abs(daysRemaining)} days`
        : `In ${daysRemaining} days`;
  }

  return {
    status: overdue ? "overdue" : dueSoon ? "due-soon" : "ok",
    progressPct,
    kmRemaining,
    daysRemaining,
    label,
  };
}
