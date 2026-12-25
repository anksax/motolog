import {
  AppState,
  FuelLog,
  RideRoute,
  ServiceLog,
  Vehicle,
} from "./types";

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvCell(v: unknown): string {
  const str = String(v ?? "");
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export function exportFuelCsv(vehicle: Vehicle, logs: FuelLog[]) {
  const headers = [
    "Date",
    "Odometer (km)",
    "Litres",
    "Price/L (INR)",
    "Total (INR)",
    "Full Tank",
    "Missed Prev",
    "Fuel Grade",
    "Mode",
    "Station",
    "Note",
  ];
  const rows = [...logs]
    .sort((a, b) => a.odometerKm - b.odometerKm)
    .map((l) => [
      l.date,
      l.odometerKm,
      l.litres,
      l.pricePerLitre,
      l.totalCost,
      l.isFullTank ? "Yes" : "Partial",
      l.missedPrevious ? "Yes" : "No",
      l.fuelGrade ?? "Regular",
      l.ridingMode,
      l.station,
      l.note ?? "",
    ]);
  const csv = [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
  downloadText(
    `motolog-fuel-${vehicle.model.toLowerCase().replace(/\s+/g, "-")}.csv`,
    csv,
    "text/csv;charset=utf-8"
  );
}

export function exportServiceCsv(vehicle: Vehicle, logs: ServiceLog[]) {
  const headers = [
    "Date",
    "Odometer (km)",
    "Category",
    "Title",
    "Workshop",
    "Parts (INR)",
    "Labor (INR)",
    "Total (INR)",
    "Notes",
  ];
  const rows = [...logs]
    .sort((a, b) => a.odometerKm - b.odometerKm)
    .map((s) => [
      s.date,
      s.odometerKm,
      s.category,
      s.title,
      s.workshop,
      s.partsCost,
      s.laborCost,
      s.totalCost,
      s.notes ?? "",
    ]);
  const csv = [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
  downloadText(
    `motolog-service-${vehicle.model.toLowerCase().replace(/\s+/g, "-")}.csv`,
    csv,
    "text/csv;charset=utf-8"
  );
}

export function exportBackupJson(state: AppState) {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: "MotoLog",
    version: 2,
    state,
  };
  downloadText(
    `motolog-backup-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(payload, null, 2),
    "application/json"
  );
}

export function exportCalendarIcs(opts: {
  title: string;
  description: string;
  dateIso: string; // YYYY-MM-DD
}) {
  const cleanDate = opts.dateIso.replace(/-/g, "");
  const uid = `motolog-${Date.now()}@local`;
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MotoLog//Garage Telemetry//EN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${cleanDate}`,
    `SUMMARY:${opts.title.replace(/\n/g, " ")}`,
    `DESCRIPTION:${opts.description.replace(/\n/g, " ")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const slug = opts.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32);
  downloadText(`motolog-${slug}.ics`, ics, "text/calendar;charset=utf-8");
}

export function exportRouteGpx(route: RideRoute) {
  const baseLat = 12.9716;
  const baseLon = 77.5946;
  const trkpts = route.pathCoords
    .map(([x, y], idx) => {
      const lat = (baseLat + (50 - y) * 0.008).toFixed(6);
      const lon = (baseLon + (x - 50) * 0.008).toFixed(6);
      const ele = route.telemetry[Math.min(idx, route.telemetry.length - 1)]?.elevationM ?? 900;
      return `      <trkpt lat="${lat}" lon="${lon}"><ele>${ele}</ele></trkpt>`;
    })
    .join("\n");

  const gpx = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<gpx version="1.1" creator="MotoLog" xmlns="http://www.topografix.com/GPX/1/1">`,
    `  <metadata><name>${route.name}</name></metadata>`,
    `  <trk>`,
    `    <name>${route.name}</name>`,
    `    <type>${route.roadType}</type>`,
    `    <trkseg>`,
    trkpts,
    `    </trkseg>`,
    `  </trk>`,
    `</gpx>`,
  ].join("\n");

  const slug = route.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 36);
  downloadText(`motolog-${slug}.gpx`, gpx, "application/gpx+xml");
}

/** Haversine distance in km between two WGS84 coordinates */
export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
