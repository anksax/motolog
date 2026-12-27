"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Bike as BikeIcon,
  Car,
  Check,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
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
import { ProfileCard } from "./ProfileCard";
import { Field, FilterChip, inputCls, Modal, StatusPill } from "./ui";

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

  const fleetTotals = useMemo(() => {
    const totalOdo = state.bikes.reduce((a, b) => a + b.currentOdometerKm, 0);
    const totalFuel = state.fuelLogs.reduce((a, b) => a + b.totalCost, 0);
    const totalSrv = state.serviceLogs.reduce((a, b) => a + b.totalCost, 0);
    return { totalOdo, totalSpend: totalFuel + totalSrv };
  }, [state.bikes, state.fuelLogs, state.serviceLogs]);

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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="spec-label">Fleet Showroom</div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
            Garage
          </h1>
          <p className="text-xs text-zinc-400 mt-1 telemetry-num">
            {bikeCount} motorcycles · {carCount} cars · {fleetTotals.totalOdo.toLocaleString("en-IN")} km combined · {formatInr(fleetTotals.totalSpend)} logged
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => resetDemoData()} className="btn-secondary px-3.5 py-2.5">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button onClick={() => setShowAddModal(true)} className="btn-brand px-4 py-2.5">
            <Plus className="h-3.5 w-3.5" />
            Add Vehicle
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-1.5">
        <FilterChip active={filterKind === "all"} onClick={() => setFilterKind("all")}>
          All ({state.bikes.length})
        </FilterChip>
        <FilterChip active={filterKind === "bike"} onClick={() => setFilterKind("bike")}>
          Motorcycles ({bikeCount})
        </FilterChip>
        <FilterChip active={filterKind === "car"} onClick={() => setFilterKind("car")}>
          Cars ({carCount})
        </FilterChip>
      </div>

      {/* Fleet Showroom Cards */}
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
              className="cursor-pointer panel-interactive overflow-hidden"
              style={{
                borderColor: isActive ? `${livery.hex}88` : undefined,
              }}
            >
              <div className="h-[3px] w-full" style={{ backgroundColor: livery.hex }} />
              <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/12 shrink-0"
                    style={{
                      backgroundColor: `${livery.hex}20`,
                      color: livery.hex,
                    }}
                  >
                    <VIcon className="h-6 w-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="spec-label">
                        {veh.kind === "car" ? "Car" : "Bike"} · {veh.year}
                      </span>
                      {isActive && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                          style={{ backgroundColor: livery.hex, color: livery.inkHex }}
                        >
                          <Check className="h-2.5 w-2.5" strokeWidth={3} /> Active
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-lg font-bold text-white mt-1 leading-tight truncate">
                      {veh.brand} {veh.model}
                    </h2>
                    <div className="text-[11px] text-zinc-400 telemetry-num mt-0.5">
                      {veh.engineLabel} · {veh.transmission} · {veh.fuelType}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2 shrink-0">
                  <span className="reg-plate text-[10px]">{veh.registrationNo}</span>
                  {state.bikes.length > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteVehicle(veh.id);
                      }}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                      title="Remove vehicle"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2.5">
                <div className="panel-inset p-3">
                  <div className="spec-label">Odometer</div>
                  <div className="text-sm font-bold text-white telemetry-num mt-1">
                    {veh.currentOdometerKm.toLocaleString("en-IN")}
                    <span className="text-[10px] font-normal text-zinc-500 ml-0.5">km</span>
                  </div>
                </div>
                <div className="panel-inset p-3">
                  <div className="spec-label">Economy</div>
                  <div className="text-sm font-bold telemetry-num mt-1" style={{ color: livery.hex }}>
                    {fuelStats.avgMileage > 0 ? `${fuelStats.avgMileage}` : "—"}
                    {fuelStats.avgMileage > 0 && (
                      <span className="text-[10px] font-normal text-zinc-500 ml-0.5">km/L</span>
                    )}
                  </div>
                </div>
                <div className="panel-inset p-3">
                  <div className="spec-label">Logged</div>
                  <div className="text-sm font-bold text-white telemetry-num mt-1">
                    {formatInr(fuelStats.totalFuelSpend + srvStats.totalServiceSpend + modSpend)}
                  </div>
                </div>
              </div>

              <div
                className="mt-4 pt-3.5 border-t border-white/[0.07] flex items-center justify-between gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="spec-label">Livery Accent</span>
                <div className="flex items-center gap-2">
                  {LIVERY_THEMES.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => updateVehicleLivery(veh.id, t.id)}
                      title={t.name}
                      className={`h-4.5 w-4.5 rounded-full transition-all ${
                        veh.liveryId === t.id
                          ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#0f131b]"
                          : "opacity-45 hover:opacity-100"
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

      {/* Owner Profile & Overview Tag */}
      <ProfileCard />

      {/* Google Account, Drive Sync & Privacy */}
      <DriveSyncPanel />

      {/* Backup & Partner Clicks */}
      <div className="grid gap-4 md:grid-cols-3">
        <div
          className={`panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            state.personalMode ? "md:col-span-3" : "md:col-span-2"
          }`}
        >
          <div>
            <div className="spec-label">Local Backup & Portability</div>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Export your complete fleet, fuel logs, bills, documents & routes as JSON, or restore a previous backup.
            </p>
            {backupNotice && (
              <div className="mt-2">
                <StatusPill tone="brand">{backupNotice}</StatusPill>
              </div>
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
            <button onClick={() => restoreInputRef.current?.click()} className="btn-secondary px-3.5 py-2.5">
              <Upload className="h-3.5 w-3.5" /> Restore
            </button>
            <button onClick={() => exportBackupJson(state)} className="btn-brand px-3.5 py-2.5">
              <Download className="h-3.5 w-3.5" /> Backup JSON
            </button>
          </div>
        </div>

        {!state.personalMode && (
          <div className="panel p-5 flex items-center justify-between">
            <div>
              <div className="spec-label">Partner Referrals</div>
              <div className="text-xs text-zinc-400 mt-1">Tracked locally</div>
            </div>
            <div className="text-2xl font-bold text-brand telemetry-num">
              {totalAffiliateClicks}
            </div>
          </div>
        )}
      </div>

      {/* Add Vehicle Modal */}
      {showAddModal && (
        <Modal
          title="Add Vehicle to Garage"
          subtitle="Pick from the catalog or add any custom build"
          onClose={() => setShowAddModal(false)}
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleAddSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              {(["bike", "car"] as VehicleKind[]).map((k) => {
                const Icon = k === "car" ? Car : BikeIcon;
                const active = kind === k;
                return (
                  <button
                    type="button"
                    key={k}
                    onClick={() => handleKindChange(k)}
                    className={`flex items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold border transition ${
                      active
                        ? "border-brand-soft bg-brand-soft text-white"
                        : "border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {k === "car" ? "Car" : "Motorcycle"}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 rounded-xl bg-white/[0.03] border border-white/[0.07] p-1">
              {(["preset", "custom"] as const).map((m) => (
                <button
                  type="button"
                  key={m}
                  onClick={() => setAddMode(m)}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    addMode === m ? "bg-white/[0.1] text-white" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {m === "preset" ? "From Catalog" : `Custom ${kind === "car" ? "Car" : "Bike"}`}
                </button>
              ))}
            </div>

            {addMode === "preset" ? (
              <Field label="Model">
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
              </Field>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Make / Brand">
                    <input type="text" required value={customBrand} onChange={(e) => setCustomBrand(e.target.value)} placeholder={kind === "car" ? "Skoda" : "Yamaha"} className={inputCls} />
                  </Field>
                  <Field label="Model">
                    <input type="text" required value={customModel} onChange={(e) => setCustomModel(e.target.value)} placeholder={kind === "car" ? "Octavia RS" : "MT-03"} className={inputCls} />
                  </Field>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <Field label="Engine">
                    <input type="text" value={customEngine} onChange={(e) => setCustomEngine(e.target.value)} placeholder={kind === "car" ? "2.0L TSI" : "321 cc"} className={inputCls} />
                  </Field>
                  <Field label="Fuel">
                    <select value={customFuel} onChange={(e) => setCustomFuel(e.target.value as typeof customFuel)} className={inputCls}>
                      <option value="Petrol">Petrol</option>
                      <option value="Diesel">Diesel</option>
                      <option value="E20">E20</option>
                      <option value="CNG">CNG</option>
                    </select>
                  </Field>
                  <Field label="Tank (L)">
                    <input type="number" value={customTank} onChange={(e) => setCustomTank(e.target.value)} className={`${inputCls} telemetry-num`} />
                  </Field>
                </div>
                <Field label="Transmission">
                  <input type="text" value={customTrans} onChange={(e) => setCustomTrans(e.target.value)} placeholder="6-spd MT / 7-spd DSG" className={inputCls} />
                </Field>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="Nickname">
                <input type="text" value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="Daily / Touring" className={inputCls} />
              </Field>
              <Field label="Year">
                <input type="number" value={year} onChange={(e) => setYear(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Odometer (km)">
                <input type="number" value={odometer} onChange={(e) => setOdometer(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
              <Field label="Reg. Number">
                <input type="text" value={regNo} onChange={(e) => setRegNo(e.target.value)} placeholder="MH 02 AB 1234" className={`${inputCls} uppercase telemetry-num`} />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3 items-end">
              <Field label="Paint / Trim">
                <input type="text" value={color} onChange={(e) => setColor(e.target.value)} className={inputCls} />
              </Field>
              <div>
                <label className="spec-label block mb-1.5">Cluster Color</label>
                <div className="flex items-center gap-2.5 h-[42px] px-1">
                  {LIVERY_THEMES.map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => setLiveryId(t.id)}
                      className={`h-6 w-6 rounded-full transition-all ${
                        liveryId === t.id
                          ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#11151d]"
                          : "opacity-50 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: t.hex }}
                      title={t.name}
                    />
                  ))}
                </div>
              </div>
            </div>

            <button type="submit" className="btn-brand w-full py-3 mt-1">
              Add to Fleet
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
