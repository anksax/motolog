"use client";

import React, { useState } from "react";
import {
  Bell,
  Bike as BikeIcon,
  Car,
  Check,
  ChevronDown,
  FileText,
  Fuel,
  Gauge,
  Map as MapIcon,
  MessageSquare,
  Palette,
  Plus,
  Route as RouteIcon,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { getLivery, LIVERY_THEMES } from "@/lib/seed-data";

export type AppTab = "tracker" | "routes" | "garage" | "peers" | "community";
export type QuickActionKind = "fuel" | "service" | "reminder" | "document" | "route";

interface AppShellProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onQuickAction: (action: QuickActionKind) => void;
  children: React.ReactNode;
}

const SOLO_NAV: { id: AppTab; label: string; icon: React.ElementType }[] = [
  { id: "tracker", label: "Logbook", icon: Gauge },
  { id: "routes", label: "Routes", icon: MapIcon },
  { id: "garage", label: "Garage", icon: Wrench },
];

const SHARED_NAV: { id: AppTab; label: string; icon: React.ElementType }[] = [
  { id: "peers", label: "Peers", icon: Users },
  { id: "community", label: "Community", icon: MessageSquare },
];

const MOBILE_LEFT: { id: AppTab; label: string; icon: React.ElementType }[] = [
  { id: "tracker", label: "Solo", icon: Gauge },
  { id: "routes", label: "Routes", icon: MapIcon },
];

const MOBILE_RIGHT: { id: AppTab; label: string; icon: React.ElementType }[] = [
  { id: "peers", label: "Peers", icon: Users },
  { id: "community", label: "Club", icon: MessageSquare },
];

const QUICK_ACTIONS: {
  id: QuickActionKind;
  title: string;
  desc: string;
  icon: React.ElementType;
}[] = [
  { id: "fuel", title: "Fuel Fill-up", desc: "Odometer, litres & receipt", icon: Fuel },
  { id: "service", title: "Service / Repair", desc: "Work order, bill & parts", icon: Wrench },
  { id: "document", title: "Document", desc: "Insurance, RC, PUC, license", icon: FileText },
  { id: "reminder", title: "Service Alert", desc: "Schedule by km or date", icon: Bell },
  { id: "route", title: "Log Run / Ride", desc: "Distance, time & top speed", icon: RouteIcon },
];

