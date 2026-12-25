"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart3,
  Clock,
  MapPin,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { COMMUNITY_BENCHMARKS } from "@/lib/seed-data";
import { computeFuelStats, computeServiceStats, formatInr } from "@/lib/metrics";
import { AccessoriesView } from "./AccessoriesView";

type PeersTab = "benchmarks" | "parts" | "workshops";

export function PeersView() {
  const { state, activeBike, addWorkshop, setPeerOptIn } = useApp();
  const [tab, setTab] = useState<PeersTab>("benchmarks");
  const [wsFilter, setWsFilter] = useState<"compatible" | "all">("compatible");
  const [showAddWs, setShowAddWs] = useState(false);

  // Add Workshop state
  const [wName, setWName] = useState("");
  const [wCity, setWCity] = useState("Bengaluru");
  const [wArea, setWArea] = useState("");
  const [wType, setWType] = useState<"Authorized" | "Independent">("Independent");
  const [wAvgBill, setWAvgBill] = useState("3200");
  const [wRating, setWRating] = useState("4.7");
  const [wTurn, setWTurn] = useState("Same day");
  const [wNote, setWNote] = useState("");

  const benchmark = COMMUNITY_BENCHMARKS[activeBike.modelId];

  const bikeFuelLogs = useMemo(
    () => state.fuelLogs.filter((l) => l.bikeId === activeBike.id),
    [state.fuelLogs, activeBike.id]
  );
  const bikeServiceLogs = useMemo(
    () => state.serviceLogs.filter((l) => l.bikeId === activeBike.id),
    [state.serviceLogs, activeBike.id]
  );
  const bikeExpenses = useMemo(
    () => state.expenses.filter((e) => e.bikeId === activeBike.id),
    [state.expenses, activeBike.id]
  );

  const fuelStats = useMemo(() => computeFuelStats(bikeFuelLogs), [bikeFuelLogs]);
  const serviceStats = useMemo(
    () => computeServiceStats(bikeServiceLogs),
    [bikeServiceLogs]
  );
  const extraSpend = useMemo(
    () => bikeExpenses.reduce((a, b) => a + b.amount, 0),
    [bikeExpenses]
  );

  const totalCostPerKm = useMemo(() => {
    const dist = Math.max(1, fuelStats.trackedDistance);
    if (fuelStats.trackedDistance === 0) return benchmark.avgCostPerKmInr;
    const fuelAfterFirst = fuelStats.sorted
      .slice(1)
      .reduce((a, b) => a + b.totalCost, 0);
    const avgSrvPerKm =
      activeBike.currentOdometerKm > 0
        ? (serviceStats.totalServiceSpend + extraSpend) / activeBike.currentOdometerKm
        : 0;
    return Number((fuelAfterFirst / dist + avgSrvPerKm).toFixed(2));
  }, [fuelStats, serviceStats, extraSpend, activeBike.currentOdometerKm, benchmark.avgCostPerKmInr]);

  const mileageDelta =
    fuelStats.avgMileage > 0
      ? Number((fuelStats.avgMileage - benchmark.avgMileageKmpl).toFixed(1))
      : 0;

  const visibleWorkshops = useMemo(() => {
    return state.workshops.filter((w) =>
      wsFilter === "all"
        ? true
        : w.vehicleKind === "both" || w.vehicleKind === activeBike.kind
    );
  }, [state.workshops, wsFilter, activeBike.kind]);

  function handleAddWorkshop(e: React.FormEvent) {
    e.preventDefault();
    if (!wName.trim()) return;
    addWorkshop({
      name: wName.trim(),
      city: wCity.trim() || "India",
      area: wArea.trim() || "Central",
      type: wType,
      vehicleKind: activeBike.kind,
      rating: Math.min(5, Math.max(1, Number(wRating) || 4.5)),
      verifiedBills: 1,
      avgBillInr: Number(wAvgBill) || 3000,
      turnaround: wTurn.trim() || "Same day",
      specialties: ["Owner Reviewed", "Periodic Service"],
      topNote: wNote.trim() || "Added from verified personal service visit.",
    });
    setWName("");
    setWArea("");
    setWNote("");
    setShowAddWs(false);
  }

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-[#323a46] text-center">
        <div className="spec-label inline-flex items-center justify-center gap-1.5">
          <Users className="h-3.5 w-3.5 text-accent" />
          Peers · Same-Platform Data
        </div>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-1">
          {activeBike.brand} {activeBike.model}
        </h1>
        <p className="text-xs text-[#9ca7b8] mt-1">
          Compare your numbers against {benchmark.sampleSize.toLocaleString("en-IN")} owners, browse proven parts, and check trusted workshops.
        </p>
      </div>

      {/* Prominent Centered 3-Way Switcher */}
      <div className="max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-3">
        <SwitchCard
          active={tab === "benchmarks"}
          onClick={() => setTab("benchmarks")}
          icon={BarChart3}
          title="Benchmarks"
          subtitle="Economy, costs & issues"
        />
        <SwitchCard
          active={tab === "parts"}
          onClick={() => setTab("parts")}
          icon={ShoppingBag}
          title="Parts & Mods"
          subtitle="Fixes, tiers & options"
        />
        <SwitchCard
          active={tab === "workshops"}
          onClick={() => setTab("workshops")}
          icon={Wrench}
          title="Workshops"
          subtitle="Bill-backed ratings"
        />
      </div>

      {tab === "benchmarks" && !state.peerOptIn && (
        <div className="max-w-2xl mx-auto panel p-6 sm:p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center border border-accent-soft bg-accent-soft text-accent">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div className="spec-label mt-4">Strictly Opt-In</div>
          <h2 className="text-xl font-black text-white mt-1">
            Enable Peer Benchmarks
          </h2>
          <p className="text-sm text-[#c8d0dc] mt-2 leading-relaxed max-w-lg mx-auto">
            By default, MotoLog keeps all data private on your device and Google Drive. Opt in to compare your {activeBike.model}&apos;s economy and service costs against anonymized owners on the same platform.
          </p>

          <div className="grid sm:grid-cols-2 gap-3 text-left mt-6">
            <div className="panel-inset p-3.5">
              <div className="spec-label text-emerald-400">Shared (Anonymized)</div>
              <ul className="text-xs text-[#c8d0dc] mt-2 space-y-1">
                <li>• Vehicle model & year</li>
                <li>• Fuel economy (km/L) & fuel grade</li>
                <li>• Service bill totals by category</li>
              </ul>
            </div>
            <div className="panel-inset p-3.5">
              <div className="spec-label text-rose-400">Never Shared</div>
              <ul className="text-xs text-[#c8d0dc] mt-2 space-y-1">
                <li>• Name, email, or registration plate</li>
                <li>• Uploaded receipts & documents</li>
                <li>• Home location or private routes</li>
              </ul>
            </div>
          </div>

          <button
            onClick={() => setPeerOptIn(true)}
            className="mt-6 rounded-sm bg-accent hover:bg-accent-hover px-6 py-3 text-xs font-black uppercase tracking-[0.12em] text-accent-ink transition"
          >
            Opt In & View Benchmarks
          </button>
          <p className="text-[11px] text-[#9ca7b8] mt-3">
            You can opt out or pick specific vehicles anytime in <strong className="text-white">Garage → Privacy</strong>.
          </p>
        </div>
      )}

      {tab === "benchmarks" && state.peerOptIn && (
        <div className="space-y-4">
          <div className="panel p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#2a313d]">
              <div>
                <div className="spec-label">Owner Comparison</div>
                <h2 className="text-base font-bold text-white mt-0.5">
                  Your Vehicle vs Peer Average (n={benchmark.sampleSize.toLocaleString("en-IN")})
                </h2>
              </div>
              <span className="border border-accent-soft bg-accent-soft px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-accent telemetry-num">
                {mileageDelta >= 0 ? `+${mileageDelta}` : mileageDelta} km/L vs Avg
              </span>
            </div>

            <div className="grid gap-6 md:grid-cols-2 mt-5">
              <PeerMeter
                label="Combined Economy"
                youLabel={`${fuelStats.avgMileage || benchmark.avgMileageKmpl} km/L`}
                peerLabel={`${benchmark.avgMileageKmpl} km/L`}
                youValue={fuelStats.avgMileage || benchmark.avgMileageKmpl}
                peerValue={benchmark.avgMileageKmpl}
                maxValue={benchmark.top10MileageKmpl + 4}
                higherIsBetter
              />
              <PeerMeter
                label="Highway Economy"
                youLabel={`${fuelStats.highwayMileage || benchmark.highwayMileageKmpl} km/L`}
                peerLabel={`${benchmark.highwayMileageKmpl} km/L`}
                youValue={fuelStats.highwayMileage || benchmark.highwayMileageKmpl}
                peerValue={benchmark.highwayMileageKmpl}
                maxValue={benchmark.top10MileageKmpl + 6}
                higherIsBetter
              />
              <PeerMeter
                label="City Economy"
                youLabel={`${fuelStats.cityMileage || benchmark.cityMileageKmpl} km/L`}
                peerLabel={`${benchmark.cityMileageKmpl} km/L`}
                youValue={fuelStats.cityMileage || benchmark.cityMileageKmpl}
                peerValue={benchmark.cityMileageKmpl}
                maxValue={benchmark.top10MileageKmpl + 2}
                higherIsBetter
              />
              <PeerMeter
                label="Running Cost / km (lower = better)"
                youLabel={`₹${totalCostPerKm}`}
                peerLabel={`₹${benchmark.avgCostPerKmInr}`}
                youValue={totalCostPerKm}
                peerValue={benchmark.avgCostPerKmInr}
                maxValue={Math.max(totalCostPerKm, benchmark.avgCostPerKmInr) * 1.35}
                higherIsBetter={false}
              />
            </div>

            <div className="grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-[#2a313d]">
              <div className="panel-inset p-3.5">
                <div className="spec-label">1st Service Avg</div>
                <div className="text-lg font-bold text-white telemetry-num mt-1">
                  {formatInr(benchmark.firstServiceAvgInr)}
                </div>
              </div>
              <div className="panel-inset p-3.5">
                <div className="spec-label">2nd Service Avg</div>
                <div className="text-lg font-bold text-white telemetry-num mt-1">
                  {formatInr(benchmark.secondServiceAvgInr)}
                </div>
              </div>
              <div className="panel-inset p-3.5">
                <div className="spec-label">Annual Service Avg</div>
                <div className="text-lg font-bold text-white telemetry-num mt-1">
                  {formatInr(benchmark.avgAnnualServiceInr)}
                </div>
              </div>
            </div>
          </div>

          <div className="panel p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="spec-label">Reliability Reports</div>
                <h3 className="text-base font-bold text-white mt-0.5">
                  Most Reported Issues on {activeBike.model}
                </h3>
              </div>
              <button
                onClick={() => setTab("parts")}
                className="text-[11px] font-bold uppercase tracking-wider text-accent hover:underline"
              >
                See Fixes →
              </button>
            </div>
            <div className="space-y-3.5">
              {benchmark.commonIssues.map((issue) => (
                <div key={issue.title}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-white font-semibold">{issue.title}</span>
                    <span className="text-accent font-bold telemetry-num">
                      {issue.percentAffected}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-[#1e242e]">
                    <div
                      className="h-full bg-accent transition-colors duration-300"
                      style={{ width: `${issue.percentAffected}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "parts" && <AccessoriesView />}

      {tab === "workshops" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setWsFilter("compatible")}
                className={`rounded-sm px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${
                  wsFilter === "compatible"
                    ? "bg-white text-[#060708]"
                    : "border border-[#323a46] bg-[#12151a] text-[#9ca7b8] hover:text-white"
                }`}
              >
                For {activeBike.kind === "car" ? "Cars" : "Bikes"}
              </button>
              <button
                onClick={() => setWsFilter("all")}
                className={`rounded-sm px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${
                  wsFilter === "all"
                    ? "bg-white text-[#060708]"
                    : "border border-[#323a46] bg-[#12151a] text-[#9ca7b8] hover:text-white"
                }`}
              >
                All ({state.workshops.length})
              </button>
            </div>
            <button
              onClick={() => setShowAddWs(true)}
              className="flex items-center gap-1.5 rounded-sm bg-accent hover:bg-accent-hover px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-accent-ink"
            >
              <Plus className="h-3.5 w-3.5" /> Add Workshop
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {visibleWorkshops.map((ws) => (
              <div key={ws.id} className="panel p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="border border-[#3a4352] bg-[#0b0d11] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-200">
                          {ws.type}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {ws.verifiedBills} bills
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-white mt-2">{ws.name}</h3>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#9ca7b8] mt-0.5">
                        <MapPin className="h-3 w-3" /> {ws.area}, {ws.city}
                      </div>
                    </div>
                    <div className="panel-inset px-2.5 py-1.5 text-center shrink-0">
                      <div className="flex items-center gap-1 text-sm font-black text-accent telemetry-num">
                        <Star className="h-3.5 w-3.5 fill-accent" />
                        {ws.rating.toFixed(1)}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#c8d0dc] mt-3 leading-relaxed">
                    &ldquo;{ws.topNote}&rdquo;
                  </p>

                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {ws.specialties.map((sp) => (
                      <span
                        key={sp}
                        className="border border-[#2a313d] bg-[#0b0d11] px-2 py-0.5 text-[10px] font-semibold text-[#c8d0dc]"
                      >
                        {sp}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 border-t border-[#2a313d] mt-4 pt-3 text-xs">
                  <div>
                    <div className="spec-label">Avg Service Bill</div>
                    <div className="font-bold text-white telemetry-num mt-0.5">
                      {formatInr(ws.avgBillInr)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="spec-label">Turnaround</div>
                    <div className="font-semibold text-[#c8d0dc] mt-0.5 inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-accent" /> {ws.turnaround}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Workshop Modal */}
      {showAddWs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
          <div className="w-full max-w-md border border-[#455060] bg-[#12151a] p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#323a46]">
              <h2 className="text-sm font-black uppercase tracking-[0.12em] text-white">
                Add Workshop Review
              </h2>
              <button onClick={() => setShowAddWs(false)} className="p-1 text-[#9ca7b8] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddWorkshop} className="space-y-3">
              <div>
                <label className="spec-label block mb-1.5">Workshop Name</label>
                <input type="text" required value={wName} onChange={(e) => setWName(e.target.value)} placeholder="e.g. Torque Garage" className={inputCls} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="spec-label block mb-1.5">City</label>
                  <input type="text" value={wCity} onChange={(e) => setWCity(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="spec-label block mb-1.5">Area</label>
                  <input type="text" value={wArea} onChange={(e) => setWArea(e.target.value)} placeholder="e.g. Koramangala" className={inputCls} />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="spec-label block mb-1.5">Type</label>
                  <select value={wType} onChange={(e) => setWType(e.target.value as "Authorized" | "Independent")} className={inputCls}>
                    <option value="Independent">Independent</option>
                    <option value="Authorized">Authorized</option>
                  </select>
                </div>
                <div>
                  <label className="spec-label block mb-1.5">Avg Bill (₹)</label>
                  <input type="number" value={wAvgBill} onChange={(e) => setWAvgBill(e.target.value)} className={`${inputCls} telemetry-num`} />
                </div>
                <div>
                  <label className="spec-label block mb-1.5">Rating</label>
                  <input type="number" step="0.1" min="1" max="5" value={wRating} onChange={(e) => setWRating(e.target.value)} className={`${inputCls} telemetry-num`} />
                </div>
              </div>
              <div>
                <label className="spec-label block mb-1.5">Turnaround</label>
                <input type="text" value={wTurn} onChange={(e) => setWTurn(e.target.value)} placeholder="Same day / 1 day" className={inputCls} />
              </div>
              <div>
                <label className="spec-label block mb-1.5">Experience Note</label>
                <input type="text" value={wNote} onChange={(e) => setWNote(e.target.value)} placeholder="Honest pricing, clean work..." className={inputCls} />
              </div>
              <button type="submit" className="w-full rounded-sm bg-accent hover:bg-accent-hover py-2.5 text-xs font-bold uppercase tracking-widest text-accent-ink">
                Submit Workshop
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const inputCls =
  "w-full rounded-sm border border-[#323a46] bg-[#0b0d11] px-3 py-2 text-sm text-white focus:border-accent focus:outline-none";

function SwitchCard({
  active,
  onClick,
  icon: Icon,
  title,
  subtitle,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ElementType;
  title: string;
  subtitle: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center justify-center gap-3 rounded-sm border px-5 py-4 transition ${
        active
          ? "border-accent bg-accent text-accent-ink"
          : "border-[#3a4352] bg-[#12151a] text-white hover:border-accent"
      }`}
    >
      <Icon className="h-5 w-5 shrink-0" strokeWidth={2.4} />
      <div className="text-left leading-tight">
        <div className="text-xs sm:text-sm font-black uppercase tracking-[0.08em]">
          {title}
        </div>
        <div
          className={`text-[11px] mt-0.5 ${
            active ? "text-[#060708]/75 font-semibold" : "text-[#9ca7b8]"
          }`}
        >
          {subtitle}
        </div>
      </div>
    </button>
  );
}

function PeerMeter({
  label,
  youLabel,
  peerLabel,
  youValue,
  peerValue,
  maxValue,
  higherIsBetter,
}: {
  label: string;
  youLabel: string;
  peerLabel: string;
  youValue: number;
  peerValue: number;
  maxValue: number;
  higherIsBetter: boolean;
}) {
  const isBetter = higherIsBetter ? youValue >= peerValue : youValue <= peerValue;
  const youPct = Math.min(100, Math.max(6, (youValue / maxValue) * 100));
  const peerPct = Math.min(100, Math.max(6, (peerValue / maxValue) * 100));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-white">{label}</span>
        <span
          className={`text-[10px] font-bold uppercase tracking-wider ${
            isBetter ? "text-emerald-400" : "text-amber-400"
          }`}
        >
          {isBetter ? "Ahead" : "Below Avg"}
        </span>
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="w-10 text-[10px] font-bold uppercase text-accent">You</span>
          <div className="h-2.5 flex-1 bg-[#1e242e]">
            <div className="h-full bg-accent" style={{ width: `${youPct}%` }} />
          </div>
          <span className="w-16 text-right text-xs font-bold text-white telemetry-num">
            {youLabel}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-10 text-[10px] font-bold uppercase text-[#9ca7b8]">Avg</span>
          <div className="h-2.5 flex-1 bg-[#1e242e]">
            <div className="h-full bg-[#647084]" style={{ width: `${peerPct}%` }} />
          </div>
          <span className="w-16 text-right text-xs text-[#c8d0dc] telemetry-num">
            {peerLabel}
          </span>
        </div>
      </div>
    </div>
  );
}
