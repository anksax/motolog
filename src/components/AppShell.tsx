"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Bike as BikeIcon,
  Car,
  Check,
  ChevronsUpDown,
  Cloud,
  FileText,
  Fuel,
  Gauge,
  HardDrive,
  Link2,
  Map as MapIcon,
  MessageSquare,
  Newspaper,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Route as RouteIcon,
  Search,
  User,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { getLivery, LIVERY_THEMES } from "@/lib/seed-data";
import { evaluateReminder } from "@/lib/metrics";
import { evaluateDocumentExpiry } from "@/lib/files";
import { countGarageNewsAlerts } from "@/lib/news";
import { ProfileEditModal } from "./ProfileCard";

export type AppTab = "tracker" | "routes" | "garage" | "peers" | "community" | "news";
export type QuickActionKind = "fuel" | "service" | "reminder" | "document" | "route";

interface AppShellProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onQuickAction: (action: QuickActionKind) => void;
  children: React.ReactNode;
}

const SOLO_NAV: { id: AppTab; label: string; desc: string; icon: React.ElementType }[] = [
  { id: "tracker", label: "Logbook", desc: "Fuel, service & docs", icon: Gauge },
  { id: "routes", label: "Routes", desc: "GPS & drive logs", icon: MapIcon },
  { id: "garage", label: "Garage", desc: "Fleet & sync", icon: Wrench },
];

const SHARED_NAV: { id: AppTab; label: string; desc: string; icon: React.ElementType }[] = [
  { id: "peers", label: "Peers", desc: "Benchmarks & parts", icon: Users },
  { id: "community", label: "Community", desc: "Feed & meetups", icon: MessageSquare },
  { id: "news", label: "News", desc: "Alerts & magazines", icon: Newspaper },
];