export function AppShell({
  activeTab,
  onTabChange,
  onQuickAction,
  children,
}: AppShellProps) {
  const {
    state,
    activeBike,
    activeLivery,
    setActiveBikeId,
    setGlobalLivery,
    setSyncLiveryWithVehicle,
  } = useApp();

  const [vehicleMenuOpen, setVehicleMenuOpen] = useState(false);
  const [liveryMenuOpen, setLiveryMenuOpen] = useState(false);
  const [desktopLogMenuOpen, setDesktopLogMenuOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const ActiveIcon = activeBike.kind === "car" ? Car : BikeIcon;

  function triggerQuick(action: QuickActionKind) {
    setDesktopLogMenuOpen(false);
    setMobileSheetOpen(false);
    onQuickAction(action);
  }

  return (
    <div className="min-h-screen flex flex-col chassis-grid">
      {/* Top motorsport accent hairline */}
      <div className="accent-rule sticky top-0 z-50 w-full transition-colors duration-300" />

      {/* High-Contrast Matte Cockpit Header */}
      <header className="sticky top-[3px] z-40 border-b border-[#323a46] bg-[#0d1014]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Wordmark */}
          <button
            onClick={() => onTabChange("tracker")}
            className="flex items-center gap-2.5 shrink-0"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-accent text-accent-ink transition-colors duration-300">
              <Gauge className="h-4.5 w-4.5" strokeWidth={2.5} />
            </div>
            <div className="text-left leading-none">
              <span className="block text-[15px] font-black tracking-[0.06em] uppercase text-white">
                Moto<span className="text-accent transition-colors duration-300">Log</span>
              </span>
              <span className="hidden sm:block text-[9px] font-bold uppercase tracking-[0.2em] text-[#9ca7b8] mt-0.5">
                Garage Telemetry
              </span>
            </div>
          </button>

          {/* Desktop Navigation: Solo group | Peers & Community group */}
          <nav className="hidden md:flex items-center h-full gap-1">
            {SOLO_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={`relative h-full flex items-center gap-1.5 px-3.5 text-[11px] font-bold uppercase tracking-[0.1em] transition-colors ${
                    isActive ? "text-white" : "text-[#9ca7b8] hover:text-white"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${isActive ? "text-accent" : ""}`} />
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute bottom-0 inset-x-0 h-[3px] bg-accent transition-colors duration-300" />
                  )}
                </button>
              );
            })}

            <span className="h-6 w-[1px] bg-[#323a46] mx-2" aria-hidden="true" />

            {SHARED_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={`relative h-full flex items-center gap-1.5 px-3.5 text-[11px] font-bold uppercase tracking-[0.1em] transition-colors ${
                    isActive ? "text-white" : "text-[#9ca7b8] hover:text-white"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${isActive ? "text-accent" : ""}`} />
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute bottom-0 inset-x-0 h-[3px] bg-accent transition-colors duration-300" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Subtle Desktop Log + Livery + Vehicle Switcher */}
          <div className="flex items-center gap-2">
            {/* Subtle Desktop Quick Entry Dropdown */}
            <div className="relative hidden md:block">
              <button
                onClick={() => {
                  setDesktopLogMenuOpen((v) => !v);
                  setLiveryMenuOpen(false);
                  setVehicleMenuOpen(false);
                }}
                className="flex h-9 items-center gap-1.5 rounded-sm border border-[#3a4352] bg-[#161a22] px-3 text-[11px] font-bold uppercase tracking-[0.08em] text-[#e2e8f0] hover:text-white hover:border-accent transition"
                title="Add fuel, service, document, alert, or run"
              >
                <Plus className="h-3.5 w-3.5 text-accent" />
                <span>Log</span>
              </button>

              {desktopLogMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setDesktopLogMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-56 z-50 border border-[#455060] bg-[#12151a] p-1.5 shadow-2xl">
                    <div className="spec-label px-2.5 py-1">
                      Quick Entry · {activeBike.model}
                    </div>
                    <div className="mt-0.5 space-y-0.5">
                      {QUICK_ACTIONS.map((act) => {
                        const Icon = act.icon;
                        return (
                          <button
                            key={act.id}
                            onClick={() => triggerQuick(act.id)}
                            className="w-full flex items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-xs text-zinc-100 hover:bg-[#1e242e] transition"
                          >
                            <Icon className="h-3.5 w-3.5 text-accent shrink-0" />
                            <div className="leading-tight">
                              <div className="font-bold text-white">{act.title}</div>
                              <div className="text-[10px] text-[#9ca7b8]">{act.desc}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Livery Swatch Switcher */}
            <div className="relative">
              <button
                onClick={() => {
                  setLiveryMenuOpen((v) => !v);
                  setVehicleMenuOpen(false);
                  setDesktopLogMenuOpen(false);
                }}
                className="flex h-9 items-center gap-2 rounded-sm border border-[#3a4352] bg-[#161a22] px-2.5 text-xs font-medium text-zinc-200 hover:border-[#556173] transition"
                title="Change dashboard accent color"
              >
                <span
                  className="h-3 w-3 rounded-[2px] border border-black/50"
                  style={{ backgroundColor: activeLivery.hex }}
                />
                <Palette className="h-3.5 w-3.5 text-[#c8d0dc] hidden sm:block" />
              </button>

              {liveryMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setLiveryMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-56 z-50 border border-[#455060] bg-[#12151a] p-2 shadow-2xl">
                    <div className="spec-label px-2 py-1">Accent Livery</div>
                    <div className="mt-1 space-y-1">
                      {LIVERY_THEMES.map((theme) => {
                        const selected =
                          !state.syncLiveryWithVehicle &&
                          state.globalLiveryId === theme.id;
                        return (
                          <button
                            key={theme.id}
                            onClick={() => {
                              setGlobalLivery(theme.id);
                              setLiveryMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-2 py-1.5 text-xs transition rounded-sm ${
                              selected
                                ? "bg-[#222936] text-white font-bold"
                                : "text-[#c8d0dc] hover:bg-[#1a1f27]"
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <span
                                className="h-3 w-3 rounded-[2px]"
                                style={{ backgroundColor: theme.hex }}
                              />
                              {theme.name}
                            </span>
                            {selected && <Check className="h-3.5 w-3.5 text-accent" />}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-2 pt-2 border-t border-[#323a46]">
                      <button
                        onClick={() => {
                          setSyncLiveryWithVehicle(!state.syncLiveryWithVehicle);
                          setLiveryMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-2 py-1.5 text-[11px] font-semibold text-[#e2e8f0] hover:bg-[#1a1f27] rounded-sm"
                      >
                        <span>Sync to vehicle color</span>
                        <span
                          className={`text-[10px] font-black uppercase tracking-wider ${
                            state.syncLiveryWithVehicle ? "text-accent" : "text-[#9ca7b8]"
                          }`}
                        >
                          {state.syncLiveryWithVehicle ? "ON" : "OFF"}
                        </span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Vehicle Switcher */}
            <div className="relative">
              <button
                onClick={() => {
                  setVehicleMenuOpen((v) => !v);
                  setLiveryMenuOpen(false);
                  setDesktopLogMenuOpen(false);
                }}
                className="flex h-9 items-center gap-2.5 rounded-sm border border-[#3a4352] bg-[#161a22] px-2.5 sm:px-3 text-left transition hover:border-accent"
              >
                <ActiveIcon
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: getLivery(activeBike.liveryId).hex }}
                />
                <div className="leading-none">
                  <div className="text-xs font-bold text-white max-w-[100px] sm:max-w-[160px] truncate">
                    {activeBike.model}
                  </div>
                  <div className="text-[10px] text-[#9ca7b8] telemetry-num mt-0.5">
                    {activeBike.currentOdometerKm.toLocaleString("en-IN")} km
                  </div>
                </div>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#9ca7b8] transition-transform ${
                    vehicleMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {vehicleMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setVehicleMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-72 z-50 border border-[#455060] bg-[#12151a] p-1.5 shadow-2xl">
                    <div className="spec-label px-2.5 py-1.5 flex items-center justify-between">
                      <span>Fleet</span>
                      <span className="telemetry-num">{state.bikes.length} vehicles</span>
                    </div>
                    <div className="space-y-0.5">
                      {state.bikes.map((veh) => {
                        const selected = veh.id === activeBike.id;
                        const VIcon = veh.kind === "car" ? Car : BikeIcon;
                        const liveryHex = getLivery(veh.liveryId).hex;
                        return (
                          <button
                            key={veh.id}
                            onClick={() => {
                              setActiveBikeId(veh.id);
                              setVehicleMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 rounded-sm px-2.5 py-2 text-left transition ${
                              selected
                                ? "bg-[#222936] text-white"
                                : "text-[#c8d0dc] hover:bg-[#1a1f27]"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="h-7 w-1 rounded-[1px] shrink-0"
                                style={{ backgroundColor: liveryHex }}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <VIcon className="h-3.5 w-3.5 text-[#c8d0dc] shrink-0" />
                                  <span className="text-xs font-bold truncate">
                                    {veh.brand} {veh.model}
                                  </span>
                                </div>
                                <div className="text-[10px] text-[#9ca7b8] telemetry-num mt-0.5">
                                  {veh.registrationNo} · {veh.currentOdometerKm.toLocaleString("en-IN")} km
                                </div>
                              </div>
                            </div>
                            {selected && (
                              <Check className="h-3.5 w-3.5 text-accent shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-1.5 pt-1.5 border-t border-[#323a46]">
                      <button
                        onClick={() => {
                          setVehicleMenuOpen(false);
                          onTabChange("garage");
                        }}
                        className="w-full flex items-center justify-center gap-1.5 rounded-sm bg-[#1f2633] py-2 text-[11px] font-bold uppercase tracking-wider text-accent hover:bg-[#293242] transition"
                      >
                        <Wrench className="h-3.5 w-3.5" />
                        Manage Garage
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:px-6 md:pb-14">
        {children}
      </main>

      {/* Mobile Quick-Add Action Sheet */}
      {mobileSheetOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex flex-col justify-end bg-black/80">
          <div className="flex-1" onClick={() => setMobileSheetOpen(false)} />
          <div className="border-t-2 border-accent bg-[#12151a] p-4 pb-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#323a46]">
              <div>
                <div className="spec-label">Quick Log</div>
                <div className="text-sm font-bold text-white">
                  {activeBike.brand} {activeBike.model}
                </div>
              </div>
              <button
                onClick={() => setMobileSheetOpen(false)}
                className="p-2 border border-[#3a4352] bg-[#1a1f27] text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {QUICK_ACTIONS.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    onClick={() => triggerQuick(act.id)}
                    className="flex flex-col items-start gap-2.5 rounded-sm border border-[#3a4352] bg-[#1a1f27] p-3.5 text-left active:border-accent transition"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-accent text-accent-ink">
                      <Icon className="h-4.5 w-4.5" strokeWidth={2.4} />
                    </div>
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-white">
                        {act.title}
                      </div>
                      <div className="text-[11px] text-[#9ca7b8] mt-0.5 leading-snug">
                        {act.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-[#323a46] bg-[#0d1014] md:hidden">
        <div className="grid grid-cols-5 h-16 items-center">
          {MOBILE_LEFT.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`relative h-full flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive ? "text-accent" : "text-[#9ca7b8]"
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 inset-x-3 h-[3px] bg-accent" />
                )}
                <Icon className="h-4.5 w-4.5" strokeWidth={isActive ? 2.5 : 2} />
                <span className="text-[9px] font-bold uppercase tracking-wider">
                  {item.label}
                </span>
              </button>
            );
          })}

          <div className="flex items-center justify-center">
            <button
              onClick={() => setMobileSheetOpen(true)}
              className="flex h-11 w-11 items-center justify-center rounded-sm bg-accent text-accent-ink active:scale-95 transition"
              aria-label="Quick add entry"
            >
              <Plus className="h-5 w-5" strokeWidth={2.8} />
            </button>
          </div>

          {MOBILE_RIGHT.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`relative h-full flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive ? "text-accent" : "text-[#9ca7b8]"
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 inset-x-3 h-[3px] bg-accent" />
                )}
                <Icon className="h-4.5 w-4.5" strokeWidth={isActive ? 2.5 : 2} />
                <span className="text-[9px] font-bold uppercase tracking-wider">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
