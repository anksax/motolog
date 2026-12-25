"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Bike as BikeIcon,
  Car,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useApp } from "@/lib/store";
import {
  ACCESSORY_PROBLEMS,
  getLivery,
  LIVERY_THEMES,
  VEHICLE_CATALOG,
} from "@/lib/seed-data";
import { LiveryId, VehicleKind, VehicleModelId } from "@/lib/types";
import { computeFuelStats, computeServiceStats, formatInr } from "@/lib/metrics";
import { exportBackupJson } from "@/lib/export";
import { DriveSyncPanel } from "./DriveSyncPanel";

export function GarageView() {
  const {
    state,
    activeBike,
    setActiveBikeId,
    updateVehicleLivery,
    addBike,
    deleteVehicle,
    importFullState,
    resetDemoData,
  } = useApp();

  const restoreInputRef = useRef<HTMLInputElement>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);

  async function handleRestoreFile(file: File | undefined) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const nextState = parsed?.state ?? parsed;
      if (!Array.isArray(nextState?.bikes) || nextState.bikes.length === 0) {
        throw new Error("Invalid backup format.");
      }
      importFullState(nextState);
      setBackupNotice(`Restored ${nextState.bikes.length} vehicles from backup.`);
    } catch (err) {
      setBackupNotice(err instanceof Error ? err.message : "Could not restore backup.");
    } finally {
      if (restoreInputRef.current) restoreInputRef.current.value = "";
      window.setTimeout(() => setBackupNotice(null), 4000);
    }
  }

  const [filterKind, setFilterKind] = useState<"all" | VehicleKind>("all");
  const [showAddModal, setShowAddModal] = useState(false);

  // Add vehicle modal state
  const [addMode, setAddMode] = useState<"preset" | "custom">("preset");
  const [kind, setKind] = useState<VehicleKind>("car");
  const [selectedModelId, setSelectedModelId] = useState<VehicleModelId>("thar-roxx");
  const [customBrand, setCustomBrand] = useState("");
  const [customModel, setCustomModel] = useState("");
  const [customEngine, setCustomEngine] = useState("");
  const [customTrans, setCustomTrans] = useState("6-spd MT");
  const [customFuel, setCustomFuel] = useState<"Petrol" | "Diesel" | "E20" | "CNG">("Petrol");
  const [customTank, setCustomTank] = useState("45");
  const [nickname, setNickname] = useState("");
  const [year, setYear] = useState("2025");
  const [odometer, setOdometer] = useState("1500");
  const [regNo, setRegNo] = useState("");
  const [color, setColor] = useState("Stealth Black");
  const [liveryId, setLiveryId] = useState<LiveryId>("amber");

  const accessoryPriceMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const group of ACCESSORY_PROBLEMS) {
      for (const opt of group.options) {
        map.set(opt.id, opt.priceInr);
      }
    }
    return map;
  }, []);

  const filteredVehicles = useMemo(
    () =>
      state.bikes.filter((v) =>
        filterKind === "all" ? true : v.kind === filterKind
      ),
    [state.bikes, filterKind]
  );

  const presetsForKind = useMemo(
    () => VEHICLE_CATALOG.filter((p) => p.kind === kind),
    [kind]
  );

  const totalAffiliateClicks = Object.values(state.affiliateClicks).reduce(
    (a, b) => a + b,
    0
  );

  function handleKindChange(next: VehicleKind) {
    setKind(next);
    const first = VEHICLE_CATALOG.find((p) => p.kind === next);
    if (first) {
      setSelectedModelId(first.modelId);
      setLiveryId(first.defaultLivery);
    }
    setCustomTank(next === "car" ? "45" : "15");
  }

  function handleAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (addMode === "preset") {
      const spec =
        VEHICLE_CATALOG.find((b) => b.modelId === selectedModelId) ??
        presetsForKind[0];
      addBike({
        kind: spec.kind,
        modelId: spec.modelId,
        brand: spec.brand,
        model: spec.model,
        nickname: nickname.trim() || spec.model.split(" ")[0],
        year: Number(year) || 2025,
        engineLabel: spec.engineLabel,
        fuelType: spec.fuelType,
        transmission: spec.transmission,
        tankCapacityL: spec.tankCapacityL,
        currentOdometerKm: Number(odometer) || 0,
        purchasePriceInr: spec.defaultPriceInr,
        color: color.trim() || "Factory Finish",
        liveryId,
        registrationNo: regNo.trim().toUpperCase() || "TEMP REG",
      });
    } else {
      if (!customBrand.trim() || !customModel.trim()) return;
      addBike({
        kind,
        modelId: kind === "car" ? "custom-car" : "custom-bike",
        brand: customBrand.trim(),
        model: customModel.trim(),
        nickname: nickname.trim() || customModel.trim().split(" ")[0],
        year: Number(year) || 2025,
        engineLabel: customEngine.trim() || (kind === "car" ? "2.0L" : "400 cc"),
        fuelType: customFuel,
        transmission: customTrans.trim() || "MT",
        tankCapacityL: Number(customTank) || (kind === "car" ? 45 : 15),
        currentOdometerKm: Number(odometer) || 0,
        purchasePriceInr: 0,
        color: color.trim() || "Custom",
        liveryId,
        registrationNo: regNo.trim().toUpperCase() || "CUSTOM",
      });
    }

    setNickname("");
    setRegNo("");
    setCustomBrand("");
    setCustomModel("");
    setCustomEngine("");
    setShowAddModal(false);
  }

  const bikeCount = state.bikes.filter((v) => v.kind === "bike").length;
  const carCount = state.bikes.filter((v) => v.kind === "car").length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#262b34]">
        <div>
          <div className="spec-label">Fleet Management</div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-1">
            Garage
          </h1>
          <p className="text-xs text-[#8a94a6] mt-1 telemetry-num">
            {bikeCount} motorcycles · {carCount} cars · click any vehicle to load its telemetry dash
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => resetDemoData()}
            className="flex items-center gap-1.5 rounded-sm border border-[#2f3642] bg-[#161a20] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-zinc-300 hover:bg-[#1f252e] transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 rounded-sm bg-accent hover:bg-accent-hover px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-accent-ink transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Bike / Car
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        {[
          { id: "all" as const, label: `All (${state.bikes.length})` },
          { id: "bike" as const, label: `Motorcycles (${bikeCount})` },
          { id: "car" as const, label: `Cars (${carCount})` },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilterKind(f.id)}
            className={`rounded-sm px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${
              filterKind === f.id
                ? "bg-accent text-accent-ink"
                : "border border-[#2a303b] bg-[#14171c] text-[#8a94a6] hover:text-white"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Fleet Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {filteredVehicles.map((veh) => {
          const isActive = veh.id === activeBike.id;
          const VIcon = veh.kind === "car" ? Car : BikeIcon;
          const livery = getLivery(veh.liveryId);
          const fuelStats = computeFuelStats(
            state.fuelLogs.filter((l) => l.bikeId === veh.id)
          );
          const srvStats = computeServiceStats(
            state.serviceLogs.filter((l) => l.bikeId === veh.id)
          );
          const modSpend = veh.installedAccessoryIds.reduce(
            (sum, id) => sum + (accessoryPriceMap.get(id) ?? 0),
            0
          );

          return (
            <div
              key={veh.id}
              onClick={() => setActiveBikeId(veh.id)}
              className={`cursor-pointer panel transition-colors ${
                isActive ? "border-accent" : "hover:border-[#39414f]"
              }`}
            >
              {/* Colored top strip */}
              <div className="h-[3px] w-full" style={{ backgroundColor: livery.hex }} />

              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 items-center justify-center border border-[#2d3440] bg-[#0e1115] shrink-0">
                      <VIcon className="h-5 w-5" style={{ color: livery.hex }} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="spec-label">
                          {veh.kind === "car" ? "Car" : "Bike"} · {veh.year}
                        </span>
                        {isActive && (
                          <span
                            className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider"
                            style={{ backgroundColor: livery.hex, color: livery.inkHex }}
                          >
                            Active
                          </span>
                        )}
                      </div>
                      <h2 className="text-lg font-black text-white mt-0.5 leading-tight">
                        {veh.brand} {veh.model}
                      </h2>
                      <div className="text-[11px] text-[#7c8594] telemetry-num mt-0.5">
                        {veh.engineLabel} · {veh.transmission} · {veh.fuelType}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="border border-[#2e3542] bg-[#0e1115] px-2 py-0.5 text-[10px] font-bold text-zinc-200 telemetry-num">
                      {veh.registrationNo}
                    </div>
                    {state.bikes.length > 1 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteVehicle(veh.id);
                        }}
                        className="mt-2 p-1 text-[#5c6575] hover:text-rose-400 transition"
                        title="Remove vehicle"
                      >
                        <Trash2 className="h-3.5 w-3.5 ml-auto" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Spec telemetry row */}
                <div className="mt-4 grid grid-cols-3 border border-[#222730] bg-[#0f1216]">
                  <div className="p-3 border-r border-[#222730]">
                    <div className="spec-label">Odometer</div>
                    <div className="text-sm font-bold text-white telemetry-num mt-0.5">
                      {veh.currentOdometerKm.toLocaleString("en-IN")} km
                    </div>
                  </div>
                  <div className="p-3 border-r border-[#222730]">
                    <div className="spec-label">Avg Economy</div>
                    <div className="text-sm font-bold telemetry-num mt-0.5" style={{ color: livery.hex }}>
                      {fuelStats.avgMileage > 0 ? `${fuelStats.avgMileage} km/L` : "—"}
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="spec-label">Total Logged</div>
                    <div className="text-sm font-bold text-white telemetry-num mt-0.5">
                      {formatInr(fuelStats.totalFuelSpend + srvStats.totalServiceSpend + modSpend)}
                    </div>
                  </div>
                </div>

                {/* Per-vehicle livery selector */}
                <div
                  className="mt-4 pt-3 border-t border-[#222730] flex items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="spec-label">Cluster Color</span>
                  <div className="flex items-center gap-1.5">
                    {LIVERY_THEMES.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => updateVehicleLivery(veh.id, t.id)}
                        title={t.name}
                        className={`h-4 w-4 rounded-[2px] border transition ${
                          veh.liveryId === t.id
                            ? "border-white scale-110"
                            : "border-black/60 opacity-60 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: t.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Google Account, Drive Sync & Peer Opt-In Privacy */}
      <DriveSyncPanel />

      {/* Data Backup & Restore + Affiliate Ledger */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className={`panel p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${state.personalMode ? "md:col-span-3" : "md:col-span-2"}`}>
          <div>
            <div className="spec-label">Local Backup & Portability</div>
            <div className="text-xs text-[#9aa3b2] mt-0.5">
              Export your entire fleet, logs, receipts, documents & routes as JSON, or restore a previous backup.
            </div>
            {backupNotice && (
              <div className="text-[11px] text-accent font-semibold mt-1">{backupNotice}</div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={restoreInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => handleRestoreFile(e.target.files?.[0])}
            />
            <button
              onClick={() => restoreInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-sm border border-[#2f3642] bg-[#161a20] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-zinc-200 hover:border-accent"
            >
              <Upload className="h-3.5 w-3.5" /> Restore
            </button>
            <button
              onClick={() => exportBackupJson(state)}
              className="flex items-center gap-1.5 rounded-sm bg-accent px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-accent-ink hover:bg-accent-hover"
            >
              <Download className="h-3.5 w-3.5" /> Backup JSON
            </button>
          </div>
        </div>

        {!state.personalMode && (
          <div className="panel p-4 flex items-center justify-between">
            <div>
              <div className="spec-label">Partner Referrals</div>
              <div className="text-[11px] text-[#9ca7b8] mt-0.5">Demo click count</div>
            </div>
            <div className="text-xl font-bold text-accent telemetry-num">
              {totalAffiliateClicks}
            </div>
          </div>
        )}
      </div>

      {/* Add Bike / Car Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg border border-[#323946] bg-[#14171c] p-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#262b34]">
              <h2 className="text-sm font-black uppercase tracking-[0.12em] text-white">
                Add Vehicle to Garage
              </h2>
              <button onClick={() => setShowAddModal(false)} className="p-1 text-[#7c8594] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4">
              {/* Type toggle */}
              <div className="grid grid-cols-2 gap-2">
                {(["bike", "car"] as VehicleKind[]).map((k) => {
                  const Icon = k === "car" ? Car : BikeIcon;
                  const active = kind === k;
                  return (
                    <button
                      type="button"
                      key={k}
                      onClick={() => handleKindChange(k)}
                      className={`flex items-center justify-center gap-2 py-2.5 text-xs font-bold uppercase tracking-wider border transition ${
                        active
                          ? "border-accent bg-accent-soft text-white"
                          : "border-[#2a303b] bg-[#0e1115] text-[#7c8594] hover:text-white"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {k === "car" ? "Car" : "Motorcycle"}
                    </button>
                  );
                })}
              </div>

              {/* Preset vs Custom */}
              <div className="flex items-center gap-2 border-b border-[#262b34] pb-2">
                <button
                  type="button"
                  onClick={() => setAddMode("preset")}
                  className={`text-[11px] font-bold uppercase tracking-wider pb-1 ${
                    addMode === "preset" ? "text-accent border-b-2 border-accent" : "text-[#6d7685]"
                  }`}
                >
                  From Catalog
                </button>
                <button
                  type="button"
                  onClick={() => setAddMode("custom")}
                  className={`text-[11px] font-bold uppercase tracking-wider pb-1 ml-3 ${
                    addMode === "custom" ? "text-accent border-b-2 border-accent" : "text-[#6d7685]"
                  }`}
                >
                  Custom {kind === "car" ? "Car" : "Bike"}
                </button>
              </div>

              {addMode === "preset" ? (
                <div>
                  <label className="spec-label block mb-1.5">Model</label>
                  <select
                    value={selectedModelId}
                    onChange={(e) => setSelectedModelId(e.target.value as VehicleModelId)}
                    className={inputCls}
                  >
                    {presetsForKind.map((p) => (
                      <option key={p.modelId} value={p.modelId}>
                        {p.brand} {p.model} ({p.engineLabel} · {p.fuelType})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="spec-label block mb-1.5">Make / Brand</label>
                      <input
                        type="text"
                        required
                        value={customBrand}
                        onChange={(e) => setCustomBrand(e.target.value)}
                        placeholder={kind === "car" ? "Skoda" : "Yamaha"}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="spec-label block mb-1.5">Model</label>
                      <input
                        type="text"
                        required
                        value={customModel}
                        onChange={(e) => setCustomModel(e.target.value)}
                        placeholder={kind === "car" ? "Octavia RS" : "MT-03"}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="spec-label block mb-1.5">Engine</label>
                      <input
                        type="text"
                        value={customEngine}
                        onChange={(e) => setCustomEngine(e.target.value)}
                        placeholder={kind === "car" ? "2.0L TSI" : "321 cc"}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="spec-label block mb-1.5">Fuel</label>
                      <select
                        value={customFuel}
                        onChange={(e) => setCustomFuel(e.target.value as typeof customFuel)}
                        className={inputCls}
                      >
                        <option value="Petrol">Petrol</option>
                        <option value="Diesel">Diesel</option>
                        <option value="E20">E20</option>
                        <option value="CNG">CNG</option>
                      </select>
                    </div>
                    <div>
                      <label className="spec-label block mb-1.5">Tank (L)</label>
                      <input
                        type="number"
                        value={customTank}
                        onChange={(e) => setCustomTank(e.target.value)}
                        className={`${inputCls} telemetry-num`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="spec-label block mb-1.5">Transmission</label>
                    <input
                      type="text"
                      value={customTrans}
                      onChange={(e) => setCustomTrans(e.target.value)}
                      placeholder="6-spd MT / 7-spd DSG"
                      className={inputCls}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="spec-label block mb-1.5">Nickname</label>
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="e.g. Daily / Touring"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="spec-label block mb-1.5">Year</label>
                  <input
                    type="number"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className={`${inputCls} telemetry-num`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="spec-label block mb-1.5">Odometer (km)</label>
                  <input
                    type="number"
                    value={odometer}
                    onChange={(e) => setOdometer(e.target.value)}
                    className={`${inputCls} telemetry-num`}
                  />
                </div>
                <div>
                  <label className="spec-label block mb-1.5">Reg. Number</label>
                  <input
                    type="text"
                    value={regNo}
                    onChange={(e) => setRegNo(e.target.value)}
                    placeholder="MH 02 AB 1234"
                    className={`${inputCls} uppercase telemetry-num`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <label className="spec-label block mb-1.5">Paint / Trim</label>
                  <input
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="spec-label block mb-1.5">Cluster Color</label>
                  <div className="flex items-center gap-2 h-[38px]">
                    {LIVERY_THEMES.map((t) => (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() => setLiveryId(t.id)}
                        className={`h-6 w-6 rounded-[2px] border transition ${
                          liveryId === t.id ? "border-white scale-110" : "border-black/60 opacity-60"
                        }`}
                        style={{ backgroundColor: t.hex }}
                        title={t.name}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-sm bg-accent hover:bg-accent-hover py-2.5 text-xs font-bold uppercase tracking-widest text-accent-ink transition-colors"
              >
                Add to Fleet
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const inputCls =
  "w-full rounded-sm border border-[#2f3642] bg-[#0c0f13] px-3 py-2 text-sm text-white focus:border-accent focus:outline-none";
