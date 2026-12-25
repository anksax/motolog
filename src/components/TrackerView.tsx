"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Bike as BikeIcon,
  Calendar,
  CalendarPlus,
  Car,
  Download,
  CheckCircle2,
  FileText,
  Fuel,
  Paperclip,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  Wrench,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "@/lib/store";
import { COMMUNITY_BENCHMARKS } from "@/lib/seed-data";
import {
  computeFuelStats,
  computeServiceStats,
  evaluateReminder,
  formatDateDdMm,
  formatInr,
} from "@/lib/metrics";
import { Attachment, DocumentCategory, FuelGrade, FuelLog, ServiceCategory } from "@/lib/types";
import { AttachmentPicker, AttachmentViewerModal } from "./AttachmentModal";
import { evaluateDocumentExpiry } from "@/lib/files";
import { exportCalendarIcs, exportFuelCsv, exportServiceCsv } from "@/lib/export";
import { detectVehicleAnomalies } from "@/lib/intelligence";
import { openVehiclePassport } from "@/lib/passport";
import { AnalyticsView } from "./AnalyticsView";

const FUEL_GRADES: FuelGrade[] = ["Regular", "XP95", "Power95", "V-Power", "Speed97", "Diesel", "E20"];

type SubTab = "overview" | "fuel" | "service" | "analytics" | "docs" | "compare";

const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  "Insurance",
  "RC",
  "PUC",
  "Driving License",
  "Warranty",
  "Road Tax",
  "Other",
];

const SERVICE_CATEGORIES: ServiceCategory[] = [
  "Periodic Service",
  "Engine Oil",
  "Chain & Sprocket",
  "Brakes",
  "Tyres",
  "Alignment & Balancing",
  "Battery & Electrical",
  "Suspension",
  "Other",
];

