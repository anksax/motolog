"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Clock,
  MapPin,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Users,
  Wrench,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { COMMUNITY_BENCHMARKS } from "@/lib/seed-data";
import { computeFuelStats, computeServiceStats, formatInr } from "@/lib/metrics";
import { AccessoriesView } from "./AccessoriesView";
import { Field, FilterChip, inputCls, Modal, StatusPill } from "./ui";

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
    <div className="space-y-6">
      <div className="text-center max-w-2xl mx-auto">
        <div className="spec-label inline-flex items-center justify-center gap-1.5">
          <Users className="h-3.5 w-3.5 text-brand" />
          Same-Platform Network
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1.5">
          {activeBike.brand} {activeBike.model}
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1.5">
          Compare numbers against {benchmark.sampleSize.toLocaleString("en-IN")} owners, explore proven fixes, and discover bill-backed workshops.
        </p>
      </div>

      {/* 3-Way Elevated Switcher */}
      <div className="max-w-3xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-3">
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
          subtitle="Fixes, tiers & reviews"
        />
        <SwitchCard
          active={tab === "workshops"}
          onClick={() => setTab("workshops")}
          icon={Wrench}
          title="Workshops"
          subtitle="Verified bills & ratings"
        />
      </div>

      {tab === "benchmarks" && !state.peerOptIn && (
        <div className="max-w-2xl mx-auto panel-hero p-6 sm:p-9 text-center animate-view-in">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-brand-soft bg-brand-soft text-brand shadow-brand">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <div className="mt-4">
            <StatusPill tone="brand">Strictly Opt-In</StatusPill>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white mt-3">
            Enable Peer Benchmarks
          </h2>
          <p className="text-sm text-zinc-400 mt-2 leading-relaxed max-w-lg mx-auto">
            MotoLog keeps all data private on your device and Google Drive by default. Opt in to compare your {activeBike.model}&apos;s economy and costs against anonymized owners.
          </p>

          <div className="grid sm:grid-cols-2 gap-3 text-left mt-6">
            <div className="panel-inset p-4">
              <div className="spec-label text-emerald-400">Shared (Anonymized)</div>
              <ul className="text-xs text-zinc-300 mt-2.5 space-y-1.5">
                <li>• Vehicle model & year</li>
                <li>• Fuel economy (km/L) & fuel grade</li>
                <li>• Service bill totals by category</li>
              </ul>
            </div>
            <div className="panel-inset p-4">
              <div className="spec-label text-rose-400">Never Shared</div>
              <ul className="text-xs text-zinc-300 mt-2.5 space-y-1.5">
                <li>• Name, email, or registration plate</li>
                <li>• Uploaded receipts & documents</li>
                <li>• Home location or private routes</li>
              </ul>
            </div>
          </div>

          <button onClick={() => setPeerOptIn(true)} className="btn-brand mt-6 px-7 py-3 text-xs">
            Opt In & View Benchmarks
            <ArrowRight className="h-4 w-4" />
          </button>
          <p className="text-[11px] text-zinc-500 mt-3">
            Manage or opt out anytime in <strong className="text-zinc-300">Garage → Privacy</strong>.
          </p>
        </div>
      )}

      {tab === "benchmarks" && state.peerOptIn && (
        <div className="space-y-4 animate-view-in">
          <div className="panel p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.07]">
              <div>
                <div className="spec-label">Owner Comparison</div>
                <h2 className="font-display text-base font-bold text-white mt-0.5">
                  Your Vehicle vs Peer Average{" "}
                  <span className="text-zinc-500 text-xs font-normal">
                    (n={benchmark.sampleSize.toLocaleString("en-IN")})
                  </span>
                </h2>
              </div>
              <StatusPill tone={mileageDelta >= 0 ? "good" : "warn"}>
                {mileageDelta >= 0 ? `+${mileageDelta}` : mileageDelta} km/L vs Avg
              </StatusPill>
            </div>

            <div className="grid gap-4 md:grid-cols-2 mt-5">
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
                label="Running Cost / km (lower is better)"
                youLabel={`₹${totalCostPerKm}`}
                peerLabel={`₹${benchmark.avgCostPerKmInr}`}
                youValue={totalCostPerKm}
                peerValue={benchmark.avgCostPerKmInr}
                maxValue={Math.max(totalCostPerKm, benchmark.avgCostPerKmInr) * 1.35}
                higherIsBetter={false}
              />
            </div>

            <div className="grid grid-cols-3 gap-3 mt-5 pt-5 border-t border-white/[0.07]">
              <div className="panel-inset p-4">
                <div className="spec-label">1st Service</div>
                <div className="text-lg font-bold text-white telemetry-num mt-1">
                  {formatInr(benchmark.firstServiceAvgInr)}
                </div>
              </div>
              <div className="panel-inset p-4">
                <div className="spec-label">2nd Service</div>
                <div className="text-lg font-bold text-white telemetry-num mt-1">
                  {formatInr(benchmark.secondServiceAvgInr)}
                </div>
              </div>
              <div className="panel-inset p-4">
                <div className="spec-label">Annual Avg</div>
                <div className="text-lg font-bold text-white telemetry-num mt-1">
                  {formatInr(benchmark.avgAnnualServiceInr)}
                </div>
              </div>
            </div>
          </div>

          <div className="panel p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="spec-label">Reliability Reports</div>
                <h3 className="font-display text-base font-bold text-white mt-0.5">
                  Most Reported Issues on {activeBike.model}
                </h3>
              </div>
              <button
                onClick={() => setTab("parts")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
              >
                See fixes <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-4">
              {benchmark.commonIssues.map((issue) => (
                <div key={issue.title}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-zinc-100 font-medium">{issue.title}</span>
                    <span className="text-brand font-bold telemetry-num">
                      {issue.percentAffected}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand transition-all duration-500"
                      style={{ width: `${issue.percentAffected}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "parts" && (
        <div className="animate-view-in">
          <AccessoriesView />
        </div>
      )}

      {tab === "workshops" && (
        <div className="space-y-4 animate-view-in">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <FilterChip active={wsFilter === "compatible"} onClick={() => setWsFilter("compatible")}>
                For {activeBike.kind === "car" ? "Cars" : "Bikes"}
              </FilterChip>
              <FilterChip active={wsFilter === "all"} onClick={() => setWsFilter("all")}>
                All ({state.workshops.length})
              </FilterChip>
            </div>
            <button onClick={() => setShowAddWs(true)} className="btn-brand px-4 py-2">
              <Plus className="h-3.5 w-3.5" /> Add Workshop
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {visibleWorkshops.map((ws) => (
              <div key={ws.id} className="panel-interactive p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <StatusPill tone="neutral">{ws.type}</StatusPill>
                        <StatusPill tone="good">
                          <ShieldCheck className="h-3 w-3" />
                          {ws.verifiedBills} bills
                        </StatusPill>
                      </div>
                      <h3 className="font-display text-base font-bold text-white mt-2.5">
                        {ws.name}
                      </h3>
                      <div className="flex items-center gap-1.5 text-xs text-zinc-400 mt-0.5">
                        <MapPin className="h-3 w-3 text-zinc-500" /> {ws.area}, {ws.city}
                      </div>
                    </div>
                    <div className="panel-inset px-3 py-1.5 flex items-center gap-1 shrink-0">
                      <Star className="h-3.5 w-3.5 fill-brand text-brand" />
                      <span className="text-sm font-bold text-white telemetry-num">
                        {ws.rating.toFixed(1)}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-300 mt-3.5 leading-relaxed">
                    &ldquo;{ws.topNote}&rdquo;
                  </p>

                  <div className="flex flex-wrap gap-1.5 mt-3.5">
                    {ws.specialties.map((sp) => (
                      <span
                        key={sp}
                        className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[10px] font-medium text-zinc-300"
                      >
                        {sp}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 mt-4 pt-4 border-t border-white/[0.06] text-xs">
                  <div>
                    <div className="spec-label">Avg Service Bill</div>
                    <div className="font-bold text-white telemetry-num mt-0.5 text-sm">
                      {formatInr(ws.avgBillInr)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="spec-label">Turnaround</div>
                    <div className="font-medium text-zinc-200 mt-0.5 inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-brand" /> {ws.turnaround}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showAddWs && (
        <Modal
          title="Add Workshop Review"
          subtitle="Help owners find trustworthy mechanics"
          onClose={() => setShowAddWs(false)}
        >
          <form onSubmit={handleAddWorkshop} className="space-y-3.5">
            <Field label="Workshop Name">
              <input type="text" required value={wName} onChange={(e) => setWName(e.target.value)} placeholder="e.g. Torque Garage" className={inputCls} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="City">
                <input type="text" value={wCity} onChange={(e) => setWCity(e.target.value)} className={inputCls} />
              </Field>
              <Field label="Area">
                <input type="text" value={wArea} onChange={(e) => setWArea(e.target.value)} placeholder="e.g. Koramangala" className={inputCls} />
              </Field>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <Field label="Type">
                <select value={wType} onChange={(e) => setWType(e.target.value as "Authorized" | "Independent")} className={inputCls}>
                  <option value="Independent">Independent</option>
                  <option value="Authorized">Authorized</option>
                </select>
              </Field>
              <Field label="Avg Bill (₹)">
                <input type="number" value={wAvgBill} onChange={(e) => setWAvgBill(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
              <Field label="Rating">
                <input type="number" step="0.1" min="1" max="5" value={wRating} onChange={(e) => setWRating(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
            </div>
            <Field label="Turnaround">
              <input type="text" value={wTurn} onChange={(e) => setWTurn(e.target.value)} placeholder="Same day / 1 day" className={inputCls} />
            </Field>
            <Field label="Experience Note">
              <input type="text" value={wNote} onChange={(e) => setWNote(e.target.value)} placeholder="Honest pricing, clean work..." className={inputCls} />
            </Field>
            <button type="submit" className="btn-brand w-full py-3 mt-1">
              Submit Workshop
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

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
      className={`flex items-center gap-3.5 rounded-2xl border px-4 py-4 text-left transition-all ${
        active
          ? "border-brand-soft bg-brand text-brand-ink shadow-brand"
          : "panel text-white hover:border-white/18"
      }`}
    >
      <div
        className={`flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${
          active ? "bg-black/20" : "bg-brand-soft text-brand"
        }`}
      >
        <Icon className="h-5 w-5" strokeWidth={2.2} />
      </div>
      <div className="leading-tight min-w-0">
        <div className="font-display text-sm font-bold truncate">{title}</div>
        <div
          className={`text-[11px] mt-0.5 truncate ${
            active ? "opacity-75 font-medium" : "text-zinc-400"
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
    <div className="panel-inset p-4 space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-white">{label}</span>
        <StatusPill tone={isBetter ? "good" : "warn"}>
          {isBetter ? "Ahead" : "Below Avg"}
        </StatusPill>
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <span className="w-8 text-[10px] font-bold uppercase text-accent">You</span>
          <div className="h-2.5 flex-1 rounded-full bg-white/[0.06] overflow-hidden">
            <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${youPct}%` }} />
          </div>
          <span className="w-16 text-right text-xs font-bold text-white telemetry-num">
            {youLabel}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="w-8 text-[10px] font-semibold uppercase text-zinc-500">Avg</span>
          <div className="h-2.5 flex-1 rounded-full bg-white/[0.06] overflow-hidden">
            <div className="h-full rounded-full bg-zinc-500/70 transition-all duration-500" style={{ width: `${peerPct}%` }} />
          </div>
          <span className="w-16 text-right text-xs text-zinc-400 telemetry-num">
            {peerLabel}
          </span>
        </div>
      </div>
    </div>
  );
}
