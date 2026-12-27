"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  Bell,
  Bike as BikeIcon,
  Building2,
  Calendar,
  CalendarPlus,
  Car,
  CheckCircle2,
  Download,
  Droplets,
  FileText,
  Fuel,
  Gauge,
  GitCommitHorizontal,
  IndianRupee,
  Paperclip,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  Truck,
  Upload,
  Users,
  Wallet,
  Wrench,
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
import {
  Attachment,
  DocumentCategory,
  FuelGrade,
  FuelLog,
  OwnershipEventType,
  ServiceCategory,
  TransportMode,
  TransportReason,
} from "@/lib/types";
import { AttachmentPicker, AttachmentViewerModal, MultiAttachmentPicker } from "./AttachmentModal";
import {
  evaluateDocumentExpiry,
  getServiceReceipts,
  isAuthorizedGarage,
  readFileAsAttachment,
} from "@/lib/files";
import { exportCalendarIcs, exportFuelCsv, exportServiceCsv } from "@/lib/export";
import { detectVehicleAnomalies } from "@/lib/intelligence";
import { openVehiclePassport } from "@/lib/passport";
import { AnalyticsView } from "./AnalyticsView";
import { ProfileEditModal } from "./ProfileCard";
import { chartTooltipStyle, Field, inputCls, Modal, StatusPill } from "./ui";

const OWNERSHIP_EVENT_TYPES: OwnershipEventType[] = [
  "Owner Change",
  "RC Update",
  "Hypothecation Removal",
  "Hypothecation Addition",
  "State Re-registration / NOC",
  "Number Plate Change",
  "Color / Mod Endorsement",
  "Fitness Renewal",
  "Other",
];

const TRANSPORT_REASONS: TransportReason[] = [
  "Relocation",
  "Touring Ship-Out",
  "Breakdown / Tow",
  "Dealer / Service Transfer",
  "Track Day",
  "Purchase Delivery",
  "Storage",
  "Other",
];

