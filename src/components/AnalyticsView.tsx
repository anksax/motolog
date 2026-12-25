"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Calculator, Fuel, Plus, Trash2, TrendingUp } from "lucide-react";
import { useApp } from "@/lib/store";
import {
  computeFuelStats,
  computeMonthlySpend,
  formatDateDdMm,
  formatInr,
} from "@/lib/metrics";
import { ExpenseCategory, ExtraExpense, FuelLog, ServiceLog } from "@/lib/types";
import { COMMUNITY_BENCHMARKS } from "@/lib/seed-data";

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
    const stops = rangePerTank > 0 ? Math.max(0, Math.ceil(km / (rangePerTank * 0.85)) - 1) : 0;
    return {
      litres: Number(litres.toFixed(1)),
      cost: Math.round(cost),
      rangePerTank: Math.round(rangePerTank),
      stops,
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
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="spec-label">Monthly Breakdown</div>
              <h2 className="text-sm font-bold text-white mt-0.5">
                Fuel vs Service vs Other (₹)
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[10px] text-[#8a94a6]">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2" style={{ backgroundColor: activeLivery.hex }} /> Fuel
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 bg-[#4a6fa5]" /> Service
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 bg-[#6d7685]" /> Other
              </span>
            </div>
          </div>

          {monthlyData.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 6, right: 6, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="#222730" strokeDasharray="2 4" vertical={false} />
                  <XAxis dataKey="label" stroke="#6d7685" fontSize={11} tickLine={false} />
                  <YAxis stroke="#6d7685" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#101317",
                      border: "1px solid #323946",
                      borderRadius: "2px",
                      fontSize: "12px",
                    }}
                    formatter={(val: number, name: string) => [formatInr(val), name]}
                  />
                  <Bar dataKey="fuel" name="Fuel" stackId="a" fill={activeLivery.hex} />
                  <Bar dataKey="service" name="Service" stackId="a" fill="#4a6fa5" />
                  <Bar dataKey="other" name="Other" stackId="a" fill="#6d7685" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-xs text-[#6d7685]">
              Log fuel or service entries to see monthly spend.
            </div>
          )}
        </div>

        <div className="panel p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="spec-label">Market Trend</div>
              <h2 className="text-sm font-bold text-white mt-0.5 flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-accent" />
                Fuel Price per Litre (₹/L)
              </h2>
            </div>
            <span className="text-xs font-bold text-white telemetry-num">
              Latest: ₹{lastPrice}
            </span>
          </div>

          {priceTrendData.length >= 2 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={priceTrendData} margin={{ top: 6, right: 6, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="#222730" strokeDasharray="2 4" />
                  <XAxis dataKey="date" stroke="#6d7685" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#6d7685"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    domain={["dataMin - 1", "dataMax + 1"]}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#101317",
                      border: "1px solid #323946",
                      borderRadius: "2px",
                      fontSize: "12px",
                    }}
                    formatter={(val: number) => [`₹${val}/L`, "Rate"]}
                  />
                  <Line
                    type="linear"
                    dataKey="price"
                    stroke={activeLivery.hex}
                    strokeWidth={2}
                    dot={{ r: 3, fill: "#0d0f12", stroke: activeLivery.hex, strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-xs text-[#6d7685]">
              Add at least 2 fills to chart fuel price trend.
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Fuel Grade Comparison + Station Prices */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-5">
          <div className="spec-label">Octane / Blend Analysis</div>
          <h2 className="text-sm font-bold text-white mt-0.5 mb-3 flex items-center gap-1.5">
            <Fuel className="h-3.5 w-3.5 text-accent" />
            Fuel Grade Efficiency Comparison
          </h2>

          {fuelStats.gradeStats.length > 0 ? (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#262b34] text-[10px] font-bold uppercase tracking-wider text-[#7c8594]">
                  <th className="py-2">Grade</th>
                  <th className="py-2 text-center">Fills</th>
                  <th className="py-2 text-right">Avg km/L</th>
                  <th className="py-2 text-right">Avg ₹/L</th>
                  <th className="py-2 text-right">₹/km</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f242d] telemetry-num">
                {fuelStats.gradeStats.map((g, idx) => (
                  <tr key={g.grade}>
                    <td className="py-2.5 font-bold text-white">
                      {g.grade}
                      {idx === 0 && (
                        <span className="ml-1.5 bg-accent-soft text-accent px-1 py-0.5 text-[9px] font-bold uppercase">
                          Best
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-center text-[#8a94a6]">{g.fills}</td>
                    <td className="py-2.5 text-right font-bold text-accent">{g.avgMileage}</td>
                    <td className="py-2.5 text-right text-zinc-300">₹{g.avgPricePerLitre}</td>
                    <td className="py-2.5 text-right text-zinc-200">₹{g.avgCostPerKm}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-xs text-[#6d7685] py-6">
              Tag fuel grades when logging fills to compare real efficiency.
            </p>
          )}
        </div>

        <div className="panel p-5">
          <div className="spec-label">Station Ledger</div>
          <h2 className="text-sm font-bold text-white mt-0.5 mb-3">
            Saved Stations & Prices
          </h2>
          {fuelStats.stationStats.length > 0 ? (
            <div className="divide-y divide-[#1f242d] text-xs">
              {fuelStats.stationStats.map((st) => (
                <div key={st.station} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{st.station}</div>
                    <div className="text-[10px] text-[#7c8594] telemetry-num">
                      {st.fills} fills · Last {formatDateDdMm(st.lastDate, true)}
                    </div>
                  </div>
                  <div className="text-right shrink-0 telemetry-num">
                    <div className="font-bold text-white">₹{st.avgPricePerLitre}/L</div>
                    <div className="text-[10px] text-[#7c8594]">last ₹{st.lastPricePerLitre}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#6d7685] py-6">No station data yet.</p>
          )}
        </div>
      </div>

      {/* Row 3: Trip Cost Estimator + Extra Expenses (TCO) */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5 panel p-5">
          <div className="spec-label">Range Calculator</div>
          <h2 className="text-sm font-bold text-white mt-0.5 mb-3 flex items-center gap-1.5">
            <Calculator className="h-3.5 w-3.5 text-accent" />
            Trip Cost Estimator
          </h2>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="spec-label block mb-1">Trip Distance (km)</label>
                <input
                  type="number"
                  value={tripKm}
                  onChange={(e) => setTripKm(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="spec-label block mb-1">Fuel Rate (₹/L)</label>
                <input
                  type="number"
                  step="0.1"
                  value={tripRate}
                  onChange={(e) => setTripRate(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(["City", "Mixed", "Highway"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTripMode(m)}
                  className={`py-1.5 text-[10px] font-bold uppercase tracking-wider border transition ${
                    tripMode === m
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-[#2a303b] bg-[#0e1115] text-[#7c8594]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 border border-[#262b34] bg-[#0f1216] mt-2">
              <div className="p-3 border-r border-b border-[#262b34]">
                <div className="spec-label">Est. Fuel Cost</div>
                <div className="text-lg font-bold text-accent telemetry-num mt-0.5">
                  {formatInr(tripCalc.cost)}
                </div>
              </div>
              <div className="p-3 border-b border-[#262b34]">
                <div className="spec-label">Fuel Needed</div>
                <div className="text-lg font-bold text-white telemetry-num mt-0.5">
                  {tripCalc.litres} L
                </div>
              </div>
              <div className="p-3 border-r border-[#262b34]">
                <div className="spec-label">Tank Range</div>
                <div className="text-sm font-bold text-zinc-200 telemetry-num mt-0.5">
                  ~{tripCalc.rangePerTank} km
                </div>
              </div>
              <div className="p-3">
                <div className="spec-label">Refuel Stops</div>
                <div className="text-sm font-bold text-zinc-200 telemetry-num mt-0.5">
                  {tripCalc.stops} ({tripMileage} km/L)
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Extra Expenses (Tolls / Parking / Fines / Detailing) */}
        <div className="lg:col-span-7 panel p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="spec-label">Total Cost of Ownership</div>
              <h2 className="text-sm font-bold text-white mt-0.5">
                Tolls, Parking, Fines & Other ({formatInr(totalExtra)})
              </h2>
            </div>
            <button
              onClick={() => setShowExpForm((v) => !v)}
              className="flex items-center gap-1 rounded-sm border border-[#313845] bg-[#1a1f26] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-200 hover:border-accent"
            >
              <Plus className="h-3 w-3 text-accent" />
              {showExpForm ? "Close" : "Add Expense"}
            </button>
          </div>

          {showExpForm && (
            <form onSubmit={handleAddExpense} className="panel-inset p-3 mb-3 space-y-2.5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <select
                  value={eCat}
                  onChange={(e) => setECat(e.target.value as ExpenseCategory)}
                  className={inputCls}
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
                  className={inputCls}
                />
                <input
                  type="date"
                  value={eDate}
                  onChange={(e) => setEDate(e.target.value)}
                  className={`${inputCls} col-span-2 sm:col-span-1`}
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Description (e.g. Expressway toll, Ceramic wash)"
                  value={eTitle}
                  onChange={(e) => setETitle(e.target.value)}
                  className={`${inputCls} flex-1`}
                />
                <button
                  type="submit"
                  className="rounded-sm bg-accent px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-accent-ink shrink-0"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-[#1f242d] text-xs">
            {expenses.map((exp) => (
              <div key={exp.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="border border-[#2f3642] bg-[#0e1115] px-1.5 py-0.5 text-[9px] font-bold uppercase text-zinc-300">
                      {exp.category}
                    </span>
                    <span className="font-semibold text-white truncate">{exp.title}</span>
                  </div>
                  <div className="text-[10px] text-[#7c8594] telemetry-num mt-0.5">
                    {formatDateDdMm(exp.date, true)}
                    {exp.odometerKm ? ` · ${exp.odometerKm.toLocaleString("en-IN")} km` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-bold text-white telemetry-num">
                    {formatInr(exp.amount)}
                  </span>
                  <button
                    onClick={() => deleteExpense(exp.id)}
                    className="p-1 text-[#5c6575] hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {expenses.length === 0 && (
              <p className="text-xs text-[#6d7685] py-6">
                No extra expenses logged yet. Add tolls, parking, or detailing costs to track true cost/km.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const inputCls =
  "w-full rounded-sm border border-[#2f3642] bg-[#0c0f13] px-2.5 py-1.5 text-xs text-white telemetry-num focus:border-accent focus:outline-none";