const MOBILE_LEFT: { id: AppTab; label: string; icon: React.ElementType }[] = [
  { id: "tracker", label: "Logbook", icon: Gauge },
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
  tint: string;
}[] = [
  { id: "fuel", title: "Fuel Fill-up", desc: "Odometer, litres & receipt", icon: Fuel, tint: "text-amber-300 bg-amber-500/15 border-amber-500/25" },
  { id: "service", title: "Service / Repair", desc: "Work order, bill & parts", icon: Wrench, tint: "text-sky-300 bg-sky-500/15 border-sky-500/25" },
  { id: "document", title: "Vehicle Document", desc: "Insurance, RC, PUC, license", icon: FileText, tint: "text-emerald-300 bg-emerald-500/15 border-emerald-500/25" },
  { id: "reminder", title: "Service Alert", desc: "Schedule by km or date", icon: Bell, tint: "text-rose-300 bg-rose-500/15 border-rose-500/25" },
  { id: "route", title: "Log Run / Drive", desc: "Distance, time & top speed", icon: RouteIcon, tint: "text-violet-300 bg-violet-500/15 border-violet-500/25" },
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
    updateUserProfile,
  } = useApp();

  const [vehicleMenuOpen, setVehicleMenuOpen] = useState(false);
  const [liveryMenuOpen, setLiveryMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem("motolog_sidebar_hidden") === "1") {
        setSidebarHidden(true);
      }
    } catch {
      // ignore
    }
  }, []);

  function toggleSidebar() {
    setSidebarHidden((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("motolog_sidebar_hidden", next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }

  const ActiveIcon = activeBike.kind === "car" ? Car : BikeIcon;

  // Live urgent badge for Logbook nav item
  const urgentAlertsCount = useMemo(() => {
    const remUrgent = state.reminders
      .filter((r) => r.bikeId === activeBike.id)
      .filter((r) => {
        const st = evaluateReminder(r, activeBike.currentOdometerKm);
        return st.status === "overdue" || st.status === "due-soon";
      }).length;
    const docUrgent = state.documents
      .filter((d) => d.bikeId === activeBike.id)
      .filter((d) => {
        const st = evaluateDocumentExpiry(d.expiryDate);
        return st.status === "expired" || st.status === "expiring";
      }).length;
    return remUrgent + docUrgent;
  }, [state.reminders, state.documents, activeBike.id, activeBike.currentOdometerKm]);

  const newsAlertsCount = useMemo(
    () => countGarageNewsAlerts(state.newsArticles, state.bikes),
    [state.newsArticles, state.bikes]
  );

  // Global Cmd+K / Ctrl+K (Quick Command) and Cmd+B / Ctrl+B (Toggle Sidebar)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((v) => !v);
        setCommandQuery("");
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
      } else if (e.key === "Escape") {
        setCommandOpen(false);
        setVehicleMenuOpen(false);
        setLiveryMenuOpen(false);
        setMobileSheetOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function triggerQuick(action: QuickActionKind) {
    setCommandOpen(false);
    setMobileSheetOpen(false);
    setCommandQuery("");
    onQuickAction(action);
  }

  const filteredActions = QUICK_ACTIONS.filter((a) => {
    const q = commandQuery.trim().toLowerCase();
    if (!q) return true;
    return a.title.toLowerCase().includes(q) || a.desc.toLowerCase().includes(q);
  });

  const filteredVehicles = state.bikes.filter((b) => {
    const q = commandQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      b.brand.toLowerCase().includes(q) ||
      b.model.toLowerCase().includes(q) ||
      b.registrationNo.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen chassis-grid flex flex-col lg:flex-row">
      {/* Desktop Cockpit Left Sidebar (collapsible) */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-[#0c0f14] z-40 transition-all duration-200 ease-out overflow-hidden ${
          sidebarHidden
            ? "lg:w-0 lg:border-r-0 lg:opacity-0 lg:pointer-events-none"
            : "lg:w-[264px] border-r border-white/[0.08] opacity-100"
        }`}
      >
        {/* Top solid purple rule */}
        <div className="accent-rule w-full shrink-0" />

        <div className="flex flex-col flex-1 p-4 min-h-0 overflow-y-auto w-[264px]">
          {/* Brand Wordmark + Collapse Button */}
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={() => onTabChange("tracker")}
              className="flex items-center gap-3 px-1.5 py-1.5 group text-left min-w-0"
            >
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-brand-ink shrink-0">
                <Gauge className="h-5 w-5" strokeWidth={2.5} />
              </div>
              <div className="leading-none">
                <span className="block font-display text-[17px] font-bold tracking-tight text-white">
                  Moto<span className="text-brand">Log</span>
                </span>
                <span className="block text-[10px] font-medium text-zinc-500 mt-1">
                  Vehicle Telemetry
                </span>
              </div>
            </button>

            <button
              onClick={toggleSidebar}
              title="Hide sidebar (Ctrl+B)"
              aria-label="Hide sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#131720] text-zinc-400 hover:text-white hover:border-white/20 transition shrink-0"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>

          {/* Active Vehicle Switcher Card */}
          <div className="relative mt-5">
            <button
              onClick={() => setVehicleMenuOpen((v) => !v)}
              className="w-full rounded-xl border border-white/[0.09] bg-[#12161f] hover:bg-[#161b26] hover:border-white/[0.18] p-3 text-left transition-colors"
              style={{
                borderLeftWidth: "3px",
                borderLeftColor: getLivery(activeBike.liveryId).hex,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 shrink-0"
                    style={{
                      backgroundColor: `${getLivery(activeBike.liveryId).hex}18`,
                      color: getLivery(activeBike.liveryId).hex,
                    }}
                  >
                    <ActiveIcon className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-white truncate">
                      {activeBike.model}
                    </div>
                    <div className="text-[11px] text-zinc-400 telemetry-num truncate">
                      {activeBike.currentOdometerKm.toLocaleString("en-IN")} km
                    </div>
                  </div>
                </div>
                <ChevronsUpDown className="h-4 w-4 text-zinc-500 shrink-0" />
              </div>
              <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-white/[0.06]">
                <span className="text-[10px] font-medium text-zinc-400 truncate">
                  {activeBike.brand} · {activeBike.year}
                </span>
                <span className="text-[10px] font-mono font-semibold text-zinc-300 bg-white/[0.05] px-1.5 py-0.5 rounded-md border border-white/[0.07]">
                  {activeBike.registrationNo}
                </span>
              </div>
            </button>

            {vehicleMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setVehicleMenuOpen(false)}
                />
                <div className="absolute left-0 right-0 mt-2 z-50 rounded-xl border border-white/12 bg-[#11151d] p-2 shadow-xl animate-modal-in">
                  <div className="flex items-center justify-between px-2.5 py-1.5">
                    <span className="spec-label">Switch Vehicle</span>
                    <span className="text-[10px] text-zinc-500 telemetry-num">
                      {state.bikes.length} total
                    </span>
                  </div>
                  <div className="space-y-1 mt-1">
                    {state.bikes.map((veh) => {
                      const selected = veh.id === activeBike.id;
                      const VIcon = veh.kind === "car" ? Car : BikeIcon;
                      const hex = getLivery(veh.liveryId).hex;
                      return (
                        <button
                          key={veh.id}
                          onClick={() => {
                            setActiveBikeId(veh.id);
                            setVehicleMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                            selected
                              ? "bg-white/[0.09] text-white"
                              : "text-zinc-300 hover:bg-white/[0.05]"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="h-6 w-1 rounded-full shrink-0"
                              style={{ backgroundColor: hex }}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <VIcon className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                                <span className="text-xs font-semibold truncate">
                                  {veh.model}
                                </span>
                              </div>
                              <div className="text-[10px] text-zinc-500 telemetry-num">
                                {veh.currentOdometerKm.toLocaleString("en-IN")} km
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
                  <button
                    onClick={() => {
                      setVehicleMenuOpen(false);
                      onTabChange("garage");
                    }}
                    className="mt-2 w-full flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.08] py-2 text-[11px] font-semibold text-brand transition"
                  >
                    <Wrench className="h-3.5 w-3.5" /> Manage Garage
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Quick Log / Command Trigger (Global Purple) */}
          <button
            onClick={() => {
              setCommandOpen(true);
              setCommandQuery("");
            }}
            className="btn-brand w-full mt-3.5 py-2.5 px-3.5 justify-between"
          >
            <span className="flex items-center gap-2">
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              Quick Log
            </span>
            <kbd className="rounded-md bg-black/20 px-1.5 py-0.5 text-[10px] font-mono font-semibold opacity-80">
              ⌘K
            </kbd>
          </button>

          {/* Navigation Groups */}
          <nav className="mt-6 space-y-5 flex-1">
            <div>
              <div className="spec-label px-2.5 mb-2">Workspace</div>
              <div className="space-y-1">
                {SOLO_NAV.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  const badge = item.id === "tracker" && urgentAlertsCount > 0 ? urgentAlertsCount : 0;
                  return (
                    <button
                      key={item.id}
                      onClick={() => onTabChange(item.id)}
                      className={`relative w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all ${
                        isActive
                          ? "bg-white/[0.08] text-white"
                          : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.035]"
                      }`}
                    >
                      {isActive && (
                        <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full bg-brand shadow-brand" />
                      )}
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`h-4 w-4 shrink-0 transition-colors ${
                            isActive ? "text-brand" : "text-zinc-500"
                          }`}
                          strokeWidth={isActive ? 2.3 : 1.9}
                        />
                        <div className="leading-tight min-w-0">
                          <div className="text-[13px] font-semibold truncate">
                            {item.label}
                          </div>
                          <div className="text-[10px] text-zinc-500 truncate mt-0.5">
                            {item.desc}
                          </div>
                        </div>
                      </div>
                      {badge > 0 && (
                        <span className="rounded-full bg-brand-soft border border-brand-soft px-1.5 py-0.5 text-[10px] font-bold text-brand telemetry-num leading-none">
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="spec-label px-2.5 mb-2">Network</div>
              <div className="space-y-1">
                {SHARED_NAV.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  const badge = item.id === "news" && newsAlertsCount > 0 ? newsAlertsCount : 0;
                  return (
                    <button
                      key={item.id}
                      onClick={() => onTabChange(item.id)}
                      className={`relative w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all ${
                        isActive
                          ? "bg-white/[0.08] text-white"
                          : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.035]"
                      }`}
                    >
                      {isActive && (
                        <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full bg-brand shadow-brand" />
                      )}
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`h-4 w-4 shrink-0 transition-colors ${
                            isActive ? "text-brand" : "text-zinc-500"
                          }`}
                          strokeWidth={isActive ? 2.3 : 1.9}
                        />
                        <div className="leading-tight min-w-0">
                          <div className="text-[13px] font-semibold truncate">
                            {item.label}
                          </div>
                          <div className="text-[10px] text-zinc-500 truncate mt-0.5">
                            {item.desc}
                          </div>
                        </div>
                      </div>
                      {badge > 0 && (
                        <span className="rounded-full bg-amber-500/15 border border-amber-500/35 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 telemetry-num leading-none">
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </nav>

          {/* Bottom Dock: Livery Mode + Sync Status */}
          <div className="mt-4 pt-4 border-t border-white/[0.07] space-y-3">
            <div className="px-1">
              <div className="flex items-center justify-between mb-2">
                <span className="spec-label">Vehicle Tone</span>
                <button
                  onClick={() => setSyncLiveryWithVehicle(!state.syncLiveryWithVehicle)}
                  title="Match vehicle accent color to the active vehicle"
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider border transition ${
                    state.syncLiveryWithVehicle
                      ? "border-accent-soft bg-accent-soft text-accent"
                      : "border-white/10 text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  <Link2 className="h-2.5 w-2.5" />
                  Auto
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] border border-white/[0.06] px-2.5 py-2">
                {LIVERY_THEMES.map((theme) => {
                  const isSelected = activeLivery.id === theme.id;
                  return (
                    <button
                      key={theme.id}
                      onClick={() => setGlobalLivery(theme.id)}
                      title={`Vehicle tone: ${theme.name}`}
                      aria-label={`Set ${theme.name} vehicle tone`}
                      className={`h-5 w-5 rounded-full transition-all ${
                        isSelected
                          ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#0a0c11]"
                          : "opacity-55 hover:opacity-100 hover:scale-105"
                      }`}
                      style={{ backgroundColor: theme.hex }}
                    />
                  );
                })}
              </div>
              <div className="flex items-center justify-between px-1 mt-2 text-[10px] text-zinc-500">
                <span>UI Tone</span>
                <span className="inline-flex items-center gap-1.5 text-zinc-300 font-medium">
                  <span className="h-2 w-2 rounded-full bg-brand" />
                  Purple (fixed)
                </span>
              </div>
            </div>

            <button
              onClick={() => setProfileModalOpen(true)}
              className="w-full flex items-center gap-2.5 rounded-xl bg-white/[0.025] hover:bg-white/[0.06] border border-white/[0.07] px-3 py-2 text-left transition"
              title="Edit owner profile & overview tag"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-brand shrink-0">
                <User className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="text-xs font-semibold text-white truncate">
                  {state.userProfile.name}
                </div>
                <div className="text-[10px] font-mono text-brand truncate">
                  {state.userProfile.nametag}
                </div>
              </div>
            </button>

            <button
              onClick={() => onTabChange("garage")}
              className="w-full flex items-center justify-between gap-2 rounded-xl bg-white/[0.025] hover:bg-white/[0.06] border border-white/[0.06] px-3 py-2 text-[11px] transition"
            >
              <span className="flex items-center gap-2 text-zinc-400">
                {state.authUser ? (
                  <Cloud className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <HardDrive className="h-3.5 w-3.5 text-zinc-500" />
                )}
                <span className="truncate font-medium">
                  {state.authUser ? "Drive Connected" : "Local Storage"}
                </span>
              </span>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  state.authUser ? "bg-emerald-400" : "bg-zinc-500"
                }`}
              />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Minimal Desktop Bar when sidebar is hidden */}
        {sidebarHidden && (
          <div className="hidden lg:block sticky top-0 z-30 border-b border-white/[0.08] bg-[#0c0f14]">
            <div className="accent-rule w-full" />
            <div className="mx-auto flex h-12 max-w-[1260px] items-center justify-between gap-3 px-6">
              <div className="flex items-center gap-3">
                <button
                  onClick={toggleSidebar}
                  title="Show sidebar (Ctrl+B)"
                  aria-label="Show sidebar"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#141821] px-2.5 py-1.5 text-xs font-semibold text-zinc-200 hover:text-white hover:border-white/20 transition"
                >
                  <PanelLeftOpen className="h-4 w-4 text-brand" />
                  <span>Menu</span>
                </button>
                <button
                  onClick={() => onTabChange("tracker")}
                  className="font-display text-sm font-bold tracking-tight text-white"
                >
                  Moto<span className="text-brand">Log</span>
                </button>
                <span className="h-4 w-px bg-white/10" aria-hidden="true" />
                <button
                  onClick={() => setCommandOpen(true)}
                  className="inline-flex items-center gap-2 text-xs text-zinc-300 hover:text-white transition"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: getLivery(activeBike.liveryId).hex }}
                  />
                  <span className="font-semibold">{activeBike.model}</span>
                  <span className="text-zinc-500 telemetry-num">
                    {activeBike.currentOdometerKm.toLocaleString("en-IN")} km
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setCommandOpen(true);
                    setCommandQuery("");
                  }}
                  className="btn-brand px-3 py-1.5 text-[11px]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Quick Log
                  <kbd className="rounded bg-black/20 px-1 py-0.5 text-[9px] font-mono opacity-80">
                    ⌘K
                  </kbd>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Frosted Top Header */}
        <header className="lg:hidden sticky top-0 z-40 glass-bar border-b">
          <div className="accent-rule w-full" />
          <div className="flex h-14 items-center justify-between gap-2 px-4">
            <button
              onClick={() => onTabChange("tracker")}
              className="flex items-center gap-2 shrink-0"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-brand-ink shadow-brand">
                <Gauge className="h-4 w-4" strokeWidth={2.5} />
              </div>
              <span className="font-display text-[15px] font-bold tracking-tight text-white">
                Moto<span className="text-brand">Log</span>
              </span>
            </button>

            <div className="flex items-center gap-1.5">
              {/* Mobile News Alert Button */}
              <button
                onClick={() => onTabChange("news")}
                aria-label="News & model alerts"
                className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                  activeTab === "news"
                    ? "border-brand-soft bg-brand-soft text-brand"
                    : "border-white/10 bg-white/[0.04] text-zinc-300"
                }`}
              >
                <Newspaper className="h-4 w-4" />
                {newsAlertsCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-amber-400 text-[#08090c] text-[9px] font-bold flex items-center justify-center telemetry-num">
                    {newsAlertsCount}
                  </span>
                )}
              </button>

              {/* Mobile Livery Button */}
              <div className="relative">
                <button
                  onClick={() => {
                    setLiveryMenuOpen((v) => !v);
                    setVehicleMenuOpen(false);
                  }}
                  aria-label="Theme color"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]"
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full ring-2 ring-white/20"
                    style={{ backgroundColor: activeLivery.hex }}
                  />
                </button>
                {liveryMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setLiveryMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-52 z-50 rounded-2xl border border-white/12 bg-[#11151d] p-2.5 shadow-2xl animate-modal-in">
                      <div className="flex items-center gap-1.5 spec-label px-1.5 pb-2">
                        <Palette className="h-3 w-3" /> Vehicle Tone
                      </div>
                      <div className="space-y-1">
                        {LIVERY_THEMES.map((theme) => (
                          <button
                            key={theme.id}
                            onClick={() => {
                              setGlobalLivery(theme.id);
                              setLiveryMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs transition ${
                              activeLivery.id === theme.id
                                ? "bg-white/[0.09] text-white font-semibold"
                                : "text-zinc-300 hover:bg-white/[0.05]"
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <span
                                className="h-3 w-3 rounded-full"
                                style={{ backgroundColor: theme.hex }}
                              />
                              {theme.name}
                            </span>
                            {activeLivery.id === theme.id && (
                              <Check className="h-3.5 w-3.5 text-accent" />
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Mobile Vehicle Switcher Pill */}
              <div className="relative">
                <button
                  onClick={() => {
                    setVehicleMenuOpen((v) => !v);
                    setLiveryMenuOpen(false);
                  }}
                  className="flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-2.5 text-left"
                >
                  <ActiveIcon
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: getLivery(activeBike.liveryId).hex }}
                  />
                  <span className="text-xs font-semibold text-white max-w-[105px] truncate">
                    {activeBike.model}
                  </span>
                  <ChevronsUpDown className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                </button>
                {vehicleMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setVehicleMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-64 z-50 rounded-2xl border border-white/12 bg-[#11151d] p-2 shadow-2xl animate-modal-in">
                      <div className="spec-label px-2.5 py-1.5">Fleet ({state.bikes.length})</div>
                      <div className="space-y-1">
                        {state.bikes.map((veh) => {
                          const selected = veh.id === activeBike.id;
                          const VIcon = veh.kind === "car" ? Car : BikeIcon;
                          return (
                            <button
                              key={veh.id}
                              onClick={() => {
                                setActiveBikeId(veh.id);
                                setVehicleMenuOpen(false);
                              }}
                              className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-left transition ${
                                selected ? "bg-white/[0.09] text-white" : "text-zinc-300 hover:bg-white/[0.05]"
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className="h-6 w-1 rounded-full shrink-0"
                                  style={{ backgroundColor: getLivery(veh.liveryId).hex }}
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 text-xs font-semibold truncate">
                                    <VIcon className="h-3.5 w-3.5 text-zinc-400" />
                                    {veh.model}
                                  </div>
                                  <div className="text-[10px] text-zinc-500 telemetry-num">
                                    {veh.currentOdometerKm.toLocaleString("en-IN")} km
                                  </div>
                                </div>
                              </div>
                              {selected && <Check className="h-3.5 w-3.5 text-accent" />}
                            </button>
                          );
                        })}
                      </div>
                      <button
                        onClick={() => {
                          setVehicleMenuOpen(false);
                          onTabChange("garage");
                        }}
                        className="mt-2 w-full rounded-xl bg-white/[0.05] py-2 text-[11px] font-semibold text-brand"
                      >
                        Manage Garage
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Main Content Canvas */}
        <main
          className={`mx-auto w-full flex-1 px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pt-6 lg:pb-12 transition-all duration-200 ${
            sidebarHidden ? "max-w-[1260px]" : "max-w-[1160px]"
          }`}
        >
          {children}
        </main>
      </div>

      {/* Desktop Quick Command Palette (Cmd+K) */}
      {commandOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-black/75 backdrop-blur-md p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCommandOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-white/12 bg-[#11151d] shadow-[0_32px_90px_-16px_rgba(0,0,0,0.95)] overflow-hidden animate-modal-in">
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08]">
              <Search className="h-4 w-4 text-zinc-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                placeholder={`Quick log or switch vehicle (${activeBike.model})...`}
                className="flex-1 bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
              />
              <button
                onClick={() => setCommandOpen(false)}
                className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-mono text-zinc-400 hover:text-white"
              >
                ESC
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2.5 space-y-3">
              <div>
                <div className="spec-label px-2.5 py-1">Quick Actions</div>
                <div className="space-y-0.5">
                  {filteredActions.map((act) => {
                    const Icon = act.icon;
                    return (
                      <button
                        key={act.id}
                        onClick={() => triggerQuick(act.id)}
                        className="w-full flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-left hover:bg-white/[0.06] transition"
                      >
                        <div className={`flex h-9 w-9 items-center justify-center rounded-xl border shrink-0 ${act.tint}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white">{act.title}</div>
                          <div className="text-[11px] text-zinc-400">{act.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                  {filteredActions.length === 0 && (
                    <div className="px-3 py-2 text-xs text-zinc-500">No matching actions.</div>
                  )}
                </div>
              </div>

              {filteredVehicles.length > 0 && (
                <div className="pt-2 border-t border-white/[0.07]">
                  <div className="spec-label px-2.5 py-1">Switch Vehicle</div>
                  <div className="space-y-0.5">
                    {filteredVehicles.map((veh) => {
                      const VIcon = veh.kind === "car" ? Car : BikeIcon;
                      const selected = veh.id === activeBike.id;
                      return (
                        <button
                          key={veh.id}
                          onClick={() => {
                            setActiveBikeId(veh.id);
                            setCommandOpen(false);
                          }}
                          className="w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-white/[0.06] transition"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="h-6 w-1 rounded-full shrink-0"
                              style={{ backgroundColor: getLivery(veh.liveryId).hex }}
                            />
                            <VIcon className="h-4 w-4 text-zinc-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">
                                {veh.brand} {veh.model}
                              </div>
                              <div className="text-[10px] text-zinc-500 telemetry-num">
                                {veh.registrationNo} · {veh.currentOdometerKm.toLocaleString("en-IN")} km
                              </div>
                            </div>
                          </div>
                          {selected && (
                            <span className="text-[10px] font-semibold text-accent">Active</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Slide-Up Quick Action Sheet */}
      {mobileSheetOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-black/70 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileSheetOpen(false);
          }}
        >
          <div className="rounded-t-3xl border-t border-white/12 bg-[#11151d] p-5 pb-8 shadow-2xl animate-sheet-up">
            <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="spec-label">Quick Log</div>
                <div className="font-display text-base font-bold text-white mt-0.5">
                  {activeBike.brand} {activeBike.model}
                </div>
              </div>
              <button
                onClick={() => setMobileSheetOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-zinc-300"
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
                    className="flex flex-col items-start gap-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] active:bg-white/[0.08] p-3.5 text-left transition"
                  >
                    <div className={`flex h-9 w-9 items-center justify-center rounded-xl border ${act.tint}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">{act.title}</div>
                      <div className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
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

      {/* Mobile Floating Glass Bottom Dock */}
      <nav className="fixed bottom-3 inset-x-3 z-40 lg:hidden">
        <div className="mx-auto max-w-md rounded-2xl border border-white/12 glass-bar shadow-[0_16px_40px_-10px_rgba(0,0,0,0.9)] px-2 h-16 grid grid-cols-5 items-center">
          {MOBILE_LEFT.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 h-12 rounded-xl transition ${
                  isActive ? "text-brand bg-brand-soft" : "text-zinc-400"
                }`}
              >
                <Icon className="h-4.5 w-4.5" strokeWidth={isActive ? 2.4 : 1.9} />
                <span className="text-[10px] font-semibold">{item.label}</span>
              </button>
            );
          })}

          <div className="flex items-center justify-center">
            <button
              onClick={() => setMobileSheetOpen(true)}
              aria-label="Quick add entry"
              className="flex h-12 w-12 -mt-4 items-center justify-center rounded-2xl bg-brand text-brand-ink shadow-brand ring-4 ring-[#08090c] active:scale-95 transition"
            >
              <Plus className="h-6 w-6" strokeWidth={2.6} />
            </button>
          </div>

          {MOBILE_RIGHT.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 h-12 rounded-xl transition ${
                  isActive ? "text-brand bg-brand-soft" : "text-zinc-400"
                }`}
              >
                <Icon className="h-4.5 w-4.5" strokeWidth={isActive ? 2.4 : 1.9} />
                <span className="text-[10px] font-semibold">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {profileModalOpen && (
        <ProfileEditModal
          onClose={() => setProfileModalOpen(false)}
          onSave={(patch) => {
            updateUserProfile(patch);
            setProfileModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