const TRANSPORT_MODES: TransportMode[] = [
  "Enclosed Truck",
  "Flatbed",
  "Train",
  "Open Carrier",
  "Tow Truck",
  "Other",
];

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
    addServiceReceipt,
    replaceServiceReceiptAt,
    deleteServiceLog,
    addReminder,
    completeReminder,
    deleteReminder,
    addDocument,
    updateDocumentAttachment,
    deleteDocument,
    addTransportLog,
    updateTransportReceipt,
    deleteTransportLog,
    addOwnershipEvent,
    updateOwnershipAttachment,
    deleteOwnershipEvent,
    updateUserProfile,
  } = useApp();

  const isSolo = state.personalMode;
  const [subTab, setSubTab] = useState<SubTab>("overview");
  const effectiveSubTab: SubTab = isSolo && subTab === "compare" ? "overview" : subTab;
  const [modal, setModal] = useState<"fuel" | "service" | "reminder" | "document" | "transport" | "ownership" | "profile" | null>(null);
  const [viewer, setViewer] = useState<{
    kind: "fuel" | "service" | "document" | "transport" | "ownership";
    id: string;
    receiptIndex?: number;
    title: string;
    subtitle?: string;
  } | null>(null);
  const serviceFileInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetSrvId, setUploadTargetSrvId] = useState<string | null>(null);
  const [srvUploadError, setSrvUploadError] = useState<string | null>(null);

  async function handleQuickServiceReceiptUpload(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || !uploadTargetSrvId) return;
    setSrvUploadError(null);
    try {
      for (const file of Array.from(fileList)) {
        const att = await readFileAsAttachment(file);
        addServiceReceipt(uploadTargetSrvId, att);
      }
    } catch (err) {
      setSrvUploadError(err instanceof Error ? err.message : "Could not attach receipt.");
    } finally {
      setUploadTargetSrvId(null);
      if (serviceFileInputRef.current) serviceFileInputRef.current.value = "";
    }
  }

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
  const bikeTransports = useMemo(
    () =>
      state.transportLogs
        .filter((t) => t.bikeId === activeBike.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.transportLogs, activeBike.id]
  );
  const bikeOwnershipEvents = useMemo(
    () =>
      state.ownershipEvents
        .filter((o) => o.bikeId === activeBike.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.ownershipEvents, activeBike.id]
  );
  const ownerOrdinal = useMemo(() => {
    const n = bikeOwnershipEvents.filter((o) => o.type === "Owner Change").length + 1;
    return n === 1 ? "1st Owner" : n === 2 ? "2nd Owner" : n === 3 ? "3rd Owner" : `${n}th Owner`;
  }, [bikeOwnershipEvents]);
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

  const totalSpend = fuelStats.totalFuelSpend + serviceStats.totalServiceSpend + extraSpend;
  const fuelSharePct = totalSpend > 0 ? Math.round((fuelStats.totalFuelSpend / totalSpend) * 100) : 0;
  const srvSharePct = totalSpend > 0 ? Math.round((serviceStats.totalServiceSpend / totalSpend) * 100) : 0;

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
  const [sIsAuthorized, setSIsAuthorized] = useState(true);
  const [sParts, setSParts] = useState("1800");
  const [sLabor, setSLabor] = useState("600");
  const [sNotes, setSNotes] = useState("");
  const [sReceipts, setSReceipts] = useState<Attachment[]>([]);

  // Transport form state
  const [tDate, setTDate] = useState(new Date().toISOString().slice(0, 10));
  const [tFrom, setTFrom] = useState("");
  const [tTo, setTTo] = useState("");
  const [tCarrier, setTCarrier] = useState("");
  const [tMode, setTMode] = useState<TransportMode>("Enclosed Truck");
  const [tReason, setTReason] = useState<TransportReason>("Relocation");
  const [tReasonDetails, setTReasonDetails] = useState("");
  const [tOdo, setTOdo] = useState("");
  const [tCost, setTCost] = useState("");
  const [tReceipt, setTReceipt] = useState<Attachment | undefined>(undefined);

  function handleAddTransport(e: React.FormEvent) {
    e.preventDefault();
    if (!tFrom.trim() || !tTo.trim()) return;
    addTransportLog({
      bikeId: activeBike.id,
      date: tDate,
      fromLocation: tFrom.trim(),
      toLocation: tTo.trim(),
      carrier: tCarrier.trim() || undefined,
      mode: tMode,
      reason: tReason,
      reasonDetails: tReasonDetails.trim() || undefined,
      odometerKm: tOdo ? Number(tOdo) : undefined,
      costInr: tCost !== "" ? Number(tCost) : undefined,
      receipt: tReceipt,
    });
    setTFrom("");
    setTTo("");
    setTCarrier("");
    setTReasonDetails("");
    setTOdo("");
    setTCost("");
    setTReceipt(undefined);
    setModal(null);
  }

  // Ownership / RTO Event form state
  const [oDate, setODate] = useState(new Date().toISOString().slice(0, 10));
  const [oType, setOType] = useState<OwnershipEventType>("RC Update");
  const [oTitle, setOTitle] = useState("");
  const [oPrev, setOPrev] = useState("");
  const [oNew, setONew] = useState("");
  const [oRto, setORto] = useState("");
  const [oRef, setORef] = useState("");
  const [oOdo, setOOdo] = useState("");
  const [oFee, setOFee] = useState("");
  const [oNotes, setONotes] = useState("");
  const [oSyncReg, setOSyncReg] = useState(false);
  const [oAttachment, setOAttachment] = useState<Attachment | undefined>(undefined);

  function handleAddOwnership(e: React.FormEvent) {
    e.preventDefault();
    if (!oNew.trim()) return;
    const isRegUpdate =
      oType === "RC Update" ||
      oType === "State Re-registration / NOC" ||
      oType === "Number Plate Change";
    addOwnershipEvent(
      {
        bikeId: activeBike.id,
        date: oDate,
        type: oType,
        title: oTitle.trim() || oType,
        previousValue: oPrev.trim() || undefined,
        newValue: oNew.trim(),
        rtoOrCity: oRto.trim() || undefined,
        referenceNo: oRef.trim().toUpperCase() || undefined,
        odometerKm: oOdo ? Number(oOdo) : undefined,
        feeInr: oFee !== "" ? Number(oFee) : undefined,
        notes: oNotes.trim() || undefined,
        attachment: oAttachment,
      },
      { updateRegNo: isRegUpdate && oSyncReg ? oNew.trim() : undefined }
    );
    setOTitle("");
    setOPrev("");
    setONew("");
    setORto("");
    setORef("");
    setOOdo("");
    setOFee("");
    setONotes("");
    setOSyncReg(false);
    setOAttachment(undefined);
    setModal(null);
  }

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      workshop: sWorkshop.trim() || (sIsAuthorized ? "Authorized Service Center" : "Workshop"),
      isAuthorizedWorkshop: sIsAuthorized,
      partsCost,
      laborCost,
      totalCost: partsCost + laborCost,
      notes: sNotes.trim() || undefined,
      receipts: sReceipts.length > 0 ? sReceipts : undefined,
    });
    setSTitle("");
    setSNotes("");
    setSReceipts([]);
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
      const srv = state.serviceLogs.find((l) => l.id === viewer.id);
      if (!srv) return undefined;
      const list = getServiceReceipts(srv);
      return list[viewer.receiptIndex ?? 0];
    }
    if (viewer.kind === "transport") {
      return state.transportLogs.find((t) => t.id === viewer.id)?.receipt;
    }
    if (viewer.kind === "ownership") {
      return state.ownershipEvents.find((o) => o.id === viewer.id)?.attachment;
    }
    return state.documents.find((d) => d.id === viewer.id)?.attachment;
  }, [viewer, state.fuelLogs, state.serviceLogs, state.documents, state.transportLogs, state.ownershipEvents]);

  const chartData = fuelStats.points.map((p) => ({
    label: formatDateDdMm(p.date),
    mileage: p.mileageKmpl,
    community: benchmark.avgMileageKmpl,
    odo: p.odometerKm,
  }));

  const VehicleIcon = activeBike.kind === "car" ? Car : BikeIcon;

  const tabs: { id: SubTab; label: string; badge?: number }[] = [
    { id: "overview", label: "Overview" },
    { id: "fuel", label: `Fuel Log (${bikeFuelLogs.length})` },
    {
      id: "service",
      label: "Service & Alerts",
      badge: urgentCount > 0 ? urgentCount : undefined,
    },
    { id: "analytics", label: "Analytics" },
    {
      id: "docs",
      label: `Docs (${bikeDocuments.length})`,
      badge: docAlertCount > 0 ? docAlertCount : undefined,
    },
    ...(!isSolo ? [{ id: "compare" as SubTab, label: "Peer Data" }] : []),
  ];

  return (
    <div className="space-y-5">
      {/* Centered Top Segmented Bar: Overview / Fuel Log / Service / Analytics / Docs / Peer Data */}
      <div className="flex justify-center">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-white/[0.09] bg-[#0c0f14] p-1 max-w-full">
          {tabs.map((tab) => {
            const isActive = effectiveSubTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSubTab(tab.id)}
                className={`shrink-0 flex items-center gap-2 rounded-lg px-3.5 sm:px-4 py-2 text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-brand text-brand-ink"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]"
                }`}
              >
                {tab.label}
                {tab.badge && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none telemetry-num ${
                      isActive
                        ? "bg-black/25 text-white"
                        : "bg-brand-soft text-brand"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hero Vehicle Telemetry Banner */}
      <section className="panel-hero p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div
              className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-xl border border-accent-soft bg-accent-soft shrink-0 text-accent"
            >
              <VehicleIcon className="h-7 w-7 sm:h-8 sm:w-8" strokeWidth={1.9} />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="spec-label text-zinc-400">
                  {activeBike.brand} · {activeBike.year}
                </span>
                <span className="reg-plate">{activeBike.registrationNo}</span>
                <StatusPill tone="good">{ownerOrdinal}</StatusPill>
                <button
                  onClick={() => setModal("profile")}
                  title="Edit owner profile & overview tag"
                  className="inline-flex items-center gap-1.5 rounded-full border border-brand-soft bg-brand-soft px-2.5 py-0.5 text-[10px] font-semibold text-white hover:opacity-90 transition"
                >
                  <Tag className="h-2.5 w-2.5 text-brand" />
                  <span>{state.userProfile.overviewTag || "Owner"}</span>
                  <span className="font-mono text-brand">{state.userProfile.nametag}</span>
                  <Pencil className="h-2.5 w-2.5 text-zinc-400" />
                </button>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1.5 leading-tight">
                {activeBike.model}
                <span className="text-zinc-500 font-medium text-lg sm:text-xl ml-2">
                  {activeBike.nickname}
                </span>
              </h1>
              <div className="flex flex-wrap items-center gap-1.5 mt-3">
                {[
                  activeBike.engineLabel,
                  activeBike.transmission,
                  activeBike.fuelType,
                  `${activeBike.tankCapacityL}L Tank`,
                  activeBike.color,
                ].map((spec) => (
                  <span
                    key={spec}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.035] px-2.5 py-1 text-[11px] font-medium text-zinc-300 telemetry-num"
                  >
                    {spec}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button onClick={openFuelModal} className="btn-primary px-4 py-2.5">
              <Fuel className="h-3.5 w-3.5" />
              Fill Fuel
            </button>
            <button onClick={openServiceModal} className="btn-secondary px-3.5 py-2.5">
              <Wrench className="h-3.5 w-3.5 text-accent" />
              Service
            </button>
            <button onClick={() => setModal("reminder")} className="btn-secondary px-3.5 py-2.5">
              <Bell className="h-3.5 w-3.5 text-zinc-400" />
              Alert
            </button>
            <button
              onClick={() =>
                openVehiclePassport({
                  vehicle: activeBike,
                  fuelLogs: bikeFuelLogs,
                  serviceLogs: bikeServiceLogs,
                  documents: bikeDocuments,
                  transportLogs: bikeTransports,
                  ownershipEvents: bikeOwnershipEvents,
                  ownerProfile: state.userProfile,
                })
              }
              className="btn-secondary px-3.5 py-2.5"
              title="Open printable buyer-ready Vehicle History Passport (PDF)"
            >
              <FileText className="h-3.5 w-3.5 text-accent" />
              <span className="hidden sm:inline">Passport PDF</span>
            </button>
          </div>
        </div>
      </section>

      {/* Elevated 4-Card KPI Telemetry Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          icon={Gauge}
          label="Odometer"
          value={activeBike.currentOdometerKm.toLocaleString("en-IN")}
          unit="km"
          footer={
            <span className="text-[11px] text-zinc-400 telemetry-num">
              +{fuelStats.trackedDistance.toLocaleString("en-IN")} km tracked
            </span>
          }
        />
        <KpiCard
          icon={Droplets}
          label="Avg Economy"
          value={fuelStats.avgMileage > 0 ? `${fuelStats.avgMileage}` : "—"}
          unit="km/L"
          accent
          footer={
            fuelStats.avgMileage > 0 ? (
              <StatusPill tone={isSolo || mileageDelta >= 0 ? "good" : "warn"}>
                {isSolo
                  ? `Best ${fuelStats.bestMileage} km/L`
                  : `${mileageDelta >= 0 ? "+" : ""}${mileageDelta} vs peers`}
              </StatusPill>
            ) : (
              <span className="text-[11px] text-zinc-500">Log 2 full fills</span>
            )
          }
        />
        <KpiCard
          icon={Wallet}
          label="Total Logged Spend"
          value={formatInr(totalSpend)}
          footer={
            <div className="space-y-1.5 w-full">
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="bg-accent transition-all duration-500"
                  style={{ width: `${fuelSharePct}%` }}
                />
                <div
                  className="bg-sky-400 transition-all duration-500"
                  style={{ width: `${srvSharePct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-zinc-400 telemetry-num">
                <span>Fuel {fuelSharePct}%</span>
                <span>Srv {srvSharePct}%</span>
              </div>
            </div>
          }
        />
        <KpiCard
          icon={IndianRupee}
          label="Running Cost"
          value={`₹${totalCostPerKm}`}
          unit="/km"
          footer={
            isSolo ? (
              <span className="text-[11px] text-zinc-400 telemetry-num">
                {fuelStats.totalLitres} L logged
              </span>
            ) : (
              <StatusPill
                tone={totalCostPerKm <= benchmark.avgCostPerKmInr ? "good" : "warn"}
              >
                Peer ₹{benchmark.avgCostPerKmInr}/km
              </StatusPill>
            )
          }
        />
      </section>

      {/* OVERVIEW */}
      {effectiveSubTab === "overview" && (
        <div className="space-y-4 animate-view-in">
          {/* Health & Anomaly Insights */}
          {healthAlerts.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {healthAlerts.slice(0, 3).map((al) => {
                const tone =
                  al.severity === "critical"
                    ? "bad"
                    : al.severity === "warning"
                    ? "warn"
                    : "good";
                const accentBar =
                  al.severity === "critical"
                    ? "bg-rose-500"
                    : al.severity === "warning"
                    ? "bg-amber-400"
                    : "bg-emerald-400";
                return (
                  <div
                    key={al.id}
                    className="panel relative overflow-hidden p-4 pl-5"
                  >
                    <span className={`absolute left-0 top-3 bottom-3 w-[3px] rounded-full ${accentBar}`} />
                    <div className="flex items-center justify-between gap-2">
                      <span className="spec-label">{al.category}</span>
                      <StatusPill tone={tone} pulse={al.severity === "critical"}>
                        {al.severity === "info" ? "Insight" : al.severity}
                      </StatusPill>
                    </div>
                    <div className="text-[13px] font-semibold text-white mt-2">
                      {al.title}
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                      {al.detail}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Efficiency Gauge + Trend Chart */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="lg:col-span-4 panel p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <div>
                  <div className="spec-label">Efficiency Gauge</div>
                  <h2 className="font-display text-sm font-bold text-white mt-0.5">
                    {isSolo ? `${activeBike.model} Dial` : "vs Peer Baseline"}
                  </h2>
                </div>
                {!isSolo && (
                  <span className="text-[10px] text-zinc-400 telemetry-num">
                    Avg {benchmark.avgMileageKmpl}
                  </span>
                )}
              </div>

              <div className="my-3">
                <EfficiencyDial
                  value={fuelStats.avgMileage || benchmark.avgMileageKmpl}
                  peerAvg={isSolo ? undefined : benchmark.avgMileageKmpl}
                  max={Math.ceil(Math.max(fuelStats.bestMileage, benchmark.top10MileageKmpl) * 1.15)}
                  accentHex={activeLivery.hex}
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="panel-inset py-2.5 text-center">
                  <div className="spec-label">City</div>
                  <div className="text-xs font-bold text-zinc-100 telemetry-num mt-0.5">
                    {fuelStats.cityMileage || benchmark.cityMileageKmpl}
                  </div>
                </div>
                <div className="panel-inset py-2.5 text-center">
                  <div className="spec-label">Highway</div>
                  <div className="text-xs font-bold text-zinc-100 telemetry-num mt-0.5">
                    {fuelStats.highwayMileage || benchmark.highwayMileageKmpl}
                  </div>
                </div>
                <div className="panel-inset py-2.5 text-center border-accent-soft bg-accent-soft">
                  <div className="spec-label text-accent">Best</div>
                  <div className="text-xs font-bold text-accent telemetry-num mt-0.5">
                    {fuelStats.bestMileage || "—"}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-8 panel p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div>
                  <div className="spec-label">Telemetry History</div>
                  <h2 className="font-display text-base font-bold text-white mt-0.5 flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-accent" />
                    Tank-to-Tank Economy (km/L)
                  </h2>
                </div>
                <div className="flex items-center gap-4 text-[11px] text-zinc-400">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: activeLivery.hex }}
                    />
                    Recorded
                  </span>
                  {!isSolo && (
                    <span className="flex items-center gap-1.5">
                      <span className="h-[2px] w-4 rounded-full bg-zinc-400/70" />
                      Peer Avg ({benchmark.avgMileageKmpl})
                    </span>
                  )}
                </div>
              </div>

              {chartData.length > 0 ? (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 5" vertical={false} />
                      <XAxis
                        dataKey="label"
                        stroke="#71717a"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="#71717a"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        domain={["auto", "auto"]}
                      />
                      <Tooltip
                        contentStyle={chartTooltipStyle}
                        formatter={(val: number) => [`${val} km/L`, "Economy"]}
                      />
                      {!isSolo && (
                        <ReferenceLine
                          y={benchmark.avgMileageKmpl}
                          stroke="rgba(255,255,255,0.38)"
                          strokeDasharray="4 4"
                          strokeWidth={1.3}
                        />
                      )}
                      <Area
                        type="monotone"
                        dataKey="mileage"
                        stroke={activeLivery.hex}
                        strokeWidth={2.5}
                        fill={activeLivery.hex}
                        fillOpacity={0.07}
                        dot={{ r: 3.5, fill: "#0d1016", stroke: activeLivery.hex, strokeWidth: 2 }}
                        activeDot={{ r: 5.5, fill: activeLivery.hex, stroke: "#fff", strokeWidth: 2 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-56 flex flex-col items-center justify-center text-center text-zinc-400">
                  <Fuel className="h-8 w-8 text-zinc-600 mb-2" />
                  <p className="text-sm font-semibold text-zinc-200">
                    Log 2 full fuel fills to plot your economy curve
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Maintenance Schedule + Peer Registry */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className={`panel p-5 ${isSolo ? "lg:col-span-12" : "lg:col-span-7"}`}>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="spec-label">Maintenance Schedule</div>
                  <h2 className="font-display text-base font-bold text-white mt-0.5">
                    Active Service Intervals
                  </h2>
                </div>
                <button
                  onClick={() => setSubTab("service")}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                >
                  View all <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-2.5">
                {evaluatedReminders.slice(0, 4).map(({ reminder, eval: st }) => (
                  <div key={reminder.id} className="panel-inset p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-white">
                        {reminder.title}
                      </span>
                      <StatusPill
                        tone={
                          st.status === "overdue"
                            ? "bad"
                            : st.status === "due-soon"
                            ? "warn"
                            : "good"
                        }
                        pulse={st.status === "overdue"}
                      >
                        {st.label}
                      </StatusPill>
                    </div>
                    <div className="mt-2.5 h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          st.status === "overdue"
                            ? "bg-rose-500"
                            : st.status === "due-soon"
                            ? "bg-amber-400"
                            : "bg-accent"
                        }`}
                        style={{ width: `${Math.max(5, st.progressPct)}%` }}
                      />
                    </div>
                  </div>
                ))}
                {evaluatedReminders.length === 0 && (
                  <p className="text-xs text-zinc-500 py-4">No intervals scheduled for this vehicle.</p>
                )}
              </div>
            </div>

            {!isSolo && (
              <div className="lg:col-span-5 panel p-5 flex flex-col justify-between border-t-2 border-t-[#a855f7]">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="spec-label flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-brand" />
                      Owner Registry
                    </span>
                    <Users className="h-4 w-4 text-zinc-500" />
                  </div>
                  <h2 className="font-display text-xl font-bold text-white mt-2">
                    {benchmark.sampleSize.toLocaleString("en-IN")} Owners
                  </h2>
                  <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                    Anonymized economy, service bills, and recurring issues reported on the {activeBike.model} platform.
                  </p>

                  <div className="mt-4 space-y-2">
                    <div className="panel-inset px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <span className="text-zinc-400">Peer Avg Economy</span>
                      <span className="font-bold text-white telemetry-num">
                        {benchmark.avgMileageKmpl} km/L
                      </span>
                    </div>
                    <div className="panel-inset px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <span className="text-zinc-400">Annual Service Avg</span>
                      <span className="font-bold text-white telemetry-num">
                        {formatInr(benchmark.avgAnnualServiceInr)}
                      </span>
                    </div>
                    <div className="panel-inset px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <span className="text-zinc-400">Avg Cost per km</span>
                      <span className="font-bold text-white telemetry-num">
                        ₹{benchmark.avgCostPerKmInr}/km
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setSubTab("compare")}
                  className="relative btn-brand w-full mt-5 py-2.5"
                >
                  Inspect Peer Comparison
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* FUEL LOG */}
      {effectiveSubTab === "fuel" && (
        <div className="panel overflow-hidden animate-view-in">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
            <div>
              <div className="spec-label">Ledger</div>
              <h2 className="font-display text-base font-bold text-white mt-0.5">
                Fuel Fill History
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => exportFuelCsv(activeBike, bikeFuelLogs)}
                className="btn-secondary px-3 py-2 text-[11px]"
                title="Export Fuel Log CSV"
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
              <button onClick={openFuelModal} className="btn-primary px-3.5 py-2 text-[11px]">
                <Plus className="h-3.5 w-3.5" /> Add Fill
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.02] text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-400">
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
              <tbody className="divide-y divide-white/[0.05] text-xs">
                {[...fuelStats.sorted].reverse().map((log) => {
                  const pt = fuelStats.points.find((p) => p.id === log.id);
                  return (
                    <tr key={log.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="px-5 py-3.5 telemetry-num text-zinc-400">
                        {formatDateDdMm(log.date, true)}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-white telemetry-num">
                        {log.odometerKm.toLocaleString("en-IN")} km
                      </td>
                      <td className="px-4 py-3.5 telemetry-num text-zinc-300">
                        {log.litres} L{" "}
                        <span className="text-zinc-500">@ ₹{log.pricePerLitre}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-zinc-200">
                            {log.ridingMode}
                          </span>
                          {log.fuelGrade && (
                            <span className="text-[10px] text-zinc-500">{log.fuelGrade}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 hidden sm:table-cell text-zinc-400 max-w-[180px] truncate">
                        {log.station}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold telemetry-num text-accent">
                        {pt ? (
                          <span>
                            {pt.mileageKmpl} km/L
                            {pt.includedPartials > 0 && (
                              <span className="block text-[9px] font-normal text-zinc-500">
                                +{pt.includedPartials} partial
                              </span>
                            )}
                          </span>
                        ) : !log.isFullTank ? (
                          <StatusPill tone="neutral">Partial</StatusPill>
                        ) : log.missedPrevious ? (
                          <StatusPill tone="warn">Reset</StatusPill>
                        ) : (
                          <StatusPill tone="neutral">Base</StatusPill>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-white telemetry-num">
                        {formatInr(log.totalCost)}
                      </td>
                      <td className="px-3 py-3.5 text-center">
                        <button
                          onClick={() =>
                            setViewer({
                              kind: "fuel",
                              id: log.id,
                              title: `Fuel Receipt · ${log.odometerKm.toLocaleString("en-IN")} km`,
                              subtitle: `${formatDateDdMm(log.date, true)} · ${log.litres} L · ${formatInr(log.totalCost)}`,
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                            log.receipt
                              ? "border-accent-soft bg-accent-soft text-accent"
                              : "border-white/10 text-zinc-400 hover:text-white hover:bg-white/[0.06]"
                          }`}
                        >
                          <Paperclip className="h-3 w-3" />
                          {log.receipt ? "View" : "Add"}
                        </button>
                      </td>
                      <td className="px-3 py-3.5 text-right">
                        <button
                          onClick={() => deleteFuelLog(log.id)}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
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
              <div className="p-12 text-center text-xs text-zinc-500">
                No fuel entries recorded for {activeBike.model}.
              </div>
            )}
          </div>
        </div>
      )}

      {/* SERVICE & ALERTS */}
      {effectiveSubTab === "service" && (
        <div className="space-y-4 animate-view-in">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="panel p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="spec-label">Intervals</div>
                <h2 className="font-display text-base font-bold text-white mt-0.5">
                  Service Alerts
                </h2>
              </div>
              <button
                onClick={() => setModal("reminder")}
                className="btn-secondary px-3 py-1.5 text-[11px]"
              >
                <Plus className="h-3.5 w-3.5 text-accent" /> Add Alert
              </button>
            </div>
            <div className="space-y-3">
              {evaluatedReminders.map(({ reminder, eval: st }) => (
                <div key={reminder.id} className="panel-inset p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {reminder.title}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5 telemetry-num">
                        {reminder.category}
                        {reminder.intervalKm
                          ? ` · Every ${reminder.intervalKm.toLocaleString("en-IN")} km`
                          : ""}
                        {reminder.intervalMonths ? ` · ${reminder.intervalMonths} mo` : ""}
                      </div>
                    </div>
                    <StatusPill
                      tone={
                        st.status === "overdue"
                          ? "bad"
                          : st.status === "due-soon"
                          ? "warn"
                          : "good"
                      }
                      pulse={st.status === "overdue"}
                    >
                      {st.status !== "ok" && <AlertTriangle className="h-3 w-3" />}
                      {st.label}
                    </StatusPill>
                  </div>

                  <div className="mt-3 h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        st.status === "overdue"
                          ? "bg-rose-500"
                          : st.status === "due-soon"
                          ? "bg-amber-400"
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
                        className="btn-secondary px-2.5 py-1 text-[10px]"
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
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/12 px-2.5 py-1 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/20 transition"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Reset
                    </button>
                    <button
                      onClick={() => deleteReminder(reminder.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {evaluatedReminders.length === 0 && (
                <p className="text-xs text-zinc-500 py-8 text-center">No alerts configured yet.</p>
              )}
            </div>
          </div>

          <div className="panel p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="spec-label">Work Orders</div>
                <h2 className="font-display text-base font-bold text-white mt-0.5">
                  Maintenance History
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => exportServiceCsv(activeBike, bikeServiceLogs)}
                  className="btn-secondary px-2.5 py-1.5 text-[10px]"
                >
                  <Download className="h-3 w-3" /> CSV
                </button>
                <button onClick={openServiceModal} className="btn-primary px-3 py-1.5 text-[11px]">
                  <Plus className="h-3.5 w-3.5" /> Log Work
                </button>
              </div>
            </div>
            <input
              ref={serviceFileInputRef}
              type="file"
              accept="image/*,application/pdf"
              multiple
              className="hidden"
              onChange={(e) => handleQuickServiceReceiptUpload(e.target.files)}
            />
            {srvUploadError && (
              <p className="text-[11px] text-rose-400 mb-3">{srvUploadError}</p>
            )}
            <div className="space-y-3">
              {bikeServiceLogs.map((srv) => {
                const receipts = getServiceReceipts(srv);
                const authorized = isAuthorizedGarage(srv);
                return (
                  <div key={srv.id} className="panel-inset p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white">{srv.title}</div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400 mt-1 telemetry-num">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" /> {formatDateDdMm(srv.date, true)}
                          </span>
                          <span>· {srv.odometerKm.toLocaleString("en-IN")} km</span>
                          <span>· {srv.category}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-bold text-white telemetry-num">
                          {formatInr(srv.totalCost)}
                        </div>
                        <div className="text-[10px] text-zinc-500 telemetry-num mt-0.5">
                          P {formatInr(srv.partsCost)} / L {formatInr(srv.laborCost)}
                        </div>
                      </div>
                    </div>

                    {/* Prominent Authorized Garage / Workshop Banner */}
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                        authorized
                          ? "border-emerald-500/30 bg-emerald-500/10"
                          : "border-white/10 bg-white/[0.03]"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {authorized ? (
                          <BadgeCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Building2 className="h-4 w-4 text-zinc-400 shrink-0" />
                        )}
                        <span className="text-xs font-bold text-white truncate">
                          {srv.workshop}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                          authorized ? "text-emerald-300" : "text-zinc-400"
                        }`}
                      >
                        {authorized ? "Authorized Garage" : "Independent / DIY"}
                      </span>
                    </div>

                    {srv.notes && (
                      <p className="text-xs text-zinc-300 leading-relaxed">{srv.notes}</p>
                    )}

                    {/* Dedicated Service Receipts Strip */}
                    <div className="pt-2.5 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        {receipts.map((rec, idx) => (
                          <button
                            key={`${rec.name}-${idx}`}
                            onClick={() =>
                              setViewer({
                                kind: "service",
                                id: srv.id,
                                receiptIndex: idx,
                                title: `${srv.title} — Receipt #${idx + 1}`,
                                subtitle: `${srv.workshop} · ${formatDateDdMm(srv.date, true)} · ${rec.name}`,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-accent-soft bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent hover:opacity-90 transition max-w-[190px]"
                            title={`View ${rec.name}`}
                          >
                            <Paperclip className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              Receipt {idx + 1}: {rec.name}
                            </span>
                          </button>
                        ))}

                        <button
                          onClick={() => {
                            setUploadTargetSrvId(srv.id);
                            serviceFileInputRef.current?.click();
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-white/20 bg-white/[0.03] hover:bg-white/[0.08] hover:border-brand-soft px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:text-white transition"
                        >
                          <Upload className="h-3 w-3 text-brand" />
                          {receipts.length > 0 ? "Add Receipt" : "Add Receipt"}
                        </button>
                      </div>

                      <button
                        onClick={() => deleteServiceLog(srv.id)}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition shrink-0"
                        title="Delete service record"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
              {bikeServiceLogs.length === 0 && (
                <p className="text-xs text-zinc-500 py-8 text-center">No service work logged yet.</p>
              )}
            </div>
          </div>
        </div>

        {/* Transport & Relocation History */}
        <div className="panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <div className="spec-label">Relocation &amp; Tow Log</div>
              <h2 className="font-display text-base font-bold text-white mt-0.5 flex items-center gap-2">
                <Truck className="h-4 w-4 text-accent" />
                Transport History
                {bikeTransports.length > 0 && (
                  <span className="text-xs font-normal text-zinc-400 telemetry-num">
                    ({bikeTransports.length})
                  </span>
                )}
              </h2>
            </div>
            <button
              onClick={() => {
                setTOdo(String(activeBike.currentOdometerKm));
                setModal("transport");
              }}
              className="btn-secondary px-3 py-1.5 text-[11px]"
            >
              <Plus className="h-3.5 w-3.5 text-brand" /> Log Transport
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {bikeTransports.map((tr) => (
              <div key={tr.id} className="panel-inset p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white">
                      {tr.fromLocation} <span className="text-zinc-500">→</span> {tr.toLocation}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400 mt-1 telemetry-num">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" /> {formatDateDdMm(tr.date, true)}
                      </span>
                      <span>· {tr.mode}</span>
                      {tr.odometerKm ? <span>· {tr.odometerKm.toLocaleString("en-IN")} km</span> : null}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold text-white telemetry-num">
                      {tr.costInr !== undefined
                        ? tr.costInr === 0
                          ? "Free / RSA"
                          : formatInr(tr.costInr)
                        : "—"}
                    </div>
                    {tr.carrier && (
                      <div className="text-[10px] text-zinc-400 mt-0.5 truncate max-w-[140px]">
                        {tr.carrier}
                      </div>
                    )}
                  </div>
                </div>

                {/* Reasoning Callout */}
                <div
                  className={`rounded-lg border px-3 py-2.5 space-y-1 ${
                    tr.reason === "Breakdown / Tow"
                      ? "border-amber-500/30 bg-amber-500/10"
                      : "border-white/10 bg-white/[0.03]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="spec-label text-zinc-300">Reasoning for Transport</span>
                    <StatusPill tone={tr.reason === "Breakdown / Tow" ? "warn" : "brand"}>
                      {tr.reason}
                    </StatusPill>
                  </div>
                  <p className="text-xs text-zinc-200 leading-relaxed">
                    {tr.reasonDetails || "No additional details recorded."}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    onClick={() =>
                      setViewer({
                        kind: "transport",
                        id: tr.id,
                        title: `Transport Receipt · ${tr.fromLocation} → ${tr.toLocation}`,
                        subtitle: `${formatDateDdMm(tr.date, true)} · ${tr.reason}${tr.carrier ? ` · ${tr.carrier}` : ""}`,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                      tr.receipt
                        ? "border-accent-soft bg-accent-soft text-accent"
                        : "border-white/10 text-zinc-300 hover:text-white hover:bg-white/[0.06]"
                    }`}
                  >
                    <Paperclip className="h-3 w-3" />
                    {tr.receipt ? "View LR / Receipt" : "Add LR / Receipt"}
                  </button>
                  <button
                    onClick={() => deleteTransportLog(tr.id)}
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                    title="Delete transport log"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {bikeTransports.length === 0 && (
              <p className="md:col-span-2 text-xs text-zinc-500 py-6 text-center">
                No transport or relocation records logged for {activeBike.model}. Use this to document towing, shipping, or relocation with clear reasoning.
              </p>
            )}
          </div>
        </div>
        </div>
      )}

      {/* ANALYTICS */}
      {effectiveSubTab === "analytics" && (
        <div className="animate-view-in">
          <AnalyticsView
            fuelLogs={bikeFuelLogs}
            serviceLogs={bikeServiceLogs}
            expenses={bikeExpenses}
          />
        </div>
      )}

      {/* DOCUMENT WALLET */}
      {effectiveSubTab === "docs" && (
        <div className="space-y-4 animate-view-in">
          <div className="panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="spec-label">Digital Wallet · Offline Ready</div>
              <h2 className="font-display text-base font-bold text-white mt-0.5">
                Insurance, RC, PUC & Ownership Records
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Keep policy numbers, expiry alerts, and PDF/photo scans ready on this device.
              </p>
            </div>
            <button onClick={() => setModal("document")} className="btn-primary px-4 py-2.5 shrink-0">
              <Plus className="h-3.5 w-3.5" /> Add Document
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {evaluatedDocs.map(({ doc, expiry }) => {
              const catDot =
                doc.category === "Insurance"
                  ? "bg-emerald-400"
                  : doc.category === "RC"
                  ? "bg-sky-400"
                  : doc.category === "PUC"
                  ? "bg-amber-400"
                  : doc.category === "Warranty"
                  ? "bg-purple-400"
                  : "bg-zinc-400";
              return (
                <div
                  key={doc.id}
                  className="panel-interactive p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#0c0f14] shrink-0">
                          {doc.category === "Insurance" ? (
                            <ShieldCheck className="h-5 w-5 text-emerald-400" />
                          ) : (
                            <FileText className="h-5 w-5 text-accent" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="spec-label inline-flex items-center gap-1.5">
                            <span className={`h-1.5 w-1.5 rounded-full ${catDot}`} />
                            {doc.category}
                          </div>
                          <h3 className="font-display text-sm font-bold text-white truncate mt-0.5">
                            {doc.title}
                          </h3>
                          <div className="text-[11px] text-zinc-400 telemetry-num mt-0.5">
                            {doc.documentNumber}
                          </div>
                        </div>
                      </div>
                      <StatusPill
                        tone={
                          expiry.status === "expired"
                            ? "bad"
                            : expiry.status === "expiring"
                            ? "warn"
                            : "good"
                        }
                        pulse={expiry.status === "expired"}
                      >
                        {expiry.label}
                      </StatusPill>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      <div className="panel-inset px-3 py-2">
                        <span className="spec-label block">Issuer</span>
                        <span className="text-xs font-medium text-zinc-200 truncate block mt-0.5">
                          {doc.issuer || "—"}
                        </span>
                      </div>
                      <div className="panel-inset px-3 py-2">
                        <span className="spec-label block">Expiry Date</span>
                        <span className="text-xs font-semibold text-zinc-100 telemetry-num block mt-0.5">
                          {doc.expiryDate ? formatDateDdMm(doc.expiryDate, true) : "Permanent"}
                        </span>
                      </div>
                    </div>
                    {doc.notes && (
                      <p className="text-[11px] text-zinc-400 mt-3 leading-relaxed">{doc.notes}</p>
                    )}
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-white/[0.06] flex items-center justify-between gap-2">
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
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition ${
                          doc.attachment
                            ? "border-accent-soft bg-accent-soft text-accent"
                            : "border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.08]"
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
                          className="btn-secondary px-2.5 py-1.5 text-[11px]"
                        >
                          <CalendarPlus className="h-3 w-3 text-accent" /> .ics
                        </button>
                      )}
                    </div>
                    <button
                      onClick={() => deleteDocument(doc.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
            {evaluatedDocs.length === 0 && (
              <div className="md:col-span-2 panel p-12 text-center text-xs text-zinc-500">
                No documents saved for {activeBike.model}. Add Insurance, RC, or PUC above.
              </div>
            )}
          </div>

          {/* Ownership Chain & RTO History */}
          <div className="panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <div className="spec-label">Title, Transfer &amp; RTO Log</div>
                <h2 className="font-display text-base font-bold text-white mt-0.5 flex items-center gap-2">
                  <GitCommitHorizontal className="h-4 w-4 text-brand" />
                  Ownership &amp; RC Changes
                  <StatusPill tone="good">{ownerOrdinal}</StatusPill>
                </h2>
              </div>
              <button
                onClick={() => {
                  setOOdo(String(activeBike.currentOdometerKm));
                  setModal("ownership");
                }}
                className="btn-brand px-3.5 py-2 text-[11px]"
              >
                <Plus className="h-3.5 w-3.5" /> Log Change
              </button>
            </div>

            <div className="space-y-3">
              {bikeOwnershipEvents.map((ev) => (
                <div key={ev.id} className="panel-inset p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill
                          tone={
                            ev.type === "Owner Change"
                              ? "warn"
                              : ev.type === "Hypothecation Removal"
                              ? "good"
                              : "brand"
                          }
                        >
                          {ev.type}
                        </StatusPill>
                        <span className="text-sm font-bold text-white">{ev.title}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400 mt-1 telemetry-num">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" /> {formatDateDdMm(ev.date, true)}
                        </span>
                        {ev.rtoOrCity && <span>· {ev.rtoOrCity}</span>}
                        {ev.referenceNo && <span>· Ref {ev.referenceNo}</span>}
                        {ev.odometerKm ? <span>· {ev.odometerKm.toLocaleString("en-IN")} km</span> : null}
                      </div>
                    </div>
                    {ev.feeInr !== undefined && ev.feeInr > 0 && (
                      <div className="text-sm font-bold text-white telemetry-num shrink-0">
                        {formatInr(ev.feeInr)}
                      </div>
                    )}
                  </div>

                  {/* GitHub-style Old -> New diff block */}
                  <div className="rounded-lg border border-white/[0.08] overflow-hidden font-mono text-[11px]">
                    {ev.previousValue && (
                      <div className="px-3 py-1.5 bg-rose-500/10 text-rose-300 flex items-start gap-2">
                        <span className="font-bold select-none">−</span>
                        <span>{ev.previousValue}</span>
                      </div>
                    )}
                    <div className="px-3 py-1.5 bg-emerald-500/10 text-emerald-300 flex items-start gap-2 border-t border-white/[0.05]">
                      <span className="font-bold select-none">+</span>
                      <span>{ev.newValue}</span>
                    </div>
                  </div>

                  {ev.notes && <p className="text-xs text-zinc-400 leading-relaxed">{ev.notes}</p>}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      onClick={() =>
                        setViewer({
                          kind: "ownership",
                          id: ev.id,
                          title: `${ev.type} · ${ev.title}`,
                          subtitle: `${formatDateDdMm(ev.date, true)}${ev.rtoOrCity ? ` · ${ev.rtoOrCity}` : ""}${ev.referenceNo ? ` · Ref ${ev.referenceNo}` : ""}`,
                        })
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                        ev.attachment
                          ? "border-accent-soft bg-accent-soft text-accent"
                          : "border-white/10 text-zinc-300 hover:text-white hover:bg-white/[0.06]"
                      }`}
                    >
                      <Paperclip className="h-3 w-3" />
                      {ev.attachment ? "View Proof" : "Attach Proof / Form"}
                    </button>
                    <button
                      onClick={() => deleteOwnershipEvent(ev.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                      title="Delete ownership event"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {bikeOwnershipEvents.length === 0 && (
                <p className="text-xs text-zinc-500 py-6 text-center">
                  No ownership or RC changes logged yet. Record owner transfers, smart card updates, hypothecation removals, NOC, or plate changes.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PEER DATA */}
      {!isSolo && effectiveSubTab === "compare" && (
        <div className="space-y-4 animate-view-in">
          <div className="panel p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.07]">
              <div>
                <div className="spec-label">Platform Benchmarks</div>
                <h2 className="font-display text-lg font-bold text-white mt-0.5">
                  {activeBike.model} Owner Dataset{" "}
                  <span className="text-zinc-500 text-sm font-normal">
                    (n={benchmark.sampleSize.toLocaleString("en-IN")})
                  </span>
                </h2>
              </div>
              <StatusPill tone={mileageDelta >= 0 ? "good" : "warn"}>
                {mileageDelta >= 0 ? `+${mileageDelta}` : mileageDelta} km/L vs Avg
              </StatusPill>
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
                label="Cost per km (lower is better)"
                youLabel={`₹${totalCostPerKm}`}
                peerLabel={`₹${benchmark.avgCostPerKmInr}`}
                youValue={totalCostPerKm}
                peerValue={benchmark.avgCostPerKmInr}
                maxValue={Math.max(totalCostPerKm, benchmark.avgCostPerKmInr) * 1.35}
                higherIsBetter={false}
              />
            </div>

            <div className="grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-white/[0.07]">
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
            <div className="spec-label">Reliability Reports</div>
            <h3 className="font-display text-base font-bold text-white mt-0.5 mb-4">
              Common Issues on {activeBike.model}
            </h3>
            <div className="space-y-4">
              {benchmark.commonIssues.map((issue) => (
                <div key={issue.title}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-zinc-200 font-medium">{issue.title}</span>
                    <span className="text-brand font-bold telemetry-num">
                      {issue.percentAffected}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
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

      {/* MODALS */}
      {modal === "fuel" && (
        <Modal
          title="Log Fuel Fill-up"
          subtitle={`${activeBike.brand} ${activeBike.model}`}
          onClose={() => setModal(null)}
        >
          <form onSubmit={handleAddFuel} className="space-y-3.5">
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
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <label className="flex items-center gap-2.5 panel-inset px-3 py-2.5 cursor-pointer select-none">
                <input type="checkbox" checked={fFullTank} onChange={(e) => setFFullTank(e.target.checked)} className="accent-amber-500 h-4 w-4 rounded" />
                <span className="font-medium text-zinc-200">Full Tank</span>
              </label>
              <label className="flex items-center gap-2.5 panel-inset px-3 py-2.5 cursor-pointer select-none">
                <input type="checkbox" checked={fMissedPrev} onChange={(e) => setFMissedPrev(e.target.checked)} className="accent-amber-500 h-4 w-4 rounded" />
                <span className="font-medium text-zinc-300">Missed prev fill</span>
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
            <Field label="Note" hint="Optional">
              <input type="text" value={fNote} onChange={(e) => setFNote(e.target.value)} placeholder="Trip or fuel grade note" className={inputCls} />
            </Field>
            <AttachmentPicker
              label="Receipt Photo / PDF"
              value={fReceipt}
              onChange={setFReceipt}
            />
            <button type="submit" className="btn-primary w-full py-3 mt-1">
              Save Fuel Entry ({formatInr(Number(fTotal) || 0)})
            </button>
          </form>
        </Modal>
      )}

      {modal === "service" && (
        <Modal
          title="Log Service / Repair"
          subtitle={`${activeBike.brand} ${activeBike.model}`}
          onClose={() => setModal(null)}
        >
          <form onSubmit={handleAddService} className="space-y-3.5">
            <Field label="Work Order Title">
              <input type="text" value={sTitle} onChange={(e) => setSTitle(e.target.value)} placeholder="e.g. 15,000 km Annual Service" required className={inputCls} />
            </Field>
            <div className="space-y-2 panel-inset p-3">
              <div className="flex items-center justify-between gap-2">
                <label className="spec-label text-white">Garage / Service Center</label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSIsAuthorized(true)}
                    className={`rounded-md px-2 py-1 text-[10px] font-bold transition ${
                      sIsAuthorized
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                        : "text-zinc-400 border border-transparent hover:text-white"
                    }`}
                  >
                    Authorized
                  </button>
                  <button
                    type="button"
                    onClick={() => setSIsAuthorized(false)}
                    className={`rounded-md px-2 py-1 text-[10px] font-bold transition ${
                      !sIsAuthorized
                        ? "bg-white/10 text-white border border-white/20"
                        : "text-zinc-400 border border-transparent hover:text-white"
                    }`}
                  >
                    Independent
                  </button>
                </div>
              </div>
              <input
                type="text"
                value={sWorkshop}
                onChange={(e) => setSWorkshop(e.target.value)}
                placeholder={sIsAuthorized ? "e.g. RE Company Service, BTM" : "e.g. Torque Garage, Indiranagar"}
                className={inputCls}
                required
              />
            </div>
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
            <div className="grid grid-cols-3 gap-2.5">
              <Field label="Parts (₹)">
                <input type="number" value={sParts} onChange={(e) => setSParts(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
              <Field label="Labor (₹)">
                <input type="number" value={sLabor} onChange={(e) => setSLabor(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
              <Field label="Date">
                <input type="date" value={sDate} onChange={(e) => setSDate(e.target.value)} required className={inputCls} />
              </Field>
            </div>
            <Field label="Items Changed / Notes" hint="Comma-separated for PDF">
              <input type="text" value={sNotes} onChange={(e) => setSNotes(e.target.value)} placeholder="Oil filter, crush washer, chain slack adjusted" className={inputCls} />
            </Field>
            <MultiAttachmentPicker
              label="Service Receipts & Bills"
              values={sReceipts}
              onChange={setSReceipts}
            />
            <button type="submit" className="btn-primary w-full py-3 mt-1">
              Save Work Order ({formatInr((Number(sParts) || 0) + (Number(sLabor) || 0))})
            </button>
          </form>
        </Modal>
      )}

      {modal === "reminder" && (
        <Modal
          title="Schedule Service Alert"
          subtitle="Track by odometer interval or time"
          onClose={() => setModal(null)}
        >
          <form onSubmit={handleAddReminder} className="space-y-3.5">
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
            <button type="submit" className="btn-primary w-full py-3 mt-1">
              Create Interval Alert
            </button>
          </form>
        </Modal>
      )}

      {modal === "transport" && (
        <Modal
          title="Log Vehicle Transport"
          subtitle="Record shipping, relocation, or towing with reasoning"
          onClose={() => setModal(null)}
        >
          <form onSubmit={handleAddTransport} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <Field label="From Location">
                <input type="text" required value={tFrom} onChange={(e) => setTFrom(e.target.value)} placeholder="Bengaluru, KA" className={inputCls} />
              </Field>
              <Field label="To Location">
                <input type="text" required value={tTo} onChange={(e) => setTTo(e.target.value)} placeholder="Leh, Ladakh" className={inputCls} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Reason for Transport">
                <select value={tReason} onChange={(e) => setTReason(e.target.value as TransportReason)} className={inputCls}>
                  {TRANSPORT_REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </Field>
              <Field label="Transport Mode">
                <select value={tMode} onChange={(e) => setTMode(e.target.value as TransportMode)} className={inputCls}>
                  {TRANSPORT_MODES.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Detailed Reasoning" hint="Shown in Passport PDF">
              <textarea
                rows={3}
                required
                value={tReasonDetails}
                onChange={(e) => setTReasonDetails(e.target.value)}
                placeholder="Explain why the vehicle was transported (e.g. shipped ahead of tour, job relocation, towed due to puncture...)"
                className={inputCls}
              />
            </Field>
            <Field label="Carrier / Transporter" hint="Optional">
              <input type="text" value={tCarrier} onChange={(e) => setTCarrier(e.target.value)} placeholder="e.g. Gati, RSA Flatbed, Indian Railways" className={inputCls} />
            </Field>
            <div className="grid grid-cols-3 gap-2.5">
              <Field label="Date">
                <input type="date" value={tDate} onChange={(e) => setTDate(e.target.value)} required className={inputCls} />
              </Field>
              <Field label="Odometer (km)">
                <input type="number" value={tOdo} onChange={(e) => setTOdo(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
              <Field label="Cost (₹)">
                <input type="number" value={tCost} onChange={(e) => setTCost(e.target.value)} placeholder="0" className={`${inputCls} telemetry-num`} />
              </Field>
            </div>
            <AttachmentPicker
              label="LR Copy / Transport Receipt (optional)"
              value={tReceipt}
              onChange={setTReceipt}
            />
            <button type="submit" className="btn-brand w-full py-3 mt-1">
              Save Transport Record
            </button>
          </form>
        </Modal>
      )}

      {modal === "ownership" && (
        <Modal
          title="Log Ownership / RC Change"
          subtitle="Owner transfer, RC update, hypothecation, NOC, or plate change"
          onClose={() => setModal(null)}
        >
          <form onSubmit={handleAddOwnership} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Change Type">
                <select value={oType} onChange={(e) => setOType(e.target.value as OwnershipEventType)} className={inputCls}>
                  {OWNERSHIP_EVENT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </Field>
              <Field label="Date">
                <input type="date" value={oDate} onChange={(e) => setODate(e.target.value)} required className={inputCls} />
              </Field>
            </div>
            <Field label="Summary Title">
              <input
                type="text"
                value={oTitle}
                onChange={(e) => setOTitle(e.target.value)}
                placeholder={
                  oType === "Owner Change"
                    ? "e.g. Ownership Transferred (1st → 2nd)"
                    : oType === "Hypothecation Removal"
                    ? "e.g. Bank Loan Closed & HP Removed"
                    : "e.g. RC Smart Card Re-issued"
                }
                className={inputCls}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Previous (−)" hint="Optional">
                <input
                  type="text"
                  value={oPrev}
                  onChange={(e) => setOPrev(e.target.value)}
                  placeholder="Old owner / reg / bank"
                  className={inputCls}
                />
              </Field>
              <Field label="New / Updated (+)">
                <input
                  type="text"
                  required
                  value={oNew}
                  onChange={(e) => setONew(e.target.value)}
                  placeholder="New owner / reg / clear title"
                  className={inputCls}
                />
              </Field>
            </div>
            {(oType === "RC Update" ||
              oType === "State Re-registration / NOC" ||
              oType === "Number Plate Change") && (
              <label className="flex items-center gap-2.5 panel-inset px-3 py-2 cursor-pointer select-none text-xs">
                <input
                  type="checkbox"
                  checked={oSyncReg}
                  onChange={(e) => setOSyncReg(e.target.checked)}
                  className="accent-purple-500 h-4 w-4 rounded"
                />
                <span className="text-zinc-200">
                  Update vehicle registration plate to{" "}
                  <span className="font-mono font-bold text-white">{oNew || "new value"}</span>
                </span>
              </label>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="RTO / City" hint="Optional">
                <input type="text" value={oRto} onChange={(e) => setORto(e.target.value)} placeholder="e.g. RTO Indiranagar" className={inputCls} />
              </Field>
              <Field label="Ref / Form No." hint="Optional">
                <input type="text" value={oRef} onChange={(e) => setORef(e.target.value)} placeholder="Form 29/30/35, NOC #" className={`${inputCls} uppercase font-mono`} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Odometer (km)" hint="Optional">
                <input type="number" value={oOdo} onChange={(e) => setOOdo(e.target.value)} className={`${inputCls} telemetry-num`} />
              </Field>
              <Field label="RTO / Transfer Fee (₹)" hint="Optional">
                <input type="number" value={oFee} onChange={(e) => setOFee(e.target.value)} placeholder="0" className={`${inputCls} telemetry-num`} />
              </Field>
            </div>
            <Field label="Notes" hint="Optional">
              <input type="text" value={oNotes} onChange={(e) => setONotes(e.target.value)} placeholder="Insurance endorsed, smart card received..." className={inputCls} />
            </Field>
            <AttachmentPicker
              label="Proof / Form 29-30 / NOC / New RC (optional)"
              value={oAttachment}
              onChange={setOAttachment}
            />
            <button type="submit" className="btn-brand w-full py-3 mt-1">
              Save Ownership Record
            </button>
          </form>
        </Modal>
      )}

      {modal === "document" && (
        <Modal
          title="Store Vehicle Document"
          subtitle="Saved locally & synced via Drive"
          onClose={() => setModal(null)}
        >
          <form onSubmit={handleAddDocument} className="space-y-3.5">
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
                  placeholder="POL-123456"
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
                <input type="date" value={dIssueDate} onChange={(e) => setDIssueDate(e.target.value)} className={inputCls} />
              </Field>
              <Field label="Expiry Date" hint="Optional">
                <input type="date" value={dExpiryDate} onChange={(e) => setDExpiryDate(e.target.value)} className={inputCls} />
              </Field>
            </div>
            <Field label="Notes" hint="Optional">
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
            <button type="submit" className="btn-primary w-full py-3 mt-1">
              Save to Document Vault
            </button>
          </form>
        </Modal>
      )}

      {modal === "profile" && (
        <ProfileEditModal
          onClose={() => setModal(null)}
          onSave={(patch) => {
            updateUserProfile(patch);
            setModal(null);
          }}
        />
      )}

      {viewer && (
        <AttachmentViewerModal
          title={viewer.title}
          subtitle={viewer.subtitle}
          ownerName={state.userProfile.name}
          ownerTag={state.userProfile.nametag}
          attachment={activeViewerAttachment}
          onReplace={(att) => {
            if (viewer.kind === "fuel") updateFuelReceipt(viewer.id, att);
            else if (viewer.kind === "service") {
              if (viewer.receiptIndex !== undefined) {
                replaceServiceReceiptAt(viewer.id, viewer.receiptIndex, att);
                if (!att) setViewer(null);
              } else {
                updateServiceReceipt(viewer.id, att);
              }
            } else if (viewer.kind === "transport") {
              updateTransportReceipt(viewer.id, att);
            } else if (viewer.kind === "ownership") {
              updateOwnershipAttachment(viewer.id, att);
            } else updateDocumentAttachment(viewer.id, att);
          }}
          onClose={() => setViewer(null)}
        />
      )}
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  unit,
  accent,
  footer,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  unit?: string;
  accent?: boolean;
  footer?: React.ReactNode;
}) {
  return (
    <div
      className={`panel p-4 sm:p-5 flex flex-col justify-between gap-3 ${
        accent ? "border-accent-soft" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="spec-label">{label}</span>
        <div
          className={`flex h-7 w-7 items-center justify-center rounded-lg border ${
            accent
              ? "border-accent-soft bg-accent-soft text-accent"
              : "border-white/[0.08] bg-white/[0.04] text-zinc-400"
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
        </div>
      </div>

      <div className="mt-0.5">
        <div className="flex items-baseline gap-1.5">
          <span
            className={`text-2xl sm:text-[26px] font-bold tracking-tight telemetry-num ${
              accent ? "text-accent" : "text-white"
            }`}
          >
            {value}
          </span>
          {unit && <span className="text-xs font-medium text-zinc-500">{unit}</span>}
        </div>
        {footer && <div className="mt-2">{footer}</div>}
      </div>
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
  const peerRatio =
    peerAvg !== undefined ? Math.max(0, Math.min(1, peerAvg / Math.max(1, max))) : null;
  const cx = 110;
  const cy = 104;
  const r = 78;
  const startAngle = Math.PI;
  const endAngle = 0;

  const pt = (t: number, rad = r) => {
    const a = startAngle + (endAngle - startAngle) * t;
    return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)];
  };

  const [px, py] = pt(ratio);
  const peerPts =
    peerRatio !== null ? [pt(peerRatio, r + 10), pt(peerRatio, r - 10)] : null;
  const ticks = Array.from({ length: 17 }, (_, i) => i / 16);

  return (
    <svg viewBox="0 0 220 124" className="w-full max-w-[260px] mx-auto block overflow-visible">
      {/* Track */}
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="12"
        strokeLinecap="round"
      />

      {/* Crisp Solid Arc */}
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${px.toFixed(1)} ${py.toFixed(1)}`}
        fill="none"
        stroke={accentHex}
        strokeWidth="12"
        strokeLinecap="round"
        style={{ transition: "all 500ms cubic-bezier(0.22, 1, 0.36, 1)" }}
      />

      {/* Precision Ticks */}
      {ticks.map((t, idx) => {
        const major = idx % 4 === 0;
        const [x1, y1] = pt(t, r - 13);
        const [x2, y2] = pt(t, r - (major ? 22 : 18));
        return (
          <line
            key={t}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={t <= ratio ? "rgba(255,255,255,0.65)" : "rgba(255,255,255,0.12)"}
            strokeWidth={major ? "1.8" : "1"}
            strokeLinecap="round"
          />
        );
      })}

      {/* Peer Avg Marker */}
      {peerPts && (
        <line
          x1={peerPts[0][0]}
          y1={peerPts[0][1]}
          x2={peerPts[1][0]}
          y2={peerPts[1][1]}
          stroke="#ffffff"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      )}

      {/* Value Tip Cap */}
      <circle
        cx={px}
        cy={py}
        r="5"
        fill="#08090c"
        stroke="#ffffff"
        strokeWidth="2.5"
      />

      {/* Digital Readout */}
      <text
        x={cx}
        y={cy - 18}
        textAnchor="middle"
        fill="#ffffff"
        fontSize="32"
        fontWeight="700"
        fontFamily="var(--font-jetbrains), ui-monospace, monospace"
      >
        {value.toFixed(1)}
      </text>
      <text
        x={cx}
        y={cy - 1}
        textAnchor="middle"
        fill="#8b95a7"
        fontSize="9.5"
        fontWeight="600"
        letterSpacing="2.2"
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
    <div className="panel-inset p-4 space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-white">{label}</span>
        <StatusPill tone={isBetter ? "good" : "warn"}>
          {isBetter ? "Ahead" : "Below avg"}
        </StatusPill>
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <span className="w-8 text-[10px] font-bold uppercase text-accent">You</span>
          <div className="h-2.5 flex-1 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full bg-accent transition-all duration-500"
              style={{ width: `${youPct}%` }}
            />
          </div>
          <span className="w-16 text-right text-xs font-bold text-white telemetry-num">
            {youLabel}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="w-8 text-[10px] font-semibold uppercase text-zinc-500">Avg</span>
          <div className="h-2.5 flex-1 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full bg-zinc-500/70 transition-all duration-500"
              style={{ width: `${peerPct}%` }}
            />
          </div>
          <span className="w-16 text-right text-xs text-zinc-400 telemetry-num">
            {peerLabel}
          </span>
        </div>
      </div>
    </div>
  );
}
