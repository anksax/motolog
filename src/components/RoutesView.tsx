"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Clock,
  Download,
  Gauge,
  MapPin,
  Mountain,
  Navigation,
  Play,
  Plus,
  Route as RouteIcon,
  Square,
  Trophy,
  Users,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "@/lib/store";
import { formatDateDdMm, formatDuration } from "@/lib/metrics";
import { exportRouteGpx, haversineKm } from "@/lib/export";
import { RideRoute, RoadType, RoutePoint } from "@/lib/types";
import { chartTooltipStyle, Field, FilterChip, inputCls, Modal, StatusPill } from "./ui";

const ROAD_TYPES: (RoadType | "All")[] = [
  "All",
  "Mountain",
  "Twisty",
  "Off-road",
  "Highway",
  "Coastal",
];

function generateRandomPath(): [number, number][] {
  const pts: [number, number][] = [[10, 75]];
  let x = 10;
  let y = 75;
  for (let i = 0; i < 8; i++) {
    x = Math.min(92, x + 9 + Math.random() * 4);
    y = Math.max(15, Math.min(85, y + (Math.random() - 0.55) * 28));
    pts.push([Math.round(x), Math.round(y)]);
  }
  return pts;
}

export function RoutesView({
  quickOpenLogNonce,
}: {
  quickOpenLogNonce?: number | null;
}) {
  const { state, activeBike, activeLivery, addRoute, toggleRouteSaved } = useApp();
  const isSolo = state.personalMode;
  const [roadFilter, setRoadFilter] = useState<RoadType | "All">("All");
  const [selectedRoute, setSelectedRoute] = useState<RideRoute | null>(null);
  const [showManualModal, setShowManualModal] = useState(false);

  // Live Drive/Ride Recorder State
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [liveDistKm, setLiveDistKm] = useState(0);
  const [liveSpeed, setLiveSpeed] = useState(0);
  const [liveTopSpeed, setLiveTopSpeed] = useState(0);
  const [liveElev, setLiveElev] = useState(910);
  const [livePath, setLivePath] = useState<[number, number][]>([[12, 76]]);
  const [liveTelemetry, setLiveTelemetry] = useState<RoutePoint[]>([]);
  const [gpsMode, setGpsMode] = useState<"sim" | "gps">("sim");
  const [gpsError, setGpsError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const lastGpsRef = useRef<{ lat: number; lon: number } | null>(null);

  // Manual form
  const [mName, setMName] = useState("");
  const [mRegion, setMRegion] = useState("");
  const [mDist, setMDist] = useState("85");
  const [mDur, setMDur] = useState("105");
  const [mTop, setMTop] = useState("108");
  const [mElev, setMElev] = useState("420");
  const [mType, setMType] = useState<RoadType>("Twisty");
  const [mNotes, setMNotes] = useState("");

  useEffect(() => {
    if (!quickOpenLogNonce) return;
    setShowManualModal(true);
  }, [quickOpenLogNonce]);

  useEffect(() => {
    if (!recording) {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if (gpsMode === "gps") {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        setGpsError("GPS unavailable on this device — switching to Demo Sim.");
        setGpsMode("sim");
        return;
      }
      setGpsError(null);
      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const { latitude, longitude, speed, altitude } = pos.coords;
          const speedKmph = speed && speed > 0 ? Math.round(speed * 3.6) : 0;
          setLiveSpeed(speedKmph);
          setLiveTopSpeed((top) => Math.max(top, speedKmph));
          const elev = altitude ? Math.round(altitude) : 900;
          setLiveElev(elev);
          if (lastGpsRef.current) {
            const delta = haversineKm(lastGpsRef.current.lat, lastGpsRef.current.lon, latitude, longitude);
            if (delta > 0.005) {
              setLiveDistKm((d) => {
                const nextD = Number((d + delta).toFixed(2));
                setLiveTelemetry((tel) => [
                  ...tel.slice(-49),
                  { km: Number(nextD.toFixed(1)), elevationM: elev, speedKmph },
                ]);
                return nextD;
              });
            }
          }
          lastGpsRef.current = { lat: latitude, lon: longitude };
          setLivePath((coords) => {
            const last = coords[coords.length - 1] ?? [12, 76];
            return [...coords.slice(-40), [Math.min(92, last[0] + 2), Math.max(15, Math.min(85, last[1] + (Math.random() - 0.5) * 4))]];
          });
        },
        (err) => {
          setGpsError(`GPS signal error: ${err.message}`);
        },
        { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
      );
      return () => {
        if (timerRef.current) window.clearInterval(timerRef.current);
        if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
      };
    }

    timerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
      setLiveSpeed((prev) => {
        const target = 62 + Math.sin(Date.now() / 1800) * 32 + (Math.random() - 0.4) * 18;
        const next = Math.max(24, Math.min(136, Math.round(prev * 0.4 + target * 0.6)));
        setLiveTopSpeed((top) => Math.max(top, next));
        setLiveDistKm((d) => {
          const nextD = Number((d + next / 180).toFixed(2));
          setLiveElev((el) => {
            const nextEl = Math.max(400, Math.round(el + (Math.random() - 0.4) * 18));
            setLiveTelemetry((tel) => [
              ...tel.slice(-19),
              { km: Number(nextD.toFixed(1)), elevationM: nextEl, speedKmph: next },
            ]);
            return nextEl;
          });
          return nextD;
        });
        setLivePath((coords) => {
          const last = coords[coords.length - 1] ?? [12, 76];
          const nx = Math.min(92, last[0] + 3.2);
          const ny = Math.max(16, Math.min(84, last[1] + (Math.random() - 0.52) * 12));
          if (coords.length > 26) return coords;
          return [...coords, [Number(nx.toFixed(1)), Number(ny.toFixed(1))]];
        });
        return next;
      });
    }, 800);

    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [recording, gpsMode]);

  function startRecording() {
    setElapsedSec(0);
    setLiveDistKm(0);
    setLiveSpeed(38);
    setLiveTopSpeed(38);
    setLiveElev(910);
    setLivePath([[12, 76]]);
    setLiveTelemetry([{ km: 0, elevationM: 910, speedKmph: 38 }]);
    setRecording(true);
  }

  function stopAndSaveRecording() {
    setRecording(false);
    if (liveDistKm < 0.2) return;
    const durMin = Math.max(15, Math.round(liveDistKm * 1.15));
    const avgSpd = Number(((liveDistKm / durMin) * 60).toFixed(1));
    addRoute({
      bikeId: activeBike.id,
      modelId: activeBike.modelId,
      name: `${activeBike.model} Session`,
      region: "Local GPS Loop",
      date: new Date().toISOString().slice(0, 10),
      distanceKm: Number(liveDistKm.toFixed(1)),
      durationMin: durMin,
      avgSpeedKmph: avgSpd,
      topSpeedKmph: liveTopSpeed,
      elevationGainM: Math.max(85, Math.abs(liveElev - 910) + 120),
      roadType: "Twisty",
      difficulty: "Moderate",
      ridersCount: 1,
      saved: true,
      notes: "Recorded via live telemetry recorder.",
      pathCoords: livePath.length >= 2 ? livePath : generateRandomPath(),
      telemetry: liveTelemetry,
    });
  }

  function handleManualSave(e: React.FormEvent) {
    e.preventDefault();
    const dist = Number(mDist) || 50;
    const dur = Number(mDur) || 60;
    const top = Number(mTop) || 100;
    const elev = Number(mElev) || 250;
    const avg = Number(((dist / Math.max(1, dur)) * 60).toFixed(1));
    addRoute({
      bikeId: activeBike.id,
      modelId: activeBike.modelId,
      name: mName.trim() || "Dawn Run",
      region: mRegion.trim() || "India",
      date: new Date().toISOString().slice(0, 10),
      distanceKm: dist,
      durationMin: dur,
      avgSpeedKmph: avg,
      topSpeedKmph: top,
      elevationGainM: elev,
      roadType: mType,
      difficulty: dist > 200 ? "Challenging" : dist > 100 ? "Moderate" : "Easy",
      ridersCount: 1,
      saved: true,
      notes: mNotes.trim() || undefined,
      pathCoords: generateRandomPath(),
      telemetry: [
        { km: 0, elevationM: 700, speedKmph: Math.round(avg * 0.7) },
        { km: Math.round(dist * 0.35), elevationM: 700 + Math.round(elev * 0.6), speedKmph: Math.round(top * 0.88) },
        { km: Math.round(dist * 0.6), elevationM: 700 + elev, speedKmph: Math.round(avg * 0.85) },
        { km: dist, elevationM: 720, speedKmph: Math.round(avg * 0.75) },
      ],
    });
    setMName("");
    setMNotes("");
    setShowManualModal(false);
  }

  const filteredRoutes = useMemo(() => {
    return state.routes.filter((r) =>
      roadFilter === "All" ? true : r.roadType === roadFilter
    );
  }, [state.routes, roadFilter]);

  const totals = useMemo(() => {
    const dist = state.routes.reduce((a, b) => a + b.distanceKm, 0);
    const maxSpd = state.routes.reduce((a, b) => Math.max(a, b.topSpeedKmph), 0);
    const totalElev = state.routes.reduce((a, b) => a + b.elevationGainM, 0);
    return {
      rides: state.routes.length,
      distanceKm: Math.round(dist),
      topSpeed: maxSpd,
      elevationM: totalElev,
    };
  }, [state.routes]);

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const secs = String(elapsedSec % 60).padStart(2, "0");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="spec-label">GPS & Segments</div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
            Routes & Drives
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Logged runs for motorcycles and cars — distance, pace, elevation, and peer segments.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => setShowManualModal(true)} className="btn-secondary px-3.5 py-2.5">
            <Plus className="h-3.5 w-3.5 text-brand" /> Log Run
          </button>
          {!recording ? (
            <button onClick={startRecording} className="btn-brand px-4 py-2.5">
              <Play className="h-3.5 w-3.5 fill-current" /> Start Live
            </button>
          ) : (
            <button
              onClick={stopAndSaveRecording}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-rose-500 hover:bg-rose-400 px-4 py-2.5 text-xs font-bold text-white shadow-[0_6px_20px_-6px_rgba(244,63,94,0.6)] transition"
            >
              <Square className="h-3 w-3 fill-white" /> Stop & Save
            </button>
          )}
        </div>
      </div>

      {/* Live Telemetry Cockpit */}
      {recording && (
        <div className="panel-hero border-accent-soft p-5 animate-modal-in">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <StatusPill tone="bad" pulse>LIVE RECORDING</StatusPill>
              <span className="text-xs font-semibold text-white">{activeBike.model}</span>
              <button
                onClick={() => setGpsMode((m) => (m === "sim" ? "gps" : "sim"))}
                className="btn-secondary px-2.5 py-1 text-[10px]"
              >
                <Navigation className="h-3 w-3 text-accent" />
                {gpsMode === "gps" ? "Real GPS" : "Demo Sim"}
              </button>
            </div>
            <span className="font-mono text-lg font-bold text-accent telemetry-num">
              {mins}:{secs}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <LiveStat label="Speed" value={`${liveSpeed}`} unit="km/h" accent />
            <LiveStat label="Top Speed" value={`${liveTopSpeed}`} unit="km/h" />
            <LiveStat label="Distance" value={`${liveDistKm.toFixed(1)}`} unit="km" />
            <LiveStat label="Elevation" value={`${liveElev}`} unit="m" />
          </div>

          {gpsError && <p className="text-[11px] text-amber-300 mt-2">{gpsError}</p>}
          <div className="mt-4 h-28 rounded-xl border border-white/[0.08] bg-[#07090d] p-3">
            <RouteSvg coords={livePath} color={activeLivery.hex} />
          </div>
        </div>
      )}

      {/* Totals KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <TotalCard icon={RouteIcon} label="Runs Logged" value={String(totals.rides)} />
        <TotalCard icon={MapPin} label="Total Distance" value={`${totals.distanceKm.toLocaleString("en-IN")} km`} />
        <TotalCard icon={Gauge} label="Peak Speed" value={`${totals.topSpeed} km/h`} highlight />
        <TotalCard icon={Mountain} label="Total Climb" value={`${totals.elevationM.toLocaleString("en-IN")} m`} />
      </div>

      {/* Road Type Filters */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {ROAD_TYPES.map((rt) => (
          <FilterChip key={rt} active={roadFilter === rt} onClick={() => setRoadFilter(rt)}>
            {rt}
          </FilterChip>
        ))}
      </div>

      {/* Route Cards Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {filteredRoutes.map((route) => {
          const veh = state.bikes.find((b) => b.id === route.bikeId);
          return (
            <article
              key={route.id}
              onClick={() => setSelectedRoute(route)}
              className="cursor-pointer panel-interactive overflow-hidden group"
            >
              <div className="relative h-40 bg-[#07090d] p-4 border-b border-white/[0.06] overflow-hidden">
                <div
                  className="absolute inset-0 opacity-40"
                  style={{
                    backgroundImage: `radial-gradient(circle at 50% 50%, ${activeLivery.hex}14, transparent 70%), radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)`,
                    backgroundSize: "100% 100%, 18px 18px",
                  }}
                />
                <div className="h-full w-full transition-transform duration-300 group-hover:scale-[1.02]">
                  <RouteSvg coords={route.pathCoords} color={activeLivery.hex} />
                </div>
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="rounded-full border border-white/15 bg-[#090b10]/85 backdrop-blur-md px-2.5 py-0.5 text-[10px] font-semibold text-zinc-100">
                    {route.roadType}
                  </span>
                  <span className="rounded-full border border-white/10 bg-[#090b10]/80 backdrop-blur-md px-2.5 py-0.5 text-[10px] font-medium text-zinc-400">
                    {route.difficulty}
                  </span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleRouteSaved(route.id);
                  }}
                  aria-label="Bookmark route"
                  className="absolute top-3 right-3 rounded-xl border border-white/12 bg-[#090b10]/85 backdrop-blur-md p-2 hover:border-accent-soft transition"
                >
                  <Bookmark
                    className={`h-3.5 w-3.5 ${
                      route.saved ? "fill-accent text-accent" : "text-zinc-400"
                    }`}
                  />
                </button>
              </div>

              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] text-zinc-400 truncate">
                      {veh ? `${veh.model} · ` : ""}
                      {route.region} · {formatDateDdMm(route.date, true)}
                    </div>
                    <h2 className="font-display text-base font-bold text-white mt-0.5 group-hover:text-accent transition-colors">
                      {route.name}
                    </h2>
                  </div>
                  {!isSolo && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] font-medium text-zinc-300 telemetry-num shrink-0">
                      <Users className="h-3 w-3 text-zinc-400" />
                      {route.ridersCount.toLocaleString("en-IN")}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-2 mt-4 pt-3.5 border-t border-white/[0.06]">
                  <MiniStat label="Dist" value={`${route.distanceKm} km`} />
                  <MiniStat label="Time" value={formatDuration(route.durationMin)} />
                  <MiniStat label="Avg" value={`${route.avgSpeedKmph}`} unit="km/h" />
                  <MiniStat label="Top" value={`${route.topSpeedKmph}`} unit="km/h" highlight />
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Route Detail Modal */}
      {selectedRoute && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedRoute(null);
          }}
        >
          <div className="w-full max-w-2xl rounded-2xl border border-white/12 bg-[#11151d] shadow-2xl max-h-[90vh] overflow-y-auto animate-modal-in">
            <div className="relative h-52 bg-[#07090d] p-5 border-b border-white/[0.07]">
              <div
                className="absolute inset-0 opacity-40"
                style={{
                  backgroundImage: `radial-gradient(circle at 50% 50%, ${activeLivery.hex}18, transparent 70%), radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)`,
                  backgroundSize: "100% 100%, 18px 18px",
                }}
              />
              <RouteSvg coords={selectedRoute.pathCoords} color={activeLivery.hex} strokeWidth={2.8} />
              <div className="absolute top-4 right-4 flex items-center gap-2 z-20">
                <button
                  onClick={() => exportRouteGpx(selectedRoute)}
                  className="btn-secondary bg-[#11151d]/90 backdrop-blur-md px-3 py-1.5 text-[11px]"
                >
                  <Download className="h-3.5 w-3.5 text-accent" /> GPX
                </button>
                <button
                  onClick={() => setSelectedRoute(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#11151d]/90 text-zinc-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="absolute bottom-4 left-5 z-20">
                <StatusPill tone="accent">
                  {selectedRoute.roadType} · {selectedRoute.difficulty}
                </StatusPill>
                <h2 className="font-display text-xl font-bold text-white mt-1.5">
                  {selectedRoute.name}
                </h2>
                <p className="text-xs text-zinc-400">{selectedRoute.region}</p>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="panel-inset p-3.5">
                  <div className="spec-label">Distance</div>
                  <div className="text-lg font-bold text-white telemetry-num mt-0.5">{selectedRoute.distanceKm} km</div>
                </div>
                <div className="panel-inset p-3.5">
                  <div className="spec-label">Duration</div>
                  <div className="text-lg font-bold text-white telemetry-num mt-0.5">{formatDuration(selectedRoute.durationMin)}</div>
                </div>
                <div className="panel-inset p-3.5 border-accent-soft bg-accent-soft">
                  <div className="spec-label text-accent">Top Speed</div>
                  <div className="text-lg font-bold text-accent telemetry-num mt-0.5">{selectedRoute.topSpeedKmph} km/h</div>
                </div>
                <div className="panel-inset p-3.5">
                  <div className="spec-label">Elev Gain</div>
                  <div className="text-lg font-bold text-white telemetry-num mt-0.5">{selectedRoute.elevationGainM} m</div>
                </div>
              </div>

              {selectedRoute.telemetry.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="panel-inset p-4">
                    <div className="spec-label mb-3">Speed Trace (km/h)</div>
                    <div className="h-40 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={selectedRoute.telemetry} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                          <defs>
                            <linearGradient id="spdTrace" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor={activeLivery.hex} stopOpacity={0.3} />
                              <stop offset="95%" stopColor={activeLivery.hex} stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="2 4" vertical={false} />
                          <XAxis dataKey="km" stroke="#71717a" fontSize={10} tickFormatter={(v) => `${v}k`} axisLine={false} tickLine={false} />
                          <YAxis stroke="#71717a" fontSize={10} axisLine={false} tickLine={false} />
                          <Tooltip contentStyle={chartTooltipStyle} />
                          <Area type="monotone" dataKey="speedKmph" name="Speed (km/h)" stroke={activeLivery.hex} strokeWidth={2} fill="url(#spdTrace)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="panel-inset p-4">
                    <div className="spec-label mb-3">Elevation Profile (m)</div>
                    <div className="h-40 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={selectedRoute.telemetry} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                          <defs>
                            <linearGradient id="eleTrace" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.28} />
                              <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="2 4" vertical={false} />
                          <XAxis dataKey="km" stroke="#71717a" fontSize={10} tickFormatter={(v) => `${v}k`} axisLine={false} tickLine={false} />
                          <YAxis stroke="#71717a" fontSize={10} axisLine={false} tickLine={false} domain={["dataMin - 50", "dataMax + 50"]} />
                          <Tooltip contentStyle={chartTooltipStyle} />
                          <Area type="monotone" dataKey="elevationM" name="Elevation (m)" stroke="#38bdf8" strokeWidth={2} fill="url(#eleTrace)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}

              {!isSolo && selectedRoute.communityBestTimeMin && (
                <div className="panel-inset p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand shrink-0">
                      <Trophy className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">Segment Benchmark</div>
                      <div className="text-xs text-zinc-400 mt-0.5 telemetry-num">
                        Best {formatDuration(selectedRoute.communityBestTimeMin)} · Avg {selectedRoute.communityAvgSpeedKmph} km/h
                      </div>
                    </div>
                  </div>
                  <StatusPill tone="brand">
                    <Clock className="h-3 w-3" />
                    You: {formatDuration(selectedRoute.durationMin)}
                  </StatusPill>
                </div>
              )}

              {selectedRoute.notes && (
                <p className="text-xs text-zinc-300 leading-relaxed panel-inset p-4">
                  {selectedRoute.notes}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Manual Run Modal */}
      {showManualModal && (
        <Modal
          title="Log a Run"
          subtitle={`Tagged to ${activeBike.model}`}
          onClose={() => setShowManualModal(false)}
        >
          <form onSubmit={handleManualSave} className="space-y-3.5">
            <Field label="Route Name">
              <input type="text" required value={mName} onChange={(e) => setMName(e.target.value)} placeholder="e.g. Tamhini Ghat Loop" className={inputCls} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Region">
                <input type="text" value={mRegion} onChange={(e) => setMRegion(e.target.value)} placeholder="Pune, MH" className={inputCls} />
              </Field>
              <Field label="Road Type">
                <select value={mType} onChange={(e) => setMType(e.target.value as RoadType)} className={inputCls}>
                  {ROAD_TYPES.filter((x) => x !== "All").map((rt) => (
                    <option key={rt} value={rt}>{rt}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Distance (km)">
                <input type="number" value={mDist} onChange={(e) => setMDist(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
              <Field label="Duration (min)">
                <input type="number" value={mDur} onChange={(e) => setMDur(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Top Speed (km/h)">
                <input type="number" value={mTop} onChange={(e) => setMTop(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
              <Field label="Elevation (m)">
                <input type="number" value={mElev} onChange={(e) => setMElev(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
            </div>
            <Field label="Notes" hint="Optional">
              <input type="text" value={mNotes} onChange={(e) => setMNotes(e.target.value)} placeholder="Road condition, fuel stops" className={inputCls} />
            </Field>
            <button type="submit" className="btn-brand w-full py-3 mt-1">
              Save Run
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function RouteSvg({
  coords,
  color,
  strokeWidth = 2.5,
}: {
  coords: [number, number][];
  color: string;
  strokeWidth?: number;
}) {
  if (coords.length < 2) return null;
  const pts = coords.map(([x, y]) => `${x},${y}`).join(" ");
  const start = coords[0];
  const end = coords[coords.length - 1];
  const gradId = `rg-${color.replace("#", "")}`;
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full relative z-10 overflow-visible">
      <defs>
        <filter id={`glow-${gradId}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <polyline
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        filter={`url(#glow-${gradId})`}
        points={pts}
      />
      <circle cx={start[0]} cy={start[1]} r="2.6" fill="#10B981" stroke="#07090d" strokeWidth="1" />
      <circle cx={end[0]} cy={end[1]} r="3" fill={color} stroke="#ffffff" strokeWidth="1.1" />
    </svg>
  );
}

function TotalCard({
  icon: Icon,
  label,
  value,
  highlight,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className={`panel p-4 ${highlight ? "border-accent-soft" : ""}`}>
      <div className="flex items-center justify-between">
        <span className="spec-label">{label}</span>
        <Icon className={`h-3.5 w-3.5 ${highlight ? "text-accent" : "text-brand"}`} />
      </div>
      <div className={`text-xl font-bold telemetry-num mt-2 ${highlight ? "text-accent" : "text-white"}`}>
        {value}
      </div>
    </div>
  );
}

function LiveStat({
  label,
  value,
  unit,
  accent,
}: {
  label: string;
  value: string;
  unit: string;
  accent?: boolean;
}) {
  return (
    <div className="panel-inset p-3.5">
      <div className="spec-label">{label}</div>
      <div className={`text-2xl font-bold telemetry-num mt-1 ${accent ? "text-accent" : "text-white"}`}>
        {value} <span className="text-[11px] font-normal text-zinc-500">{unit}</span>
      </div>
    </div>
  );
}

function MiniStat({
  label,
  value,
  unit,
  highlight,
}: {
  label: string;
  value: string;
  unit?: string;
  highlight?: boolean;
}) {
  return (
    <div>
      <div className="spec-label">{label}</div>
      <div className={`text-xs font-bold telemetry-num mt-0.5 ${highlight ? "text-accent" : "text-zinc-100"}`}>
        {value}
        {unit ? <span className="text-[9px] font-normal text-zinc-500"> {unit}</span> : null}
      </div>
    </div>
  );
}
