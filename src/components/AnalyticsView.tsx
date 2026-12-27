"use client";

import React, { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Award,
  BarChart3,
  Calculator,
  Fuel,
  MapPin,
  Plus,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { useApp } from "@/lib/store";
import {
  computeFuelStats,
  computeMonthlySpend,
  formatDateDdMm,
  formatInr,
} from "@/lib/metrics";
import { ExpenseCategory, ExtraExpense, FuelLog, ServiceLog } from "@/lib/types";
import { COMMUNITY_BENCHMARKS } from "@/lib/seed-data";
import { chartTooltipStyle, compactInputCls, StatusPill } from "./ui";

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "Tolls",
  "Parking",
  "Detailing",
  "Fines",
  "Gear & Safety",
  "Insurance",
  "Road Tax",
  "Other",
];

const TRIP_PRESETS = [120, 280, 420, 750, 1200];

interface AnalyticsViewProps {
  fuelLogs: FuelLog[];
  serviceLogs: ServiceLog[];
  expenses: ExtraExpense[];
}

export function AnalyticsView({
  fuelLogs,
  serviceLogs,
  expenses,
}: AnalyticsViewProps) {
  const { activeBike, activeLivery, addExpense, deleteExpense } = useApp();
  const benchmark = COMMUNITY_BENCHMARKS[activeBike.modelId];

  const fuelStats = useMemo(() => computeFuelStats(fuelLogs), [fuelLogs]);
  const monthlyData = useMemo(
    () => computeMonthlySpend(fuelLogs, serviceLogs, expenses),
    [fuelLogs, serviceLogs, expenses]
  );

  const priceTrendData = useMemo(
    () =>
      fuelStats.sorted.map((l) => ({
        date: formatDateDdMm(l.date),
        price: l.pricePerLitre,
        station: l.station,
      })),
    [fuelStats.sorted]
  );

  // Trip Estimator state
  const [tripKm, setTripKm] = useState("420");
  const [tripMode, setTripMode] = useState<"City" | "Mixed" | "Highway">("Highway");
  const lastPrice =
    fuelStats.sorted.length > 0
      ? fuelStats.sorted[fuelStats.sorted.length - 1].pricePerLitre
      : 103.5;
  const [tripRate, setTripRate] = useState(String(lastPrice));

  const tripMileage = useMemo(() => {
    if (tripMode === "City") {
      return fuelStats.cityMileage || benchmark.cityMileageKmpl;
    }
    if (tripMode === "Highway") {
      return fuelStats.highwayMileage || benchmark.highwayMileageKmpl;
    }
    return fuelStats.avgMileage || benchmark.avgMileageKmpl;
  }, [tripMode, fuelStats, benchmark]);

  const tripCalc = useMemo(() => {
    const km = Math.max(0, Number(tripKm) || 0);
    const rate = Math.max(0, Number(tripRate) || 0);
    const litres = tripMileage > 0 ? km / tripMileage : 0;
    const cost = litres * rate;
    const rangePerTank = activeBike.tankCapacityL * tripMileage;
    const stops =
      rangePerTank > 0 ? Math.max(0, Math.ceil(km / (rangePerTank * 0.85)) - 1) : 0;
    const tanksNeeded = rangePerTank > 0 ? Number((km / rangePerTank).toFixed(1)) : 0;
    return {
      litres: Number(litres.toFixed(1)),
      cost: Math.round(cost),
      rangePerTank: Math.round(rangePerTank),
      stops,
      tanksNeeded,
    };
  }, [tripKm, tripRate, tripMileage, activeBike.tankCapacityL]);

  // Extra expense quick-add form
  const [showExpForm, setShowExpForm] = useState(false);
  const [eDate, setEDate] = useState(new Date().toISOString().slice(0, 10));
  const [eCat, setECat] = useState<ExpenseCategory>("Tolls");
  const [eTitle, setETitle] = useState("");
  const [eAmount, setEAmount] = useState("");

  function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(eAmount);
    if (!amt) return;
    addExpense({
      bikeId: activeBike.id,
      date: eDate,
      category: eCat,
      title: eTitle.trim() || eCat,
      amount: Math.round(amt),
      odometerKm: activeBike.currentOdometerKm,
    });
    setETitle("");
    setEAmount("");
    setShowExpForm(false);
  }

  const totalExtra = expenses.reduce((a, b) => a + b.amount, 0);

  return (
    <div className="space-y-4">
      {/* Row 1: Monthly Spend + Fuel Price Trend */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <div className="spec-label">Monthly Breakdown</div>
              <h2 className="font-display text-base font-bold text-white mt-0.5 flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-accent" />
                Fuel vs Service vs Other
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-medium text-zinc-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: activeLivery.hex }} /> Fuel
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" /> Service
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-brand" /> Other
              </span>
            </div>
          </div>

          {monthlyData.length > 0 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 6, right: 6, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 5" vertical={false} />
                  <XAxis dataKey="label" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={chartTooltipStyle}
                    cursor={{ fill: "rgba(255,255,255,0.04)" }}
                    formatter={(val: number, name: string) => [formatInr(val), name]}
                  />
                  <Bar dataKey="fuel" name="Fuel" stackId="a" fill={activeLivery.hex} radius={[0, 0, 4, 4]} />
                  <Bar dataKey="service" name="Service" stackId="a" fill="#38bdf8" />
                  <Bar dataKey="other" name="Other" stackId="a" fill="#a855f7" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-52 flex items-center justify-center text-xs text-zinc-500">
              Log fuel or service entries to see monthly spend.
            </div>
          )}
        </div>

        <div className="panel p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <div className="spec-label">Market Trend</div>
              <h2 className="font-display text-base font-bold text-white mt-0.5 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-brand" />
                Fuel Price per Litre (₹/L)
              </h2>
            </div>
            <StatusPill tone="brand">Latest ₹{lastPrice}</StatusPill>
          </div>

          {priceTrendData.length >= 2 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={priceTrendData} margin={{ top: 6, right: 6, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#a855f7" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#a855f7" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 5" vertical={false} />
                  <XAxis dataKey="date" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke="#71717a"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    domain={["dataMin - 1", "dataMax + 1"]}
                  />
                  <Tooltip
                    contentStyle={chartTooltipStyle}
                    formatter={(val: number) => [`₹${val}/L`, "Rate"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="price"
                    stroke="#a855f7"
                    strokeWidth={2.5}
                    fill="url(#priceFill)"
                    dot={{ r: 3.5, fill: "#0d1016", stroke: "#a855f7", strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-52 flex items-center justify-center text-xs text-zinc-500">
              Add at least 2 fills to chart fuel price trend.
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Fuel Grade Comparison + Station Prices */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-5">
          <div className="spec-label">Octane / Blend Analysis</div>
          <h2 className="font-display text-base font-bold text-white mt-0.5 mb-4 flex items-center gap-2">
            <Fuel className="h-4 w-4 text-accent" />
            Fuel Grade Leaderboard
          </h2>

          {fuelStats.gradeStats.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    <th className="py-2.5">Grade</th>
                    <th className="py-2.5 text-center">Fills</th>
                    <th className="py-2.5 text-right">Avg km/L</th>
                    <th className="py-2.5 text-right">Avg ₹/L</th>
                    <th className="py-2.5 text-right">₹/km</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05] telemetry-num">
                  {fuelStats.gradeStats.map((g, idx) => (
                    <tr key={g.grade} className="hover:bg-white/[0.025] transition-colors">
                      <td className="py-3 font-semibold text-white">
                        <span className="inline-flex items-center gap-1.5">
                          {g.grade}
                          {idx === 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft border border-accent-soft px-2 py-0.5 text-[9px] font-bold text-accent">
                              <Award className="h-2.5 w-2.5" /> Best
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-3 text-center text-zinc-400">{g.fills}</td>
                      <td className="py-3 text-right font-bold text-accent">{g.avgMileage}</td>
                      <td className="py-3 text-right text-zinc-300">₹{g.avgPricePerLitre}</td>
                      <td className="py-3 text-right text-zinc-100">₹{g.avgCostPerKm}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-zinc-500 py-8 text-center">
              Tag fuel grades when logging fills to compare real efficiency.
            </p>
          )}
        </div>

        <div className="panel p-5">
          <div className="spec-label">Station Ledger</div>
          <h2 className="font-display text-base font-bold text-white mt-0.5 mb-4 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-brand" />
            Saved Stations & Prices
          </h2>
          {fuelStats.stationStats.length > 0 ? (
            <div className="space-y-2">
              {fuelStats.stationStats.map((st) => (
                <div
                  key={st.station}
                  className="panel-inset px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {st.station}
                    </div>
                    <div className="text-[10px] text-zinc-500 telemetry-num mt-0.5">
                      {st.fills} fills · Last {formatDateDdMm(st.lastDate, true)}
                    </div>
                  </div>
                  <div className="text-right shrink-0 telemetry-num">
                    <div className="text-xs font-bold text-white">₹{st.avgPricePerLitre}/L</div>
                    <div className="text-[10px] text-zinc-500">last ₹{st.lastPricePerLitre}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-zinc-500 py-8 text-center">No station data yet.</p>
          )}
        </div>
      </div>

      {/* Row 3: Interactive Trip Estimator + TCO Expenses */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5 panel p-5">
          <div className="spec-label">Range Calculator</div>
          <h2 className="font-display text-base font-bold text-white mt-0.5 mb-4 flex items-center gap-2">
            <Calculator className="h-4 w-4 text-accent" />
            Trip Cost Estimator
          </h2>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="spec-label">Distance</label>
                <span className="text-sm font-bold text-white telemetry-num">
                  {Number(tripKm) || 0} km
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={2000}
                step={10}
                value={Math.min(2000, Math.max(20, Number(tripKm) || 420))}
                onChange={(e) => setTripKm(e.target.value)}
                className="w-full telemetry-slider"
              />
              <div className="flex items-center gap-1.5 mt-2.5 flex-wrap">
                {TRIP_PRESETS.map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => setTripKm(String(km))}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-semibold telemetry-num transition ${
                      Number(tripKm) === km
                        ? "bg-accent text-accent-ink"
                        : "bg-white/[0.04] border border-white/[0.08] text-zinc-400 hover:text-white"
                    }`}
                  >
                    {km} km
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="spec-label block mb-1.5">Exact km</label>
                <input
                  type="number"
                  value={tripKm}
                  onChange={(e) => setTripKm(e.target.value)}
                  className={compactInputCls}
                />
              </div>
              <div>
                <label className="spec-label block mb-1.5">Fuel Rate (₹/L)</label>
                <input
                  type="number"
                  step="0.1"
                  value={tripRate}
                  onChange={(e) => setTripRate(e.target.value)}
                  className={compactInputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-white/[0.03] border border-white/[0.06] p-1">
              {(["City", "Mixed", "Highway"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTripMode(m)}
                  className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                    tripMode === m
                      ? "bg-accent text-accent-ink shadow-accent"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="panel-inset p-3.5 border-accent-soft bg-accent-soft">
                <div className="spec-label text-accent">Est. Fuel Cost</div>
                <div className="text-xl font-bold text-accent telemetry-num mt-1">
                  {formatInr(tripCalc.cost)}
                </div>
              </div>
              <div className="panel-inset p-3.5">
                <div className="spec-label">Fuel Needed</div>
                <div className="text-xl font-bold text-white telemetry-num mt-1">
                  {tripCalc.litres} <span className="text-xs font-normal text-zinc-400">L</span>
                </div>
              </div>
              <div className="panel-inset p-3.5">
                <div className="spec-label">Tank Range</div>
                <div className="text-sm font-bold text-zinc-100 telemetry-num mt-1">
                  ~{tripCalc.rangePerTank} km
                </div>
              </div>
              <div className="panel-inset p-3.5">
                <div className="spec-label">Refuel Stops</div>
                <div className="text-sm font-bold text-zinc-100 telemetry-num mt-1">
                  {tripCalc.stops} · <span className="text-zinc-400">{tripMileage} km/L</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Extra Expenses (TCO) */}
        <div className="lg:col-span-7 panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <div className="spec-label">Total Cost of Ownership</div>
              <h2 className="font-display text-base font-bold text-white mt-0.5">
                Tolls, Parking, Fines & Other{" "}
                <span className="text-accent telemetry-num">({formatInr(totalExtra)})</span>
              </h2>
            </div>
            <button
              onClick={() => setShowExpForm((v) => !v)}
              className="btn-secondary px-3 py-1.5 text-[11px]"
            >
              <Plus className="h-3.5 w-3.5 text-brand" />
              {showExpForm ? "Close" : "Add Expense"}
            </button>
          </div>

          {showExpForm && (
            <form onSubmit={handleAddExpense} className="panel-inset p-3.5 mb-4 space-y-2.5 animate-modal-in">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <select
                  value={eCat}
                  onChange={(e) => setECat(e.target.value as ExpenseCategory)}
                  className={compactInputCls}
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="number"
                  required
                  placeholder="Amount (₹)"
                  value={eAmount}
                  onChange={(e) => setEAmount(e.target.value)}
                  className={compactInputCls}
                />
                <input
                  type="date"
                  value={eDate}
                  onChange={(e) => setEDate(e.target.value)}
                  className={`${compactInputCls} col-span-2 sm:col-span-1`}
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Description (e.g. Expressway toll, Ceramic wash)"
                  value={eTitle}
                  onChange={(e) => setETitle(e.target.value)}
                  className={`${compactInputCls} flex-1`}
                />
                <button type="submit" className="btn-brand px-4 py-2 shrink-0">
                  Save
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            {expenses.map((exp) => (
              <div
                key={exp.id}
                className="panel-inset px-3.5 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-zinc-300 shrink-0">
                      {exp.category}
                    </span>
                    <span className="text-xs font-semibold text-white truncate">
                      {exp.title}
                    </span>
                  </div>
                  <div className="text-[10px] text-zinc-500 telemetry-num mt-1">
                    {formatDateDdMm(exp.date, true)}
                    {exp.odometerKm
                      ? ` · ${exp.odometerKm.toLocaleString("en-IN")} km`
                      : ""}
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-xs font-bold text-white telemetry-num">
                    {formatInr(exp.amount)}
                  </span>
                  <button
                    onClick={() => deleteExpense(exp.id)}
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {expenses.length === 0 && (
              <p className="text-xs text-zinc-500 py-8 text-center">
                No extra expenses logged yet. Add tolls, parking, or detailing costs to track true cost/km.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
