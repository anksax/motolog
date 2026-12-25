"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Clock,
  Download,
  Navigation,
  Play,
  Plus,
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
      notes: "Recorded via live telemetry simulator.",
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
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between pb-4 border-b border-[#262b34]">
        <div>
          <div className="spec-label">GPS & Segments</div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-1">
            Routes & Drives
          </h1>
          <p className="text-xs text-[#8a94a6] mt-1">
            Logged runs for motorcycles and cars — distance, elapsed time, top speed, and peer times.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowManualModal(true)}
            className="flex items-center gap-1.5 rounded-sm border border-[#2f3642] bg-[#161a20] px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-zinc-100 hover:bg-[#1f252e] transition"
          >
            <Plus className="h-3.5 w-3.5" /> Log Run
          </button>
          {!recording ? (
            <button
              onClick={startRecording}
              className="flex items-center gap-1.5 rounded-sm border border-accent-soft bg-accent-soft md:border-[#2f3642] md:bg-[#161a20] md:hover:border-accent px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-accent md:text-zinc-100 transition-colors"
            >
              <Play className="h-3.5 w-3.5 fill-current text-accent" /> Start Live
            </button>
          ) : (
            <button
              onClick={stopAndSaveRecording}
              className="flex items-center gap-1.5 rounded-sm bg-rose-600 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-white hover:bg-rose-500 transition"
            >
              <Square className="h-3 w-3 fill-white" /> Stop & Save
            </button>
          )}
        </div>
      </div>

      {/* Live Telemetry Panel */}
      {recording && (
        <div className="panel border-accent p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 bg-rose-500 animate-pulse" />
              <span className="text-xs font-black uppercase tracking-[0.12em] text-white">
                Recording · {activeBike.model}
              </span>
              <button
                onClick={() => setGpsMode((m) => (m === "sim" ? "gps" : "sim"))}
                className="flex items-center gap-1 border border-[#303744] bg-[#0e1115] px-2 py-0.5 text-[10px] font-bold uppercase text-accent hover:border-accent"
              >
                <Navigation className="h-3 w-3" />
                {gpsMode === "gps" ? "Live GPS" : "Demo Sim"}
              </button>
            </div>
            <span className="text-sm font-bold text-accent telemetry-num">
              {mins}:{secs}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#262b34] bg-[#0e1115]">
            <LiveStat label="Speed" value={`${liveSpeed}`} unit="km/h" accent />
            <LiveStat label="Top Speed" value={`${liveTopSpeed}`} unit="km/h" />
            <LiveStat label="Distance" value={`${liveDistKm.toFixed(1)}`} unit="km" />
            <LiveStat label="Elevation" value={`${liveElev}`} unit="m" />
          </div>

          {gpsError && <p className="text-[11px] text-amber-400 mt-2">{gpsError}</p>}
          <div className="mt-4 h-24 border border-[#262b34] bg-[#0c0f13] p-2">
            <RouteSvg coords={livePath} color={activeLivery.hex} />
          </div>
        </div>
      )}

      {/* Totals Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 panel overflow-hidden">
        <TotalCell label="Runs Logged" value={String(totals.rides)} />
        <TotalCell label="Total Distance" value={`${totals.distanceKm.toLocaleString("en-IN")} km`} />
        <TotalCell label="Peak Speed" value={`${totals.topSpeed} km/h`} highlight />
        <TotalCell label="Total Climb" value={`${totals.elevationM.toLocaleString("en-IN")} m`} />
      </div>

      {/* Road Type Filters */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {ROAD_TYPES.map((rt) => (
          <button
            key={rt}
            onClick={() => setRoadFilter(rt)}
            className={`shrink-0 rounded-sm px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${
              roadFilter === rt
                ? "bg-accent text-accent-ink"
                : "border border-[#2a303b] bg-[#14171c] text-[#8a94a6] hover:text-white"
            }`}
          >
            {rt}
          </button>
        ))}
      </div>

      {/* Route Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {filteredRoutes.map((route) => {
          const veh = state.bikes.find((b) => b.id === route.bikeId);
          return (
            <article
              key={route.id}
              onClick={() => setSelectedRoute(route)}
              className="cursor-pointer panel overflow-hidden transition-colors hover:border-accent"
            >
              <div className="relative h-36 bg-[#0d1014] p-3 border-b border-[#222730]">
                <div
                  className="absolute inset-0 opacity-25"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
                    backgroundSize: "20px 20px",
                  }}
                />
                <RouteSvg coords={route.pathCoords} color={activeLivery.hex} />
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="border border-[#303744] bg-[#0b0e12] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-200">
                    {route.roadType}
                  </span>
                  <span className="border border-[#303744] bg-[#0b0e12] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#8a94a6]">
                    {route.difficulty}
                  </span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleRouteSaved(route.id);
                  }}
                  className="absolute top-3 right-3 border border-[#303744] bg-[#0b0e12] p-1.5 hover:border-accent transition"
                >
                  <Bookmark
                    className={`h-3.5 w-3.5 ${
                      route.saved ? "fill-accent text-accent" : "text-zinc-400"
                    }`}
                  />
                </button>
              </div>

              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="spec-label">
                      {veh ? `${veh.model} · ` : ""}{route.region} · {formatDateDdMm(route.date, true)}
                    </div>
                    <h2 className="text-base font-bold text-white mt-0.5">
                      {route.name}
                    </h2>
                  </div>
                  {!isSolo && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#9ca7b8] telemetry-num shrink-0">
                      <Users className="h-3 w-3" /> {route.ridersCount.toLocaleString("en-IN")}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-2 mt-4 pt-3 border-t border-[#222730]">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-2xl border border-[#323946] bg-[#14171c] shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="relative h-48 bg-[#0c0f13] p-4 border-b border-[#262b34]">
              <RouteSvg coords={selectedRoute.pathCoords} color={activeLivery.hex} strokeWidth={3} />
              <div className="absolute top-3 right-3 flex items-center gap-1.5">
                <button
                  onClick={() => exportRouteGpx(selectedRoute)}
                  className="flex items-center gap-1 border border-[#303744] bg-[#14171c] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-200 hover:border-accent hover:text-accent"
                  title="Download standard GPX file"
                >
                  <Download className="h-3 w-3" /> GPX
                </button>
                <button
                  onClick={() => setSelectedRoute(null)}
                  className="border border-[#303744] bg-[#14171c] p-1.5 text-zinc-200 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="absolute bottom-3 left-4">
                <div className="spec-label text-accent">
                  {selectedRoute.roadType} · {selectedRoute.difficulty}
                </div>
                <h2 className="text-xl font-black text-white">{selectedRoute.name}</h2>
                <p className="text-xs text-[#8a94a6]">{selectedRoute.region}</p>
              </div>
            </div>

            <div className="p-5 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#262b34] bg-[#0e1115]">
                <div className="p-3 border-r border-b sm:border-b-0 border-[#262b34]">
                  <div className="spec-label">Distance</div>
                  <div className="text-lg font-bold text-white telemetry-num">{selectedRoute.distanceKm} km</div>
                </div>
                <div className="p-3 sm:border-r border-b sm:border-b-0 border-[#262b34]">
                  <div className="spec-label">Duration</div>
                  <div className="text-lg font-bold text-white telemetry-num">{formatDuration(selectedRoute.durationMin)}</div>
                </div>
                <div className="p-3 border-r border-[#262b34]">
                  <div className="spec-label">Top Speed</div>
                  <div className="text-lg font-bold text-accent telemetry-num">{selectedRoute.topSpeedKmph} km/h</div>
                </div>
                <div className="p-3">
                  <div className="spec-label">Elev Gain</div>
                  <div className="text-lg font-bold text-white telemetry-num">{selectedRoute.elevationGainM} m</div>
                </div>
              </div>

              {selectedRoute.telemetry.length > 0 && (
                <div className="panel-inset p-4">
                  <div className="spec-label mb-3">Speed Trace (km/h)</div>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={selectedRoute.telemetry} margin={{ top: 5, right: 8, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="spdTrace" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={activeLivery.hex} stopOpacity={0.25} />
                            <stop offset="95%" stopColor={activeLivery.hex} stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="#222730" strokeDasharray="2 4" />
                        <XAxis dataKey="km" stroke="#6d7685" fontSize={11} tickFormatter={(v) => `${v}km`} />
                        <YAxis stroke="#6d7685" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#101317",
                            border: "1px solid #323946",
                            borderRadius: "2px",
                            fontSize: "12px",
                          }}
                        />
                        <Area
                          type="linear"
                          dataKey="speedKmph"
                          name="Speed (km/h)"
                          stroke={activeLivery.hex}
                          strokeWidth={2}
                          fill="url(#spdTrace)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {!isSolo && selectedRoute.communityBestTimeMin && (
                <div className="panel-inset p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Trophy className="h-5 w-5 text-accent shrink-0" />
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-white">
                        Segment Benchmark
                      </div>
                      <div className="text-xs text-[#8a94a6] mt-0.5 telemetry-num">
                        Best: {formatDuration(selectedRoute.communityBestTimeMin)} · Avg: {selectedRoute.communityAvgSpeedKmph} km/h
                      </div>
                    </div>
                  </div>
                  <div className="text-xs font-bold text-white telemetry-num flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-accent" />
                    You: {formatDuration(selectedRoute.durationMin)}
                  </div>
                </div>
              )}

              {selectedRoute.notes && (
                <p className="text-xs text-zinc-300 leading-relaxed panel-inset p-3.5">
                  {selectedRoute.notes}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Manual Run Modal */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md border border-[#323946] bg-[#14171c] p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#262b34]">
              <h2 className="text-sm font-black uppercase tracking-[0.12em] text-white">Log a Run</h2>
              <button onClick={() => setShowManualModal(false)} className="p-1 text-[#7c8594] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleManualSave} className="space-y-3">
              <div>
                <label className="spec-label block mb-1.5">Route Name</label>
                <input type="text" required value={mName} onChange={(e) => setMName(e.target.value)} placeholder="e.g. Tamhini Ghat Loop" className={inputCls} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="spec-label block mb-1.5">Region</label>
                  <input type="text" value={mRegion} onChange={(e) => setMRegion(e.target.value)} placeholder="Pune, MH" className={inputCls} />
                </div>
                <div>
                  <label className="spec-label block mb-1.5">Surface / Type</label>
                  <select value={mType} onChange={(e) => setMType(e.target.value as RoadType)} className={inputCls}>
                    {ROAD_TYPES.filter((x) => x !== "All").map((rt) => (
                      <option key={rt} value={rt}>{rt}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="spec-label block mb-1.5">Distance (km)</label>
                  <input type="number" value={mDist} onChange={(e) => setMDist(e.target.value)} className={`${inputCls} telemetry-num`} />
                </div>
                <div>
                  <label className="spec-label block mb-1.5">Duration (min)</label>
                  <input type="number" value={mDur} onChange={(e) => setMDur(e.target.value)} className={`${inputCls} telemetry-num`} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="spec-label block mb-1.5">Top Speed (km/h)</label>
                  <input type="number" value={mTop} onChange={(e) => setMTop(e.target.value)} className={`${inputCls} telemetry-num`} />
                </div>
                <div>
                  <label className="spec-label block mb-1.5">Elevation (m)</label>
                  <input type="number" value={mElev} onChange={(e) => setMElev(e.target.value)} className={`${inputCls} telemetry-num`} />
                </div>
              </div>
              <div>
                <label className="spec-label block mb-1.5">Notes</label>
                <input type="text" value={mNotes} onChange={(e) => setMNotes(e.target.value)} placeholder="Road condition, fuel stops" className={inputCls} />
              </div>
              <button type="submit" className="w-full rounded-sm bg-accent hover:bg-accent-hover py-2.5 text-xs font-bold uppercase tracking-widest text-accent-ink mt-2">
                Save Run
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

function RouteSvg({
  coords,
  color,
  strokeWidth = 2.4,
}: {
  coords: [number, number][];
  color: string;
  strokeWidth?: number;
}) {
  if (coords.length < 2) return null;
  const pts = coords.map(([x, y]) => `${x},${y}`).join(" ");
  const start = coords[0];
  const end = coords[coords.length - 1];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full relative z-10">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="square"
        strokeLinejoin="miter"
        points={pts}
      />
      <rect x={start[0] - 2} y={start[1] - 2} width="4" height="4" fill="#10B981" />
      <rect x={end[0] - 2.2} y={end[1] - 2.2} width="4.4" height="4.4" fill={color} stroke="#0d0f12" strokeWidth="0.8" />
    </svg>
  );
}

function TotalCell({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="p-4 border-r border-b lg:border-b-0 border-[#262b34] last:border-r-0">
      <div className="spec-label">{label}</div>
      <div className={`text-lg sm:text-xl font-bold telemetry-num mt-1 ${highlight ? "text-accent" : "text-white"}`}>
        {value}
      </div>
    </div>
  );
}

function LiveStat({ label, value, unit, accent }: { label: string; value: string; unit: string; accent?: boolean }) {
  return (
    <div className="p-3 border-r border-b sm:border-b-0 border-[#262b34] last:border-r-0">
      <div className="spec-label">{label}</div>
      <div className={`text-2xl font-bold telemetry-num mt-0.5 ${accent ? "text-accent" : "text-white"}`}>
        {value} <span className="text-[11px] font-normal text-[#6d7685]">{unit}</span>
      </div>
    </div>
  );
}

function MiniStat({ label, value, unit, highlight }: { label: string; value: string; unit?: string; highlight?: boolean }) {
  return (
    <div>
      <div className="spec-label">{label}</div>
      <div className={`text-xs font-bold telemetry-num mt-0.5 ${highlight ? "text-accent" : "text-zinc-100"}`}>
        {value}
        {unit ? <span className="text-[9px] font-normal text-[#6d7685]"> {unit}</span> : null}
      </div>
    </div>
  );
}