export function TrackerView({
  quickAction,
}: {
  quickAction?: { kind: "fuel" | "service" | "reminder" | "document"; nonce: number } | null;
}) {
  const {
    state,
    activeBike,
    activeLivery,
    addFuelLog,
    updateFuelReceipt,
    deleteFuelLog,
    addServiceLog,
    updateServiceReceipt,
    deleteServiceLog,
    addReminder,
    completeReminder,
    deleteReminder,
    addDocument,
    updateDocumentAttachment,
    deleteDocument,
  } = useApp();

  const isSolo = state.personalMode;
  const [subTab, setSubTab] = useState<SubTab>("overview");
  const effectiveSubTab: SubTab = isSolo && subTab === "compare" ? "overview" : subTab;
  const [modal, setModal] = useState<"fuel" | "service" | "reminder" | "document" | null>(null);
  const [viewer, setViewer] = useState<{
    kind: "fuel" | "service" | "document";
    id: string;
    title: string;
    subtitle?: string;
  } | null>(null);

  const bikeFuelLogs = useMemo(
    () => state.fuelLogs.filter((l) => l.bikeId === activeBike.id),
    [state.fuelLogs, activeBike.id]
  );
  const bikeServiceLogs = useMemo(
    () =>
      state.serviceLogs
        .filter((l) => l.bikeId === activeBike.id)
        .sort((a, b) => b.odometerKm - a.odometerKm),
    [state.serviceLogs, activeBike.id]
  );
  const bikeReminders = useMemo(
    () => state.reminders.filter((r) => r.bikeId === activeBike.id),
    [state.reminders, activeBike.id]
  );
  const bikeDocuments = useMemo(
    () => state.documents.filter((d) => d.bikeId === activeBike.id),
    [state.documents, activeBike.id]
  );
  const bikeExpenses = useMemo(
    () =>
      state.expenses
        .filter((e) => e.bikeId === activeBike.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.expenses, activeBike.id]
  );
  const extraSpend = useMemo(
    () => bikeExpenses.reduce((a, b) => a + b.amount, 0),
    [bikeExpenses]
  );
  const evaluatedDocs = useMemo(
    () =>
      bikeDocuments.map((doc) => ({
        doc,
        expiry: evaluateDocumentExpiry(doc.expiryDate),
      })),
    [bikeDocuments]
  );
  const docAlertCount = evaluatedDocs.filter(
    (d) => d.expiry.status === "expired" || d.expiry.status === "expiring"
  ).length;

  const fuelStats = useMemo(() => computeFuelStats(bikeFuelLogs), [bikeFuelLogs]);
  const serviceStats = useMemo(
    () => computeServiceStats(bikeServiceLogs),
    [bikeServiceLogs]
  );
  const benchmark = COMMUNITY_BENCHMARKS[activeBike.modelId];
  const healthAlerts = useMemo(
    () =>
      detectVehicleAnomalies({
        fuelLogs: bikeFuelLogs,
        serviceLogs: bikeServiceLogs,
        reminders: bikeReminders,
        documents: bikeDocuments,
        currentOdometerKm: activeBike.currentOdometerKm,
        benchmark: isSolo ? undefined : benchmark,
      }),
    [bikeFuelLogs, bikeServiceLogs, bikeReminders, bikeDocuments, activeBike.currentOdometerKm, isSolo, benchmark]
  );

  const evaluatedReminders = useMemo(
    () =>
      bikeReminders
        .map((r) => ({
          reminder: r,
          eval: evaluateReminder(r, activeBike.currentOdometerKm),
        }))
        .sort((a, b) => b.eval.progressPct - a.eval.progressPct),
    [bikeReminders, activeBike.currentOdometerKm]
  );

  const urgentCount = evaluatedReminders.filter(
    (x) => x.eval.status === "overdue" || x.eval.status === "due-soon"
  ).length;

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

  // Fuel form state
  const [fDate, setFDate] = useState(new Date().toISOString().slice(0, 10));
  const [fOdo, setFOdo] = useState(String(activeBike.currentOdometerKm + 260));
  const [fLitres, setFLitres] = useState(activeBike.kind === "car" ? "32" : "10.5");
  const [fPrice, setFPrice] = useState("103.5");
  const [fTotal, setFTotal] = useState(activeBike.kind === "car" ? "3312" : "1087");
  const [fFullTank, setFFullTank] = useState(true);
  const [fMissedPrev, setFMissedPrev] = useState(false);
  const [fGrade, setFGrade] = useState<FuelGrade>(
    activeBike.fuelType === "Diesel" ? "Diesel" : "XP95"
  );
  const [fMode, setFMode] = useState<FuelLog["ridingMode"]>("Mixed");
  const [fStation, setFStation] = useState("IndianOil XP95");
  const [fNote, setFNote] = useState("");
  const [fReceipt, setFReceipt] = useState<Attachment | undefined>(undefined);

  function prefillFuelForm() {
    const last = fuelStats.sorted[fuelStats.sorted.length - 1];
    const rate = last ? last.pricePerLitre : 103.5;
    const vol = activeBike.kind === "car" ? 32 : 10.5;
    setFOdo(String(activeBike.currentOdometerKm + (activeBike.kind === "car" ? 420 : 240)));
    setFPrice(String(rate));
    setFLitres(String(vol));
    setFTotal(String(Math.round(rate * vol)));
    setFStation(last ? last.station : "IndianOil XP95");
    setFGrade(last?.fuelGrade ?? (activeBike.fuelType === "Diesel" ? "Diesel" : "Regular"));
    setFFullTank(true);
    setFMissedPrev(false);
  }

  function onLitresChange(val: string) {
    setFLitres(val);
    const l = Number(val);
    const p = Number(fPrice);
    if (l > 0 && p > 0) setFTotal(String(Math.round(l * p)));
  }

  function onPriceChange(val: string) {
    setFPrice(val);
    const p = Number(val);
    const l = Number(fLitres);
    const t = Number(fTotal);
    if (p > 0 && l > 0) setFTotal(String(Math.round(l * p)));
    else if (p > 0 && t > 0) setFLitres((t / p).toFixed(2));
  }

  function onTotalChange(val: string) {
    setFTotal(val);
    const t = Number(val);
    const p = Number(fPrice);
    const l = Number(fLitres);
    if (t > 0 && p > 0) setFLitres((t / p).toFixed(2));
    else if (t > 0 && l > 0) setFPrice((t / l).toFixed(2));
  }

  // Service form state
  const [sDate, setSDate] = useState(new Date().toISOString().slice(0, 10));
  const [sOdo, setSOdo] = useState(String(activeBike.currentOdometerKm));
  const [sTitle, setSTitle] = useState("");
  const [sCategory, setSCategory] = useState<ServiceCategory>("Periodic Service");
  const [sWorkshop, setSWorkshop] = useState("Authorized Service Center");
  const [sParts, setSParts] = useState("1800");
  const [sLabor, setSLabor] = useState("600");
  const [sNotes, setSNotes] = useState("");
  const [sReceipt, setSReceipt] = useState<Attachment | undefined>(undefined);

  // Document form state
  const [dCategory, setDCategory] = useState<DocumentCategory>("Insurance");
  const [dTitle, setDTitle] = useState("");
  const [dNumber, setDNumber] = useState("");
  const [dIssuer, setDIssuer] = useState("");
  const [dIssueDate, setDIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [dExpiryDate, setDExpiryDate] = useState("");
  const [dNotes, setDNotes] = useState("");
  const [dAttachment, setDAttachment] = useState<Attachment | undefined>(undefined);

  // Reminder form state
  const [rTitle, setRTitle] = useState("");
  const [rCategory, setRCategory] = useState<ServiceCategory | "Insurance" | "PUC">(
    activeBike.kind === "car" ? "Alignment & Balancing" : "Chain & Sprocket"
  );
  const [rIntervalKm, setRIntervalKm] = useState(activeBike.kind === "car" ? "5000" : "500");
  const [rIntervalMonths, setRIntervalMonths] = useState("");
  const [rEstCost, setREstCost] = useState(activeBike.kind === "car" ? "1200" : "300");

  function openFuelModal() {
    prefillFuelForm();
    setModal("fuel");
  }

  function openServiceModal() {
    setSOdo(String(activeBike.currentOdometerKm));
    setModal("service");
  }

  useEffect(() => {
    if (!quickAction) return;
    if (quickAction.kind === "fuel") {
      prefillFuelForm();
      setModal("fuel");
    } else if (quickAction.kind === "service") {
      setSOdo(String(activeBike.currentOdometerKm));
      setModal("service");
    } else if (quickAction.kind === "reminder") {
      setModal("reminder");
    } else if (quickAction.kind === "document") {
      setSubTab("docs");
      setModal("document");
    }
  }, [quickAction, activeBike.currentOdometerKm, activeBike.kind]);

  function handleAddFuel(e: React.FormEvent) {
    e.preventDefault();
    const litres = Number(fLitres);
    const pricePerLitre = Number(fPrice);
    if (!litres || !pricePerLitre) return;
    addFuelLog({
      bikeId: activeBike.id,
      date: fDate,
      odometerKm: Number(fOdo) || activeBike.currentOdometerKm,
      litres,
      pricePerLitre,
      totalCost: Math.round(Number(fTotal) || litres * pricePerLitre),
      isFullTank: fFullTank,
      missedPrevious: fMissedPrev || undefined,
      fuelGrade: fGrade,
      station: fStation.trim() || "Fuel Station",
      ridingMode: fMode,
      note: fNote.trim() || undefined,
      receipt: fReceipt,
    });
    setFNote("");
    setFReceipt(undefined);
    setModal(null);
  }

  function handleAddService(e: React.FormEvent) {
    e.preventDefault();
    const partsCost = Number(sParts) || 0;
    const laborCost = Number(sLabor) || 0;
    addServiceLog({
      bikeId: activeBike.id,
      date: sDate,
      odometerKm: Number(sOdo) || activeBike.currentOdometerKm,
      category: sCategory,
      title: sTitle.trim() || sCategory,
      workshop: sWorkshop.trim() || "Workshop",
      partsCost,
      laborCost,
      totalCost: partsCost + laborCost,
      notes: sNotes.trim() || undefined,
      receipt: sReceipt,
    });
    setSTitle("");
    setSNotes("");
    setSReceipt(undefined);
    setModal(null);
  }

  function handleAddReminder(e: React.FormEvent) {
    e.preventDefault();
    const intervalKm = rIntervalKm ? Number(rIntervalKm) : undefined;
    const intervalMonths = rIntervalMonths ? Number(rIntervalMonths) : undefined;
    if (!intervalKm && !intervalMonths) return;
    addReminder({
      bikeId: activeBike.id,
      title: rTitle.trim() || rCategory,
      category: rCategory,
      intervalKm,
      lastDoneOdometerKm: intervalKm ? activeBike.currentOdometerKm : undefined,
      intervalMonths,
      lastDoneDate: new Date().toISOString().slice(0, 10),
      estimatedCost: Number(rEstCost) || undefined,
    });
    setRTitle("");
    setModal(null);
  }

  function handleAddDocument(e: React.FormEvent) {
    e.preventDefault();
    addDocument({
      bikeId: activeBike.id,
      category: dCategory,
      title: dTitle.trim() || `${dCategory} Document`,
      documentNumber: dNumber.trim().toUpperCase() || "—",
      issuer: dIssuer.trim() || undefined,
      issueDate: dIssueDate || undefined,
      expiryDate: dExpiryDate || undefined,
      notes: dNotes.trim() || undefined,
      attachment: dAttachment,
    });
    setDTitle("");
    setDNumber("");
    setDIssuer("");
    setDExpiryDate("");
    setDNotes("");
    setDAttachment(undefined);
    setSubTab("docs");
    setModal(null);
  }

  const activeViewerAttachment = useMemo(() => {
    if (!viewer) return undefined;
    if (viewer.kind === "fuel") {
      return state.fuelLogs.find((l) => l.id === viewer.id)?.receipt;
    }
    if (viewer.kind === "service") {
      return state.serviceLogs.find((l) => l.id === viewer.id)?.receipt;
    }
    return state.documents.find((d) => d.id === viewer.id)?.attachment;
  }, [viewer, state.fuelLogs, state.serviceLogs, state.documents]);

  const chartData = fuelStats.points.map((p) => ({
    label: formatDateDdMm(p.date),
    mileage: p.mileageKmpl,
    community: benchmark.avgMileageKmpl,
    odo: p.odometerKm,
  }));

  const VehicleIcon = activeBike.kind === "car" ? Car : BikeIcon;

  return (
    <div className="space-y-5">
      {/* Rugged Vehicle Spec Header Plate */}
      <section className="panel overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5">
          <div className="flex items-start gap-4">
            <div className="w-1.5 self-stretch bg-accent shrink-0 transition-colors duration-300" />
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#8a94a6]">
                <VehicleIcon className="h-3.5 w-3.5 text-accent" />
                <span>{activeBike.kind === "car" ? "Automobile" : "Motorcycle"}</span>
                <span>·</span>
                <span>{activeBike.brand}</span>
                <span>·</span>
                <span>{activeBike.year}</span>
                <span className="ml-1 border border-[#323946] bg-[#0d1014] px-2 py-0.5 text-[10px] tracking-[0.1em] text-zinc-200 telemetry-num">
                  {activeBike.registrationNo}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-1.5">
                {activeBike.model}{" "}
                <span className="text-[#5e6778] font-semibold text-lg uppercase tracking-wider">
                  / {activeBike.nickname}
                </span>
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#8a94a6] mt-2 telemetry-num">
                <span>{activeBike.engineLabel}</span>
                <span>{activeBike.transmission}</span>
                <span>{activeBike.fuelType}</span>
                <span>{activeBike.tankCapacityL}L Tank</span>
                <span>{activeBike.color}</span>
              </div>
            </div>
          </div>

          {/* Mobile: prominent easy-tap buttons | Desktop: calm understated controls */}
          <div className="grid grid-cols-3 gap-2 md:hidden w-full">
            <button
              onClick={openFuelModal}
              className="flex items-center justify-center gap-1.5 rounded-sm bg-accent py-2.5 text-[11px] font-bold uppercase tracking-[0.06em] text-accent-ink active:scale-[0.98] transition"
            >
              <Fuel className="h-3.5 w-3.5" />
              Fuel
            </button>
            <button
              onClick={openServiceModal}
              className="flex items-center justify-center gap-1.5 rounded-sm border border-[#313845] bg-[#1a1f26] py-2.5 text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-100 active:scale-[0.98] transition"
            >
              <Wrench className="h-3.5 w-3.5 text-accent" />
              Service
            </button>
            <button
              onClick={() => setModal("reminder")}
              className="flex items-center justify-center gap-1.5 rounded-sm border border-[#313845] bg-[#1a1f26] py-2.5 text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-200 active:scale-[0.98] transition"
            >
              <Bell className="h-3.5 w-3.5 text-[#8c95a6]" />
              Alert
            </button>
          </div>

          <div className="hidden md:flex items-center gap-3 shrink-0 text-[11px] font-semibold text-[#7c8594]">
            <button
              onClick={openFuelModal}
              className="flex items-center gap-1 hover:text-white transition"
            >
              <Plus className="h-3 w-3 text-accent" /> Fuel
            </button>
            <span className="text-[#2b313c]">/</span>
            <button
              onClick={openServiceModal}
              className="flex items-center gap-1 hover:text-white transition"
            >
              <Plus className="h-3 w-3 text-accent" /> Service
            </button>
            <span className="text-[#2b313c]">/</span>
            <button
              onClick={() => setModal("reminder")}
              className="flex items-center gap-1 hover:text-white transition"
            >
              <Plus className="h-3 w-3 text-accent" /> Alert
            </button>
            <span className="text-[#2b313c]">|</span>
            <button
              onClick={() =>
                openVehiclePassport({
                  vehicle: activeBike,
                  fuelLogs: bikeFuelLogs,
                  serviceLogs: bikeServiceLogs,
                  documents: bikeDocuments,
                })
              }
              className="flex items-center gap-1 text-zinc-200 hover:text-accent transition"
              title="Open printable buyer-ready Vehicle History Passport (PDF)"
            >
              <FileText className="h-3 w-3 text-accent" /> Passport PDF
            </button>
          </div>
        </div>

        {/* Hairline Structural KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-[#262b34] bg-[#101317]">
          <StripMetric
            label="Odometer"
            value={activeBike.currentOdometerKm.toLocaleString("en-IN")}
            unit="km"
            sub={`+${fuelStats.trackedDistance.toLocaleString("en-IN")} km tracked`}
          />
          <StripMetric
            label="Avg Economy"
            value={fuelStats.avgMileage > 0 ? `${fuelStats.avgMileage}` : "—"}
            unit="km/L"
            sub={
              fuelStats.avgMileage > 0
                ? isSolo
                  ? `Best ${fuelStats.bestMileage} km/L`
                  : `${mileageDelta >= 0 ? "+" : ""}${mileageDelta} vs peers`
                : "Need 2 fills"
            }
            subTone={isSolo ? "good" : mileageDelta >= 0 ? "good" : "warn"}
            highlight
          />
          <StripMetric
            label="Fuel / Service Spend"
            value={formatInr(fuelStats.totalFuelSpend + serviceStats.totalServiceSpend)}
            sub={`${formatInr(fuelStats.totalFuelSpend)} fuel · ${formatInr(serviceStats.totalServiceSpend)} srv`}
          />
          <StripMetric
            label="Running Cost"
            value={`₹${totalCostPerKm}`}
            unit="/km"
            sub={isSolo ? `${fuelStats.totalLitres} L logged` : `Peer avg ₹${benchmark.avgCostPerKmInr}/km`}
            subTone={isSolo ? undefined : totalCostPerKm <= benchmark.avgCostPerKmInr ? "good" : "warn"}
          />
        </div>
      </section>

      {/* Section Sub-Tabs */}
      <div className="flex items-center border-b border-[#262b34] overflow-x-auto">
        {[
          { id: "overview" as SubTab, label: "Dash" },
          { id: "fuel" as SubTab, label: `Fuel Log (${bikeFuelLogs.length})` },
          {
            id: "service" as SubTab,
            label: "Service & Alerts",
            badge: urgentCount > 0 ? urgentCount : undefined,
          },
          { id: "analytics" as SubTab, label: "Analytics" },
          {
            id: "docs" as SubTab,
            label: `Docs (${bikeDocuments.length})`,
            badge: docAlertCount > 0 ? docAlertCount : undefined,
          },
          ...(!isSolo ? [{ id: "compare" as SubTab, label: "Peer Data" }] : []),
        ].map((tab) => {
          const isActive = effectiveSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`relative shrink-0 flex items-center gap-2 px-4 py-2.5 text-xs font-bold uppercase tracking-[0.1em] transition-colors ${
                isActive ? "text-white" : "text-[#717a8a] hover:text-zinc-200"
              }`}
            >
              {tab.label}
              {tab.badge && (
                <span className="rounded-sm bg-accent px-1.5 py-0.5 text-[9px] font-black text-accent-ink leading-none">
                  {tab.badge}
                </span>
              )}
              {isActive && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-accent transition-colors duration-300" />
              )}
            </button>
          );
        })}
      </div>

      {/* DASH OVERVIEW */}
      {effectiveSubTab === "overview" && (
        <div className="space-y-4">
          {/* Auto Anomaly & Vehicle Health Strip */}
          {healthAlerts.length > 0 && (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {healthAlerts.slice(0, 3).map((al) => (
                <div
                  key={al.id}
                  className={`panel p-3.5 border-l-[3px] ${
                    al.severity === "critical"
                      ? "border-l-rose-500"
                      : al.severity === "warning"
                      ? "border-l-amber-400"
                      : "border-l-emerald-400"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="spec-label">{al.category} Alert</span>
                    <span
                      className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 ${
                        al.severity === "critical"
                          ? "bg-rose-500/20 text-rose-300"
                          : al.severity === "warning"
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-emerald-500/20 text-emerald-300"
                      }`}
                    >
                      {al.severity === "info" ? "Insight" : al.severity}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-white mt-1.5">{al.title}</div>
                  <p className="text-[11px] text-[#c8d0dc] mt-0.5 leading-snug">{al.detail}</p>
                </div>
              ))}
            </div>
          )}

        <div className="grid gap-4 lg:grid-cols-12">
          {/* Efficiency Arc Gauge */}
          <div className="lg:col-span-4 panel p-5 flex flex-col justify-between">
            <div>
              <div className="spec-label">Efficiency Gauge</div>
              <div className="text-sm font-bold text-white mt-0.5">
                {isSolo ? `${activeBike.model} Economy Dial` : `${activeBike.model} vs Peer Baseline`}
              </div>
            </div>
            <div className="my-2">
              <EfficiencyDial
                value={fuelStats.avgMileage || benchmark.avgMileageKmpl}
                peerAvg={isSolo ? undefined : benchmark.avgMileageKmpl}
                max={Math.ceil(Math.max(fuelStats.bestMileage, benchmark.top10MileageKmpl) * 1.15)}
                accentHex={activeLivery.hex}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#222730] text-center">
              <div>
                <div className="spec-label">City</div>
                <div className="text-xs font-bold text-zinc-200 telemetry-num mt-0.5">
                  {fuelStats.cityMileage || benchmark.cityMileageKmpl}
                </div>
              </div>
              <div className="border-x border-[#222730]">
                <div className="spec-label">Hwy</div>
                <div className="text-xs font-bold text-zinc-200 telemetry-num mt-0.5">
                  {fuelStats.highwayMileage || benchmark.highwayMileageKmpl}
                </div>
              </div>
              <div>
                <div className="spec-label">Best</div>
                <div className="text-xs font-bold text-accent telemetry-num mt-0.5">
                  {fuelStats.bestMileage || "—"}
                </div>
              </div>
            </div>
          </div>

          {/* Mileage Trend Graph */}
          <div className="lg:col-span-8 panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <div className="spec-label">Telemetry History</div>
                <h2 className="text-base font-bold text-white mt-0.5">
                  Tank-to-Tank Fuel Economy (km/L)
                </h2>
              </div>
              <div className="flex items-center gap-4 text-[11px] text-[#8a94a6]">
                <span className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-[1px]"
                    style={{ backgroundColor: activeLivery.hex }}
                  />
                  Recorded
                </span>
                {!isSolo && (
                  <span className="flex items-center gap-1.5">
                    <span className="h-[2px] w-3 bg-[#9ca7b8]" />
                    Peer Avg ({benchmark.avgMileageKmpl})
                  </span>
                )}
              </div>
            </div>

            {chartData.length > 0 ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                    <defs>
                      <linearGradient id="econFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={activeLivery.hex} stopOpacity={0.22} />
                        <stop offset="95%" stopColor={activeLivery.hex} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#222730" strokeDasharray="2 4" />
                    <XAxis
                      dataKey="label"
                      stroke="#6d7685"
                      fontSize={11}
                      tickLine={false}
                      axisLine={{ stroke: "#262b34" }}
                    />
                    <YAxis
                      stroke="#6d7685"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      domain={["auto", "auto"]}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#101317",
                        border: "1px solid #323946",
                        borderRadius: "2px",
                        fontSize: "12px",
                      }}
                      formatter={(val: number) => [`${val} km/L`, "Economy"]}
                    />
                    {!isSolo && (
                      <ReferenceLine
                        y={benchmark.avgMileageKmpl}
                        stroke="#9ca7b8"
                        strokeDasharray="4 4"
                        strokeWidth={1.4}
                      />
                    )}
                    <Area
                      type="linear"
                      dataKey="mileage"
                      stroke={activeLivery.hex}
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#econFill)"
                      dot={{ r: 3.5, fill: "#0d0f12", stroke: activeLivery.hex, strokeWidth: 2 }}
                      activeDot={{ r: 5, fill: activeLivery.hex, stroke: "#fff", strokeWidth: 1.5 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-52 flex flex-col items-center justify-center text-center text-[#7c8594]">
                <Fuel className="h-7 w-7 text-[#3f4654] mb-2" />
                <p className="text-sm font-semibold text-zinc-300">
                  Log 2 fuel fills to plot economy curve
                </p>
              </div>
            )}
          </div>

          {/* Maintenance Schedule Strip */}
          <div className={`panel p-5 ${isSolo ? "lg:col-span-12" : "lg:col-span-7"}`}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="spec-label">Maintenance Schedule</div>
                <h2 className="text-sm font-bold text-white mt-0.5">Active Service Intervals</h2>
              </div>
              <button
                onClick={() => setSubTab("service")}
                className="text-[11px] font-bold uppercase tracking-wider text-accent hover:underline"
              >
                Open All
              </button>
            </div>
            <div className="space-y-3">
              {evaluatedReminders.slice(0, 4).map(({ reminder, eval: st }) => (
                <div key={reminder.id} className="panel-inset p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-zinc-100">{reminder.title}</span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider telemetry-num ${
                        st.status === "overdue"
                          ? "text-rose-400"
                          : st.status === "due-soon"
                          ? "text-amber-400"
                          : "text-emerald-400"
                      }`}
                    >
                      {st.label}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full bg-[#1e232b]">
                    <div
                      className={`h-full ${
                        st.status === "overdue"
                          ? "bg-rose-500"
                          : st.status === "due-soon"
                          ? "bg-amber-500"
                          : "bg-accent"
                      }`}
                      style={{ width: `${Math.max(5, st.progressPct)}%` }}
                    />
                  </div>
                </div>
              ))}
              {evaluatedReminders.length === 0 && (
                <p className="text-xs text-[#6d7685]">No intervals scheduled for this vehicle.</p>
              )}
            </div>
          </div>

          {/* Peer Summary Box (hidden in Solo mode) */}
          {!isSolo && (
          <div className="lg:col-span-5 panel p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="spec-label">Community Registry</span>
                <Users className="h-4 w-4 text-accent" />
              </div>
              <h2 className="text-base font-bold text-white mt-1">
                {benchmark.sampleSize.toLocaleString("en-IN")} {activeBike.model} Owners
              </h2>
              <p className="text-xs text-[#8a94a6] mt-1 leading-relaxed">
                Real-world economy, annual maintenance spend, and recurring weak points reported by owners running the same platform.
              </p>

              <div className="mt-4 space-y-2.5 border-t border-[#222730] pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#8a94a6]">Peer Avg Economy</span>
                  <span className="font-bold text-white telemetry-num">
                    {benchmark.avgMileageKmpl} km/L
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#8a94a6]">Annual Service Avg</span>
                  <span className="font-bold text-white telemetry-num">
                    {formatInr(benchmark.avgAnnualServiceInr)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#8a94a6]">Avg Cost per km</span>
                  <span className="font-bold text-white telemetry-num">
                    ₹{benchmark.avgCostPerKmInr}/km
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={() => setSubTab("compare")}
              className="mt-5 w-full rounded-sm border border-[#323946] bg-[#1a1f27] py-2 text-[11px] font-bold uppercase tracking-[0.1em] text-white hover:border-accent-soft transition"
            >
              Inspect Peer Comparison
            </button>
          </div>
          )}
        </div>
        </div>
      )}

      {/* FUEL LOG */}
      {subTab === "fuel" && (
        <div className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#262b34] px-5 py-4">
            <div>
              <div className="spec-label">Ledger</div>
              <h2 className="text-base font-bold text-white">Fuel Fill History</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => exportFuelCsv(activeBike, bikeFuelLogs)}
                className="flex items-center gap-1 rounded-sm border border-[#2f3642] bg-[#161a20] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-300 hover:border-accent hover:text-white transition"
                title="Export Fuel Log CSV"
              >
                <Download className="h-3 w-3" /> CSV
              </button>
              <button
                onClick={openFuelModal}
                className="flex items-center gap-1.5 rounded-sm bg-accent px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-accent-ink hover:bg-accent-hover transition"
              >
                <Plus className="h-3.5 w-3.5" /> Add Fill
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#262b34] bg-[#101317] text-[10px] font-bold uppercase tracking-[0.12em] text-[#7c8594]">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-4 py-3">Odometer</th>
                  <th className="px-4 py-3">Volume</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3 hidden sm:table-cell">Station</th>
                  <th className="px-4 py-3 text-right">Economy</th>
                  <th className="px-4 py-3 text-right">Cost</th>
                  <th className="px-3 py-3 text-center">Bill</th>
                  <th className="px-3 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f242d] text-xs">
                {[...fuelStats.sorted].reverse().map((log) => {
                  const pt = fuelStats.points.find((p) => p.id === log.id);
                  return (
                    <tr key={log.id} className="hover:bg-[#191d24] transition">
                      <td className="px-5 py-3 telemetry-num text-[#8a94a6]">{formatDateDdMm(log.date, true)}</td>
                      <td className="px-4 py-3 font-bold text-white telemetry-num">
                        {log.odometerKm.toLocaleString("en-IN")} km
                      </td>
                      <td className="px-4 py-3 telemetry-num text-zinc-300">
                        {log.litres} L @ ₹{log.pricePerLitre}
                      </td>
                      <td className="px-4 py-3">
                        <span className="border border-[#2f3642] bg-[#0e1115] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-zinc-300">
                          {log.ridingMode}
                        </span>
                        {log.fuelGrade && (
                          <span className="ml-1 text-[10px] text-[#7c8594]">
                            {log.fuelGrade}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell text-[#8a94a6] max-w-[180px] truncate">
                        {log.station}
                      </td>
                      <td className="px-4 py-3 text-right font-bold telemetry-num text-accent">
                        {pt ? (
                          <span>
                            {pt.mileageKmpl} km/L
                            {pt.includedPartials > 0 && (
                              <span className="block text-[9px] font-normal text-[#7c8594]">
                                +{pt.includedPartials} partial
                              </span>
                            )}
                          </span>
                        ) : !log.isFullTank ? (
                          <span className="text-[10px] text-[#7c8594]">PARTIAL</span>
                        ) : log.missedPrevious ? (
                          <span className="text-[10px] text-amber-400">RESET</span>
                        ) : (
                          "BASE"
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-white telemetry-num">
                        {formatInr(log.totalCost)}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <button
                          onClick={() =>
                            setViewer({
                              kind: "fuel",
                              id: log.id,
                              title: `Fuel Receipt · ${log.odometerKm.toLocaleString("en-IN")} km`,
                              subtitle: `${formatDateDdMm(log.date, true)} · ${log.litres} L · ${formatInr(log.totalCost)}`,
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[10px] font-bold uppercase transition ${
                            log.receipt
                              ? "border-accent-soft bg-accent-soft text-accent"
                              : "border-[#2a303b] text-[#6d7685] hover:text-zinc-200 hover:border-[#3c4452]"
                          }`}
                          title={log.receipt ? "View receipt" : "Attach receipt"}
                        >
                          <Paperclip className="h-3 w-3" />
                          {log.receipt ? "View" : "Add"}
                        </button>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <button
                          onClick={() => deleteFuelLog(log.id)}
                          className="p-1 text-[#5c6575] hover:text-rose-400 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {fuelStats.sorted.length === 0 && (
              <div className="p-10 text-center text-xs text-[#6d7685]">
                No fuel entries recorded for {activeBike.model}.
              </div>
            )}
          </div>
        </div>
      )}

      {/* SERVICE & ALERTS */}
      {subTab === "service" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="panel p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="spec-label">Intervals</div>
                <h2 className="text-base font-bold text-white">Service Alerts</h2>
              </div>
              <button
                onClick={() => setModal("reminder")}
                className="flex items-center gap-1 rounded-sm border border-[#323946] bg-[#1b2028] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white hover:bg-[#242b36]"
              >
                <Plus className="h-3.5 w-3.5" /> Add Alert
              </button>
            </div>
            <div className="space-y-3">
              {evaluatedReminders.map(({ reminder, eval: st }) => (
                <div key={reminder.id} className="panel-inset p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-white">{reminder.title}</div>
                      <div className="text-[11px] text-[#7c8594] mt-0.5 telemetry-num">
                        {reminder.category}
                        {reminder.intervalKm ? ` · Every ${reminder.intervalKm.toLocaleString("en-IN")} km` : ""}
                        {reminder.intervalMonths ? ` · ${reminder.intervalMonths} mo` : ""}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                        st.status === "overdue"
                          ? "text-rose-400"
                          : st.status === "due-soon"
                          ? "text-amber-400"
                          : "text-emerald-400"
                      }`}
                    >
                      {st.status !== "ok" && <AlertTriangle className="h-3 w-3" />}
                      {st.label}
                    </span>
                  </div>
                  <div className="mt-3 h-1.5 w-full bg-[#1e232c]">
                    <div
                      className={`h-full ${
                        st.status === "overdue"
                          ? "bg-rose-500"
                          : st.status === "due-soon"
                          ? "bg-amber-500"
                          : "bg-accent"
                      }`}
                      style={{ width: `${Math.max(5, st.progressPct)}%` }}
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-end gap-2">
                    {st.daysRemaining !== undefined && (
                      <button
                        onClick={() => {
                          const due = new Date();
                          due.setDate(due.getDate() + Math.max(0, st.daysRemaining ?? 0));
                          exportCalendarIcs({
                            title: `${activeBike.model}: ${reminder.title}`,
                            description: `Scheduled maintenance reminder logged in MotoLog.`,
                            dateIso: due.toISOString().slice(0, 10),
                          });
                        }}
                        className="flex items-center gap-1 border border-[#2f3642] bg-[#1a1f26] px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-300 hover:border-accent"
                        title="Add due date to Calendar (.ics)"
                      >
                        <CalendarPlus className="h-3 w-3 text-accent" /> .ics
                      </button>
                    )}
                    <button
                      onClick={() =>
                        completeReminder(
                          reminder.id,
                          activeBike.currentOdometerKm,
                          new Date().toISOString().slice(0, 10)
                        )
                      }
                      className="flex items-center gap-1 border border-[#2f3b35] bg-[#14221c] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300 hover:bg-[#1a2e26]"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Reset Interval
                    </button>
                    <button
                      onClick={() => deleteReminder(reminder.id)}
                      className="p-1 text-[#5c6575] hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="spec-label">Work Orders</div>
                <h2 className="text-base font-bold text-white">Maintenance History</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => exportServiceCsv(activeBike, bikeServiceLogs)}
                  className="flex items-center gap-1 rounded-sm border border-[#2f3642] bg-[#161a20] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-300 hover:border-accent"
                >
                  <Download className="h-3 w-3" /> CSV
                </button>
                <button
                  onClick={openServiceModal}
                  className="flex items-center gap-1 rounded-sm bg-accent px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-accent-ink hover:bg-accent-hover"
                >
                  <Plus className="h-3.5 w-3.5" /> Log Work
                </button>
              </div>
            </div>
            <div className="space-y-3">
              {bikeServiceLogs.map((srv) => (
                <div key={srv.id} className="panel-inset p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white">{srv.title}</div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#7c8594] mt-1 telemetry-num">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" /> {formatDateDdMm(srv.date, true)}
                        </span>
                        <span>@ {srv.odometerKm.toLocaleString("en-IN")} km</span>
                        <span>· {srv.workshop}</span>
                      </div>
                      {srv.notes && (
                        <p className="text-xs text-[#9aa3b2] mt-2">{srv.notes}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold text-white telemetry-num">
                        {formatInr(srv.totalCost)}
                      </div>
                      <div className="text-[10px] text-[#6d7685] telemetry-num">
                        P {formatInr(srv.partsCost)} / L {formatInr(srv.laborCost)}
                      </div>
                      <div className="mt-1.5 flex items-center justify-end gap-1.5">
                        <button
                          onClick={() =>
                            setViewer({
                              kind: "service",
                              id: srv.id,
                              title: srv.title,
                              subtitle: `${formatDateDdMm(srv.date, true)} · ${srv.odometerKm.toLocaleString("en-IN")} km · ${formatInr(srv.totalCost)}`,
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[10px] font-bold uppercase transition ${
                            srv.receipt
                              ? "border-accent-soft bg-accent-soft text-accent"
                              : "border-[#2a303b] text-[#6d7685] hover:text-zinc-200 hover:border-[#3c4452]"
                          }`}
                          title={srv.receipt ? "View service bill" : "Attach service bill"}
                        >
                          <Paperclip className="h-3 w-3" />
                          {srv.receipt ? "Bill" : "Attach"}
                        </button>
                        <button
                          onClick={() => deleteServiceLog(srv.id)}
                          className="p-1 text-[#5c6575] hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ANALYTICS & TOOLS */}
      {subTab === "analytics" && (
        <AnalyticsView
          fuelLogs={bikeFuelLogs}
          serviceLogs={bikeServiceLogs}
          expenses={bikeExpenses}
        />
      )}

      {/* DOCUMENTS VAULT */}
      {subTab === "docs" && (
        <div className="space-y-4">
          <div className="panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="spec-label">Document Vault · Local Storage</div>
              <h2 className="text-base font-bold text-white mt-0.5">
                {activeBike.model} — Insurance, RC, PUC & Records
              </h2>
              <p className="text-xs text-[#7c8594] mt-0.5">
                Store policy numbers, expiry alerts, and photo/PDF copies offline on this device.
              </p>
            </div>
            <button
              onClick={() => setModal("document")}
              className="flex items-center justify-center gap-1.5 rounded-sm bg-accent hover:bg-accent-hover px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-accent-ink shrink-0"
            >
              <Plus className="h-3.5 w-3.5" /> Add Document
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {evaluatedDocs.map(({ doc, expiry }) => (
              <div key={doc.id} className="panel p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="flex h-9 w-9 items-center justify-center border border-[#2d3440] bg-[#0e1115] shrink-0">
                        {doc.category === "Insurance" ? (
                          <ShieldCheck className="h-4.5 w-4.5 text-accent" />
                        ) : (
                          <FileText className="h-4.5 w-4.5 text-accent" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="spec-label">{doc.category}</div>
                        <h3 className="text-sm font-bold text-white truncate mt-0.5">
                          {doc.title}
                        </h3>
                        <div className="text-[11px] text-[#9aa3b2] telemetry-num mt-0.5">
                          {doc.documentNumber}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider telemetry-num ${
                        expiry.status === "expired"
                          ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                          : expiry.status === "expiring"
                          ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                          : "border-[#2f3b35] bg-[#14221c] text-emerald-300"
                      }`}
                    >
                      {expiry.label}
                    </span>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#222730] grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="spec-label block">Issuer</span>
                      <span className="text-zinc-300 truncate block mt-0.5">
                        {doc.issuer || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="spec-label block">Expiry Date</span>
                      <span className="text-zinc-200 telemetry-num block mt-0.5">
                        {doc.expiryDate ? formatDateDdMm(doc.expiryDate, true) : "Permanent"}
                      </span>
                    </div>
                  </div>
                  {doc.notes && (
                    <p className="text-[11px] text-[#8a94a6] mt-2">{doc.notes}</p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[#222730] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        setViewer({
                          kind: "document",
                          id: doc.id,
                          title: doc.title,
                          subtitle: `${doc.category} · ${doc.documentNumber}${doc.expiryDate ? ` · Exp ${formatDateDdMm(doc.expiryDate, true)}` : ""}`,
                        })
                      }
                      className={`flex items-center gap-1.5 rounded-sm border px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition ${
                        doc.attachment
                          ? "border-accent-soft bg-accent-soft text-accent"
                          : "border-[#2f3642] bg-[#1a1f26] text-zinc-200 hover:border-accent"
                      }`}
                    >
                      <Paperclip className="h-3 w-3" />
                      {doc.attachment ? "View Copy" : "Upload Copy"}
                    </button>
                    {doc.expiryDate && (
                      <button
                        onClick={() =>
                          exportCalendarIcs({
                            title: `Renew ${activeBike.model}: ${doc.title}`,
                            description: `${doc.category} (${doc.documentNumber}) expires on ${doc.expiryDate}.`,
                            dateIso: doc.expiryDate!,
                          })
                        }
                        className="flex items-center gap-1 rounded-sm border border-[#2f3642] bg-[#1a1f26] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-300 hover:border-accent"
                        title="Export expiry reminder to Calendar (.ics)"
                      >
                        <CalendarPlus className="h-3 w-3 text-accent" /> .ics
                      </button>
                    )}
                  </div>
                  <button
                    onClick={() => deleteDocument(doc.id)}
                    className="p-1.5 text-[#5c6575] hover:text-rose-400 transition"
                    title="Delete document"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {evaluatedDocs.length === 0 && (
              <div className="md:col-span-2 panel p-10 text-center text-xs text-[#6d7685]">
                No documents saved for {activeBike.model}. Add Insurance, RC, or PUC above.
              </div>
            )}
          </div>
        </div>
      )}

      {/* PEER DATA */}
      {!isSolo && effectiveSubTab === "compare" && (
        <div className="space-y-4">
          <div className="panel p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#262b34]">
              <div>
                <div className="spec-label">Platform Benchmarks</div>
                <h2 className="text-lg font-bold text-white mt-0.5">
                  {activeBike.model} — Owner Dataset (n={benchmark.sampleSize.toLocaleString("en-IN")})
                </h2>
              </div>
              <span className="border border-accent-soft bg-accent-soft px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-accent telemetry-num">
                {mileageDelta >= 0 ? `+${mileageDelta}` : mileageDelta} km/L vs Avg
              </span>
            </div>

            <div className="grid gap-6 md:grid-cols-2 mt-5">
              <CompareMeter
                label="Combined Economy"
                youLabel={`${fuelStats.avgMileage || benchmark.avgMileageKmpl} km/L`}
                peerLabel={`${benchmark.avgMileageKmpl} km/L`}
                youValue={fuelStats.avgMileage || benchmark.avgMileageKmpl}
                peerValue={benchmark.avgMileageKmpl}
                maxValue={benchmark.top10MileageKmpl + 4}
                higherIsBetter
              />
              <CompareMeter
                label="Highway Economy"
                youLabel={`${fuelStats.highwayMileage || benchmark.highwayMileageKmpl} km/L`}
                peerLabel={`${benchmark.highwayMileageKmpl} km/L`}
                youValue={fuelStats.highwayMileage || benchmark.highwayMileageKmpl}
                peerValue={benchmark.highwayMileageKmpl}
                maxValue={benchmark.top10MileageKmpl + 6}
                higherIsBetter
              />
              <CompareMeter
                label="City Economy"
                youLabel={`${fuelStats.cityMileage || benchmark.cityMileageKmpl} km/L`}
                peerLabel={`${benchmark.cityMileageKmpl} km/L`}
                youValue={fuelStats.cityMileage || benchmark.cityMileageKmpl}
                peerValue={benchmark.cityMileageKmpl}
                maxValue={benchmark.top10MileageKmpl + 2}
                higherIsBetter
              />
              <CompareMeter
                label="Cost per km (lower = better)"
                youLabel={`₹${totalCostPerKm}`}
                peerLabel={`₹${benchmark.avgCostPerKmInr}`}
                youValue={totalCostPerKm}
                peerValue={benchmark.avgCostPerKmInr}
                maxValue={Math.max(totalCostPerKm, benchmark.avgCostPerKmInr) * 1.35}
                higherIsBetter={false}
              />
            </div>

            <div className="grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-[#262b34]">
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
            <div className="spec-label">Owner Feedback</div>
            <h3 className="text-base font-bold text-white mt-0.5 mb-4">
              Common Issues on {activeBike.model}
            </h3>
            <div className="space-y-3.5">
              {benchmark.commonIssues.map((issue) => (
                <div key={issue.title}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-zinc-200 font-medium">{issue.title}</span>
                    <span className="text-accent font-bold telemetry-num">
                      {issue.percentAffected}%
                    </span>
                  </div>
                  <div className="h-2 w-full bg-[#1d222b]">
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

      {/* MODALS */}
      {modal === "fuel" && (
        <Modal title="Log Fuel Fill-up" onClose={() => setModal(null)}>
          <form onSubmit={handleAddFuel} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date">
                <input type="date" value={fDate} onChange={(e) => setFDate(e.target.value)} required className={inputCls} />
              </Field>
              <Field label="Odometer (km)">
                <input type="number" value={fOdo} onChange={(e) => setFOdo(e.target.value)} required className={`${inputCls} telemetry-num`} />
              </Field>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <Field label="Litres">
                <input type="number" step="0.01" value={fLitres} onChange={(e) => onLitresChange(e.target.value)} required className={`${inputCls} telemetry-num`} />
              </Field>
              <Field label="Rate (₹/L)">
                <input type="number" step="0.01" value={fPrice} onChange={(e) => onPriceChange(e.target.value)} required className={`${inputCls} telemetry-num`} />
              </Field>
              <Field label="Total (₹)">
                <input type="number" step="1" value={fTotal} onChange={(e) => onTotalChange(e.target.value)} required className={`${inputCls} telemetry-num`} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <label className="flex items-center gap-2 panel-inset px-3 py-2 cursor-pointer select-none">
                <input type="checkbox" checked={fFullTank} onChange={(e) => setFFullTank(e.target.checked)} className="accent-orange-500" />
                <span className="font-semibold text-zinc-200">Full Tank</span>
              </label>
              <label className="flex items-center gap-2 panel-inset px-3 py-2 cursor-pointer select-none">
                <input type="checkbox" checked={fMissedPrev} onChange={(e) => setFMissedPrev(e.target.checked)} className="accent-orange-500" />
                <span className="font-semibold text-zinc-300">Missed prev fill</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Fuel Grade">
                <select value={fGrade} onChange={(e) => setFGrade(e.target.value as FuelGrade)} className={inputCls}>
                  {FUEL_GRADES.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </Field>
              <Field label="Driving Mode">
                <select value={fMode} onChange={(e) => setFMode(e.target.value as FuelLog["ridingMode"])} className={inputCls}>
                  <option value="City">City</option>
                  <option value="Highway">Highway</option>
                  <option value="Mixed">Mixed</option>
                  <option value="Off-road">Off-road</option>
                </select>
              </Field>
            </div>
            <Field label="Fuel Station">
              <input type="text" value={fStation} onChange={(e) => setFStation(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Note (optional)">
              <input type="text" value={fNote} onChange={(e) => setFNote(e.target.value)} placeholder="Trip or fuel grade note" className={inputCls} />
            </Field>
            <AttachmentPicker
              label="Receipt Photo / PDF (optional)"
              value={fReceipt}
              onChange={setFReceipt}
            />
            <button type="submit" className="w-full rounded-sm bg-accent hover:bg-accent-hover py-2.5 text-xs font-bold uppercase tracking-widest text-accent-ink mt-2">
              Save Fuel Entry
            </button>
          </form>
        </Modal>
      )}

      {modal === "service" && (
        <Modal title="Log Service / Repair" onClose={() => setModal(null)}>
          <form onSubmit={handleAddService} className="space-y-3">
            <Field label="Work Order Title">
              <input type="text" value={sTitle} onChange={(e) => setSTitle(e.target.value)} placeholder="e.g. 15,000 km Annual Service" required className={inputCls} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Category">
                <select value={sCategory} onChange={(e) => setSCategory(e.target.value as ServiceCategory)} className={inputCls}>
                  {SERVICE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Odometer (km)">
                <input type="number" value={sOdo} onChange={(e) => setSOdo(e.target.value)} required className={`${inputCls} telemetry-num`} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Parts (₹)">
                <input type="number" value={sParts} onChange={(e) => setSParts(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
              <Field label="Labor (₹)">
                <input type="number" value={sLabor} onChange={(e) => setSLabor(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date">
                <input type="date" value={sDate} onChange={(e) => setSDate(e.target.value)} required className={inputCls} />
              </Field>
              <Field label="Workshop">
                <input type="text" value={sWorkshop} onChange={(e) => setSWorkshop(e.target.value)} className={inputCls} />
              </Field>
            </div>
            <Field label="Notes">
              <input type="text" value={sNotes} onChange={(e) => setSNotes(e.target.value)} placeholder="Oil grade, parts replaced" className={inputCls} />
            </Field>
            <AttachmentPicker
              label="Service Bill / Invoice (optional)"
              value={sReceipt}
              onChange={setSReceipt}
            />
            <button type="submit" className="w-full rounded-sm bg-accent hover:bg-accent-hover py-2.5 text-xs font-bold uppercase tracking-widest text-accent-ink mt-2">
              Save Work Order ({formatInr((Number(sParts) || 0) + (Number(sLabor) || 0))})
            </button>
          </form>
        </Modal>
      )}

      {modal === "reminder" && (
        <Modal title="Schedule Service Alert" onClose={() => setModal(null)}>
          <form onSubmit={handleAddReminder} className="space-y-3">
            <Field label="Alert Title">
              <input type="text" value={rTitle} onChange={(e) => setRTitle(e.target.value)} placeholder="e.g. Air Filter Swap" required className={inputCls} />
            </Field>
            <Field label="Category">
              <select value={rCategory} onChange={(e) => setRCategory(e.target.value as ServiceCategory | "Insurance" | "PUC")} className={inputCls}>
                {[...SERVICE_CATEGORIES, "Insurance", "PUC"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Interval (km)">
                <input type="number" value={rIntervalKm} onChange={(e) => setRIntervalKm(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
              <Field label="Interval (months)">
                <input type="number" value={rIntervalMonths} onChange={(e) => setRIntervalMonths(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
            </div>
            <Field label="Estimated Cost (₹)">
              <input type="number" value={rEstCost} onChange={(e) => setREstCost(e.target.value)} className={`${inputCls} telemetry-num`} />
            </Field>
            <button type="submit" className="w-full rounded-sm bg-accent hover:bg-accent-hover py-2.5 text-xs font-bold uppercase tracking-widest text-accent-ink mt-2">
              Create Interval Alert
            </button>
          </form>
        </Modal>
      )}
      {modal === "document" && (
        <Modal title="Store Vehicle Document" onClose={() => setModal(null)}>
          <form onSubmit={handleAddDocument} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Category">
                <select
                  value={dCategory}
                  onChange={(e) => setDCategory(e.target.value as DocumentCategory)}
                  className={inputCls}
                >
                  {DOCUMENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Policy / Doc No.">
                <input
                  type="text"
                  value={dNumber}
                  onChange={(e) => setDNumber(e.target.value)}
                  placeholder="e.g. POL-123456"
                  className={`${inputCls} uppercase telemetry-num`}
                />
              </Field>
            </div>
            <Field label="Title">
              <input
                type="text"
                required
                value={dTitle}
                onChange={(e) => setDTitle(e.target.value)}
                placeholder="e.g. Zero-Dep Comprehensive Policy"
                className={inputCls}
              />
            </Field>
            <Field label="Issuer / Provider">
              <input
                type="text"
                value={dIssuer}
                onChange={(e) => setDIssuer(e.target.value)}
                placeholder="e.g. HDFC ERGO / RTO"
                className={inputCls}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Issue Date">
                <input
                  type="date"
                  value={dIssueDate}
                  onChange={(e) => setDIssueDate(e.target.value)}
                  className={inputCls}
                />
              </Field>
              <Field label="Expiry Date (optional)">
                <input
                  type="date"
                  value={dExpiryDate}
                  onChange={(e) => setDExpiryDate(e.target.value)}
                  className={inputCls}
                />
              </Field>
            </div>
            <Field label="Notes (optional)">
              <input
                type="text"
                value={dNotes}
                onChange={(e) => setDNotes(e.target.value)}
                placeholder="Add-on covers, storage location..."
                className={inputCls}
              />
            </Field>
            <AttachmentPicker
              label="Document Copy (JPG, PNG, PDF)"
              value={dAttachment}
              onChange={setDAttachment}
            />
            <button type="submit" className="w-full rounded-sm bg-accent hover:bg-accent-hover py-2.5 text-xs font-bold uppercase tracking-widest text-accent-ink mt-2">
              Save to Document Vault
            </button>
          </form>
        </Modal>
      )}

      {viewer && (
        <AttachmentViewerModal
          title={viewer.title}
          subtitle={viewer.subtitle}
          attachment={activeViewerAttachment}
          onReplace={(att) => {
            if (viewer.kind === "fuel") updateFuelReceipt(viewer.id, att);
            else if (viewer.kind === "service") updateServiceReceipt(viewer.id, att);
            else updateDocumentAttachment(viewer.id, att);
          }}
          onClose={() => setViewer(null)}
        />
      )}
    </div>
  );
}

const inputCls =
  "w-full rounded-sm border border-[#2f3642] bg-[#0c0f13] px-3 py-2 text-sm text-white focus:border-accent focus:outline-none";


function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="spec-label block mb-1.5">{label}</label>
      {children}
    </div>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md border border-[#323946] bg-[#14171c] p-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#262b34]">
          <h2 className="text-sm font-black uppercase tracking-[0.12em] text-white">{title}</h2>
          <button onClick={onClose} className="p-1 text-[#7c8594] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function StripMetric({
  label,
  value,
  unit,
  sub,
  subTone,
  highlight,
}: {
  label: string;
  value: string;
  unit?: string;
  sub?: string;
  subTone?: "good" | "warn";
  highlight?: boolean;
}) {
  return (
    <div className="p-4 border-r border-b lg:border-b-0 border-[#262b34] last:border-r-0">
      <div className="spec-label">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span
          className={`text-xl sm:text-2xl font-bold telemetry-num ${
            highlight ? "text-accent" : "text-white"
          }`}
        >
          {value}
        </span>
        {unit && <span className="text-[11px] font-semibold text-[#6d7685]">{unit}</span>}
      </div>
      {sub && (
        <div
          className={`text-[11px] mt-1 telemetry-num ${
            subTone === "good"
              ? "text-emerald-400"
              : subTone === "warn"
              ? "text-amber-400"
              : "text-[#6d7685]"
          }`}
        >
          {sub}
        </div>
      )}
    </div>
  );
}

function EfficiencyDial({
  value,
  peerAvg,
  max,
  accentHex,
}: {
  value: number;
  peerAvg?: number;
  max: number;
  accentHex: string;
}) {
  const ratio = Math.max(0, Math.min(1, value / Math.max(1, max)));
  const peerRatio = peerAvg !== undefined ? Math.max(0, Math.min(1, peerAvg / Math.max(1, max))) : null;
  const cx = 100;
  const cy = 96;
  const r = 72;
  const startAngle = Math.PI;
  const endAngle = 0;

  const pt = (t: number, rad = r) => {
    const a = startAngle + (endAngle - startAngle) * t;
    return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)];
  };

  const [px, py] = pt(ratio);
  const peerPts = peerRatio !== null ? [pt(peerRatio, r + 9), pt(peerRatio, r - 9)] : null;

  const ticks = Array.from({ length: 11 }, (_, i) => i / 10);

  return (
    <svg viewBox="0 0 200 118" className="w-full max-w-[240px] mx-auto block">
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none"
        stroke="#222730"
        strokeWidth="12"
      />
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${px.toFixed(1)} ${py.toFixed(1)}`}
        fill="none"
        stroke={accentHex}
        strokeWidth="12"
      />
      {ticks.map((t) => {
        const [x1, y1] = pt(t, r - 12);
        const [x2, y2] = pt(t, r - 18);
        return (
          <line
            key={t}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={t <= ratio ? "#9aa3b2" : "#303642"}
            strokeWidth="1.5"
          />
        );
      })}
      {peerPts && (
        <line x1={peerPts[0][0]} y1={peerPts[0][1]} x2={peerPts[1][0]} y2={peerPts[1][1]} stroke="#ffffff" strokeWidth="2.5" />
      )}
      <text
        x={cx}
        y={cy - 18}
        textAnchor="middle"
        fill="#ffffff"
        fontSize="28"
        fontWeight="700"
        fontFamily="ui-monospace, SFMono-Regular, monospace"
      >
        {value.toFixed(1)}
      </text>
      <text
        x={cx}
        y={cy - 2}
        textAnchor="middle"
        fill="#7c8594"
        fontSize="9"
        fontWeight="700"
        letterSpacing="2"
      >
        KM / LITRE
      </text>
    </svg>
  );
}

function CompareMeter({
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
        <span className="font-bold text-zinc-200">{label}</span>
        <span
          className={`text-[10px] font-bold uppercase tracking-wider ${
            isBetter ? "text-emerald-400" : "text-amber-400"
          }`}
        >
          {isBetter ? "Better than avg" : "Below avg"}
        </span>
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="w-10 text-[10px] font-bold uppercase text-accent">You</span>
          <div className="h-2.5 flex-1 bg-[#1e232c]">
            <div className="h-full bg-accent transition-colors duration-300" style={{ width: `${youPct}%` }} />
          </div>
          <span className="w-16 text-right text-xs font-bold text-white telemetry-num">{youLabel}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-10 text-[10px] font-bold uppercase text-[#6d7685]">Avg</span>
          <div className="h-2.5 flex-1 bg-[#1e232c]">
            <div className="h-full bg-[#5b6474]" style={{ width: `${peerPct}%` }} />
          </div>
          <span className="w-16 text-right text-xs text-[#8a94a6] telemetry-num">{peerLabel}</span>
        </div>
      </div>
    </div>
  );
}
