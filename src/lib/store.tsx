"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { getLivery, INITIAL_STATE } from "./seed-data";
import {
  AppState,
  Attachment,
  AuthUser,
  CommunityPost,
  DriveSyncMeta,
  ExtraExpense,
  FuelLog,
  LiveryId,
  LiveryTheme,
  NewsSource,
  OwnershipEvent,
  RideRoute,
  ServiceLog,
  ServiceReminder,
  TransportLog,
  UserProfile,
  Vehicle,
  VehicleDocument,
  WorkshopListing,
} from "./types";

const STORAGE_KEY = "motolog_app_state_v2";

interface AppContextValue {
  state: AppState;
  hydrated: boolean;
  activeBike: Vehicle;
  activeLivery: LiveryTheme;
  setActiveBikeId: (id: string) => void;
  setGlobalLivery: (id: LiveryId) => void;
  setSyncLiveryWithVehicle: (sync: boolean) => void;
  setPersonalMode: (solo: boolean) => void;
  updateVehicleLivery: (vehicleId: string, liveryId: LiveryId) => void;
  addBike: (vehicle: Omit<Vehicle, "id" | "installedAccessoryIds">) => void;
  deleteVehicle: (vehicleId: string) => void;
  updateBikeOdometer: (vehicleId: string, odometerKm: number) => void;
  addFuelLog: (log: Omit<FuelLog, "id">) => void;
  updateFuelReceipt: (id: string, receipt: Attachment | undefined) => void;
  deleteFuelLog: (id: string) => void;
  addServiceLog: (log: Omit<ServiceLog, "id">) => void;
  updateServiceReceipt: (id: string, receipt: Attachment | undefined) => void;
  addServiceReceipt: (id: string, receipt: Attachment) => void;
  replaceServiceReceiptAt: (id: string, index: number, receipt: Attachment | undefined) => void;
  deleteServiceLog: (id: string) => void;
  addReminder: (rem: Omit<ServiceReminder, "id">) => void;
  completeReminder: (id: string, odometerKm: number, date: string) => void;
  deleteReminder: (id: string) => void;
  addDocument: (doc: Omit<VehicleDocument, "id">) => void;
  updateDocumentAttachment: (id: string, attachment: Attachment | undefined) => void;
  deleteDocument: (id: string) => void;
  addExpense: (exp: Omit<ExtraExpense, "id">) => void;
  deleteExpense: (id: string) => void;
  addTransportLog: (log: Omit<TransportLog, "id">) => void;
  updateTransportReceipt: (id: string, receipt: Attachment | undefined) => void;
  deleteTransportLog: (id: string) => void;
  addOwnershipEvent: (
    event: Omit<OwnershipEvent, "id">,
    options?: { updateRegNo?: string }
  ) => void;
  updateOwnershipAttachment: (id: string, attachment: Attachment | undefined) => void;
  deleteOwnershipEvent: (id: string) => void;
  addCommunityPost: (post: Omit<CommunityPost, "id" | "likes" | "comments" | "timeAgo">) => void;
  togglePostLike: (postId: string) => void;
  togglePostBookmark: (postId: string) => void;
  addPostComment: (postId: string, text: string) => void;
  toggleMeetupJoin: (meetupId: string) => void;
  addWorkshop: (ws: Omit<WorkshopListing, "id">) => void;
  setAuthUser: (user: AuthUser | null) => void;
  setDriveSync: (meta: DriveSyncMeta) => void;
  updateUserProfile: (patch: Partial<UserProfile>) => void;
  toggleSourceFavourite: (sourceId: string) => void;
  addNewsSource: (source: Omit<NewsSource, "id">) => void;
  deleteNewsSource: (sourceId: string) => void;
  toggleNewsBookmark: (articleId: string) => void;
  setPeerOptIn: (enabled: boolean) => void;
  togglePeerSharedVehicle: (vehicleId: string) => void;
  importFullState: (incoming: AppState) => void;
  toggleAccessoryInstalled: (optionId: string) => void;
  recordAffiliateClick: (optionId: string) => void;
  addRoute: (route: Omit<RideRoute, "id">) => void;
  toggleRouteSaved: (routeId: string) => void;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(INITIAL_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppState>;
        if (parsed && Array.isArray(parsed.bikes) && parsed.bikes.length > 0) {
          setState({
            ...INITIAL_STATE,
            ...parsed,
            documents: Array.isArray(parsed.documents)
              ? parsed.documents
              : INITIAL_STATE.documents,
            expenses: Array.isArray(parsed.expenses)
              ? parsed.expenses
              : INITIAL_STATE.expenses,
            transportLogs: Array.isArray(parsed.transportLogs)
              ? parsed.transportLogs
              : INITIAL_STATE.transportLogs,
            ownershipEvents: Array.isArray(parsed.ownershipEvents)
              ? parsed.ownershipEvents
              : INITIAL_STATE.ownershipEvents,
            personalMode:
              typeof parsed.personalMode === "boolean"
                ? parsed.personalMode
                : INITIAL_STATE.personalMode,
            posts: Array.isArray(parsed.posts) ? parsed.posts : INITIAL_STATE.posts,
            meetups: Array.isArray(parsed.meetups) ? parsed.meetups : INITIAL_STATE.meetups,
            workshops: Array.isArray(parsed.workshops) ? parsed.workshops : INITIAL_STATE.workshops,
            peerOptIn: typeof parsed.peerOptIn === "boolean" ? parsed.peerOptIn : false,
            peerSharedVehicleIds: Array.isArray(parsed.peerSharedVehicleIds) ? parsed.peerSharedVehicleIds : [],
            authUser: parsed.authUser ?? null,
            driveSync: parsed.driveSync ?? {},
            userProfile: {
              ...INITIAL_STATE.userProfile,
              ...(parsed.userProfile ?? {}),
            },
            newsSources: Array.isArray(parsed.newsSources)
              ? parsed.newsSources
              : INITIAL_STATE.newsSources,
            newsArticles: Array.isArray(parsed.newsArticles)
              ? parsed.newsArticles
              : INITIAL_STATE.newsArticles,
          } as AppState);
        }
      }
    } catch {
      // Fallback to seed data
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state, hydrated]);

  const activeBike = useMemo(() => {
    return (
      state.bikes.find((b) => b.id === state.activeBikeId) ?? state.bikes[0]
    );
  }, [state.bikes, state.activeBikeId]);

  const activeLivery = useMemo(() => {
    const id = state.syncLiveryWithVehicle
      ? activeBike.liveryId
      : state.globalLiveryId;
    return getLivery(id);
  }, [state.syncLiveryWithVehicle, state.globalLiveryId, activeBike.liveryId]);

  // Apply dynamic CSS custom properties on document root
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--accent", activeLivery.hex);
    root.style.setProperty("--accent-hover", activeLivery.hoverHex);
    root.style.setProperty("--accent-ink", activeLivery.inkHex);
  }, [activeLivery]);

  const setActiveBikeId = useCallback((id: string) => {
    setState((prev) => ({ ...prev, activeBikeId: id }));
  }, []);

  const setGlobalLivery = useCallback((id: LiveryId) => {
    setState((prev) => ({
      ...prev,
      globalLiveryId: id,
      syncLiveryWithVehicle: false,
    }));
  }, []);

  const setSyncLiveryWithVehicle = useCallback((sync: boolean) => {
    setState((prev) => ({ ...prev, syncLiveryWithVehicle: sync }));
  }, []);

  const setPersonalMode = useCallback((solo: boolean) => {
    setState((prev) => ({ ...prev, personalMode: solo }));
  }, []);

  const updateVehicleLivery = useCallback(
    (vehicleId: string, liveryId: LiveryId) => {
      setState((prev) => ({
        ...prev,
        bikes: prev.bikes.map((b) =>
          b.id === vehicleId ? { ...b, liveryId } : b
        ),
      }));
    },
    []
  );

  const addBike = useCallback(
    (vehicle: Omit<Vehicle, "id" | "installedAccessoryIds">) => {
      const newVehicle: Vehicle = {
        ...vehicle,
        id: makeId("veh"),
        installedAccessoryIds: [],
      };
      setState((prev) => ({
        ...prev,
        activeBikeId: newVehicle.id,
        bikes: [...prev.bikes, newVehicle],
      }));
    },
    []
  );

  const deleteVehicle = useCallback((vehicleId: string) => {
    setState((prev) => {
      if (prev.bikes.length <= 1) return prev;
      const remaining = prev.bikes.filter((b) => b.id !== vehicleId);
      const nextActive =
        prev.activeBikeId === vehicleId ? remaining[0].id : prev.activeBikeId;
      return {
        ...prev,
        activeBikeId: nextActive,
        bikes: remaining,
        fuelLogs: prev.fuelLogs.filter((l) => l.bikeId !== vehicleId),
        serviceLogs: prev.serviceLogs.filter((l) => l.bikeId !== vehicleId),
        reminders: prev.reminders.filter((r) => r.bikeId !== vehicleId),
        documents: prev.documents.filter((d) => d.bikeId !== vehicleId),
        expenses: prev.expenses.filter((e) => e.bikeId !== vehicleId),
        transportLogs: prev.transportLogs.filter((t) => t.bikeId !== vehicleId),
        ownershipEvents: prev.ownershipEvents.filter((o) => o.bikeId !== vehicleId),
      };
    });
  }, []);

  const updateBikeOdometer = useCallback((vehicleId: string, odometerKm: number) => {
    setState((prev) => ({
      ...prev,
      bikes: prev.bikes.map((b) =>
        b.id === vehicleId ? { ...b, currentOdometerKm: odometerKm } : b
      ),
    }));
  }, []);

  const addFuelLog = useCallback((log: Omit<FuelLog, "id">) => {
    const entry: FuelLog = { ...log, id: makeId("fuel") };
    setState((prev) => ({
      ...prev,
      fuelLogs: [...prev.fuelLogs, entry],
      bikes: prev.bikes.map((b) =>
        b.id === log.bikeId && log.odometerKm > b.currentOdometerKm
          ? { ...b, currentOdometerKm: log.odometerKm }
          : b
      ),
    }));
  }, []);

  const deleteFuelLog = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      fuelLogs: prev.fuelLogs.filter((l) => l.id !== id),
    }));
  }, []);

  const updateFuelReceipt = useCallback((id: string, receipt: Attachment | undefined) => {
    setState((prev) => ({
      ...prev,
      fuelLogs: prev.fuelLogs.map((l) => (l.id === id ? { ...l, receipt } : l)),
    }));
  }, []);

  const addServiceLog = useCallback((log: Omit<ServiceLog, "id">) => {
    const entry: ServiceLog = { ...log, id: makeId("srv") };
    setState((prev) => ({
      ...prev,
      serviceLogs: [...prev.serviceLogs, entry],
      bikes: prev.bikes.map((b) =>
        b.id === log.bikeId && log.odometerKm > b.currentOdometerKm
          ? { ...b, currentOdometerKm: log.odometerKm }
          : b
      ),
    }));
  }, []);

  const deleteServiceLog = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      serviceLogs: prev.serviceLogs.filter((l) => l.id !== id),
    }));
  }, []);

  const updateServiceReceipt = useCallback((id: string, receipt: Attachment | undefined) => {
    setState((prev) => ({
      ...prev,
      serviceLogs: prev.serviceLogs.map((l) => (l.id === id ? { ...l, receipt } : l)),
    }));
  }, []);

  const addServiceReceipt = useCallback((id: string, receipt: Attachment) => {
    setState((prev) => ({
      ...prev,
      serviceLogs: prev.serviceLogs.map((l) => {
        if (l.id !== id) return l;
        const existing: Attachment[] = [];
        if (l.receipt) existing.push(l.receipt);
        if (Array.isArray(l.receipts)) existing.push(...l.receipts);
        return { ...l, receipt: undefined, receipts: [...existing, receipt] };
      }),
    }));
  }, []);

  const replaceServiceReceiptAt = useCallback(
    (id: string, index: number, receipt: Attachment | undefined) => {
      setState((prev) => ({
        ...prev,
        serviceLogs: prev.serviceLogs.map((l) => {
          if (l.id !== id) return l;
          const list: Attachment[] = [];
          if (l.receipt) list.push(l.receipt);
          if (Array.isArray(l.receipts)) list.push(...l.receipts);
          if (index < 0 || index >= list.length) return l;
          if (receipt) {
            list[index] = receipt;
          } else {
            list.splice(index, 1);
          }
          return { ...l, receipt: undefined, receipts: list };
        }),
      }));
    },
    []
  );

  const addReminder = useCallback((rem: Omit<ServiceReminder, "id">) => {
    const entry: ServiceReminder = { ...rem, id: makeId("rem") };
    setState((prev) => ({
      ...prev,
      reminders: [...prev.reminders, entry],
    }));
  }, []);

  const completeReminder = useCallback(
    (id: string, odometerKm: number, date: string) => {
      setState((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) =>
          r.id === id
            ? {
                ...r,
                lastDoneOdometerKm:
                  r.intervalKm !== undefined ? odometerKm : r.lastDoneOdometerKm,
                lastDoneDate: date,
              }
            : r
        ),
      }));
    },
    []
  );

  const deleteReminder = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== id),
    }));
  }, []);

  const addDocument = useCallback((doc: Omit<VehicleDocument, "id">) => {
    const entry: VehicleDocument = { ...doc, id: makeId("doc") };
    setState((prev) => ({
      ...prev,
      documents: [entry, ...prev.documents],
    }));
  }, []);

  const updateDocumentAttachment = useCallback(
    (id: string, attachment: Attachment | undefined) => {
      setState((prev) => ({
        ...prev,
        documents: prev.documents.map((d) =>
          d.id === id ? { ...d, attachment } : d
        ),
      }));
    },
    []
  );

  const deleteDocument = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== id),
    }));
  }, []);

  const addExpense = useCallback((exp: Omit<ExtraExpense, "id">) => {
    const entry: ExtraExpense = { ...exp, id: makeId("exp") };
    setState((prev) => ({
      ...prev,
      expenses: [entry, ...prev.expenses],
    }));
  }, []);

  const deleteExpense = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
  }, []);

  const addTransportLog = useCallback((log: Omit<TransportLog, "id">) => {
    const entry: TransportLog = { ...log, id: makeId("trp") };
    setState((prev) => ({
      ...prev,
      transportLogs: [entry, ...prev.transportLogs],
    }));
  }, []);

  const updateTransportReceipt = useCallback((id: string, receipt: Attachment | undefined) => {
    setState((prev) => ({
      ...prev,
      transportLogs: prev.transportLogs.map((t) =>
        t.id === id ? { ...t, receipt } : t
      ),
    }));
  }, []);

  const deleteTransportLog = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      transportLogs: prev.transportLogs.filter((t) => t.id !== id),
    }));
  }, []);

  const addOwnershipEvent = useCallback(
    (event: Omit<OwnershipEvent, "id">, options?: { updateRegNo?: string }) => {
      const entry: OwnershipEvent = { ...event, id: makeId("own") };
      setState((prev) => ({
        ...prev,
        ownershipEvents: [entry, ...prev.ownershipEvents],
        bikes: options?.updateRegNo?.trim()
          ? prev.bikes.map((b) =>
              b.id === event.bikeId
                ? { ...b, registrationNo: options.updateRegNo!.trim().toUpperCase() }
                : b
            )
          : prev.bikes,
      }));
    },
    []
  );

  const updateOwnershipAttachment = useCallback(
    (id: string, attachment: Attachment | undefined) => {
      setState((prev) => ({
        ...prev,
        ownershipEvents: prev.ownershipEvents.map((o) =>
          o.id === id ? { ...o, attachment } : o
        ),
      }));
    },
    []
  );

  const deleteOwnershipEvent = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      ownershipEvents: prev.ownershipEvents.filter((o) => o.id !== id),
    }));
  }, []);

  const addCommunityPost = useCallback(
    (post: Omit<CommunityPost, "id" | "likes" | "comments" | "timeAgo">) => {
      const entry: CommunityPost = {
        ...post,
        id: makeId("post"),
        timeAgo: "Just now",
        likes: 1,
        likedByMe: true,
        comments: [],
      };
      setState((prev) => ({
        ...prev,
        posts: [entry, ...prev.posts],
      }));
    },
    []
  );

  const togglePostLike = useCallback((postId: string) => {
    setState((prev) => ({
      ...prev,
      posts: prev.posts.map((p) => {
        if (p.id !== postId) return p;
        const nextLiked = !p.likedByMe;
        return {
          ...p,
          likedByMe: nextLiked,
          likes: Math.max(0, p.likes + (nextLiked ? 1 : -1)),
        };
      }),
    }));
  }, []);

  const togglePostBookmark = useCallback((postId: string) => {
    setState((prev) => ({
      ...prev,
      posts: prev.posts.map((p) =>
        p.id === postId ? { ...p, bookmarked: !p.bookmarked } : p
      ),
    }));
  }, []);

  const addPostComment = useCallback(
    (postId: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setState((prev) => {
        const veh = prev.bikes.find((b) => b.id === prev.activeBikeId) ?? prev.bikes[0];
        return {
          ...prev,
          posts: prev.posts.map((p) =>
            p.id === postId
              ? {
                  ...p,
                  comments: [
                    ...p.comments,
                    {
                      id: makeId("c"),
                      author: prev.userProfile.name || "Owner",
                      vehicleLabel: `${prev.userProfile.nametag} · ${veh.model}`,
                      timeAgo: "Just now",
                      text: trimmed,
                    },
                  ],
                }
              : p
          ),
        };
      });
    },
    []
  );

  const toggleMeetupJoin = useCallback((meetupId: string) => {
    setState((prev) => ({
      ...prev,
      meetups: prev.meetups.map((m) => {
        if (m.id !== meetupId) return m;
        const nextJoined = !m.joined;
        return {
          ...m,
          joined: nextJoined,
          attendees: Math.max(0, m.attendees + (nextJoined ? 1 : -1)),
        };
      }),
    }));
  }, []);

  const addWorkshop = useCallback((ws: Omit<WorkshopListing, "id">) => {
    const entry: WorkshopListing = { ...ws, id: makeId("ws") };
    setState((prev) => ({
      ...prev,
      workshops: [entry, ...prev.workshops],
    }));
  }, []);

  const setAuthUser = useCallback((user: AuthUser | null) => {
    setState((prev) => ({ ...prev, authUser: user }));
  }, []);

  const setDriveSync = useCallback((meta: DriveSyncMeta) => {
    setState((prev) => ({ ...prev, driveSync: { ...prev.driveSync, ...meta } }));
  }, []);

  const updateUserProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      userProfile: { ...prev.userProfile, ...patch },
    }));
  }, []);

  const toggleSourceFavourite = useCallback((sourceId: string) => {
    setState((prev) => ({
      ...prev,
      newsSources: prev.newsSources.map((s) =>
        s.id === sourceId ? { ...s, favourite: !s.favourite } : s
      ),
    }));
  }, []);

  const addNewsSource = useCallback((source: Omit<NewsSource, "id">) => {
    const entry: NewsSource = { ...source, id: makeId("src") };
    setState((prev) => ({
      ...prev,
      newsSources: [entry, ...prev.newsSources],
    }));
  }, []);

  const deleteNewsSource = useCallback((sourceId: string) => {
    setState((prev) => ({
      ...prev,
      newsSources: prev.newsSources.filter((s) => s.id !== sourceId),
    }));
  }, []);

  const toggleNewsBookmark = useCallback((articleId: string) => {
    setState((prev) => ({
      ...prev,
      newsArticles: prev.newsArticles.map((a) =>
        a.id === articleId ? { ...a, bookmarked: !a.bookmarked } : a
      ),
    }));
  }, []);

  const setPeerOptIn = useCallback((enabled: boolean) => {
    setState((prev) => ({
      ...prev,
      peerOptIn: enabled,
      peerSharedVehicleIds:
        enabled && prev.peerSharedVehicleIds.length === 0
          ? prev.bikes.map((b) => b.id)
          : prev.peerSharedVehicleIds,
    }));
  }, []);

  const togglePeerSharedVehicle = useCallback((vehicleId: string) => {
    setState((prev) => {
      const exists = prev.peerSharedVehicleIds.includes(vehicleId);
      return {
        ...prev,
        peerSharedVehicleIds: exists
          ? prev.peerSharedVehicleIds.filter((id) => id !== vehicleId)
          : [...prev.peerSharedVehicleIds, vehicleId],
      };
    });
  }, []);

  const importFullState = useCallback((incoming: AppState) => {
    if (!incoming || !Array.isArray(incoming.bikes) || incoming.bikes.length === 0) {
      return;
    }
    setState({
      ...INITIAL_STATE,
      ...incoming,
      documents: Array.isArray(incoming.documents) ? incoming.documents : [],
      expenses: Array.isArray(incoming.expenses) ? incoming.expenses : [],
      transportLogs: Array.isArray(incoming.transportLogs) ? incoming.transportLogs : [],
      ownershipEvents: Array.isArray(incoming.ownershipEvents) ? incoming.ownershipEvents : [],
    });
  }, []);

  const toggleAccessoryInstalled = useCallback((optionId: string) => {
    setState((prev) => ({
      ...prev,
      bikes: prev.bikes.map((b) => {
        if (b.id !== prev.activeBikeId) return b;
        const exists = b.installedAccessoryIds.includes(optionId);
        return {
          ...b,
          installedAccessoryIds: exists
            ? b.installedAccessoryIds.filter((x) => x !== optionId)
            : [...b.installedAccessoryIds, optionId],
        };
      }),
    }));
  }, []);

  const recordAffiliateClick = useCallback((optionId: string) => {
    setState((prev) => ({
      ...prev,
      affiliateClicks: {
        ...prev.affiliateClicks,
        [optionId]: (prev.affiliateClicks[optionId] ?? 0) + 1,
      },
    }));
  }, []);

  const addRoute = useCallback((route: Omit<RideRoute, "id">) => {
    const entry: RideRoute = { ...route, id: makeId("route") };
    setState((prev) => ({
      ...prev,
      routes: [entry, ...prev.routes],
      bikes: prev.bikes.map((b) =>
        b.id === route.bikeId
          ? {
              ...b,
              currentOdometerKm: Math.round(b.currentOdometerKm + route.distanceKm),
            }
          : b
      ),
    }));
  }, []);

  const toggleRouteSaved = useCallback((routeId: string) => {
    setState((prev) => ({
      ...prev,
      routes: prev.routes.map((r) =>
        r.id === routeId ? { ...r, saved: !r.saved } : r
      ),
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    setState(INITIAL_STATE);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo(
    () => ({
      state,
      hydrated,
      activeBike,
      activeLivery,
      setActiveBikeId,
      setGlobalLivery,
      setSyncLiveryWithVehicle,
      setPersonalMode,
      updateVehicleLivery,
      addBike,
      deleteVehicle,
      updateBikeOdometer,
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
      addExpense,
      deleteExpense,
      addTransportLog,
      updateTransportReceipt,
      deleteTransportLog,
      addOwnershipEvent,
      updateOwnershipAttachment,
      deleteOwnershipEvent,
      addCommunityPost,
      togglePostLike,
      togglePostBookmark,
      addPostComment,
      toggleMeetupJoin,
      addWorkshop,
      setAuthUser,
      setDriveSync,
      updateUserProfile,
      toggleSourceFavourite,
      addNewsSource,
      deleteNewsSource,
      toggleNewsBookmark,
      setPeerOptIn,
      togglePeerSharedVehicle,
      importFullState,
      toggleAccessoryInstalled,
      recordAffiliateClick,
      addRoute,
      toggleRouteSaved,
      resetDemoData,
    }),
    [
      state,
      hydrated,
      activeBike,
      activeLivery,
      setActiveBikeId,
      setGlobalLivery,
      setSyncLiveryWithVehicle,
      setPersonalMode,
      updateVehicleLivery,
      addBike,
      deleteVehicle,
      updateBikeOdometer,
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
      addExpense,
      deleteExpense,
      addTransportLog,
      updateTransportReceipt,
      deleteTransportLog,
      addOwnershipEvent,
      updateOwnershipAttachment,
      deleteOwnershipEvent,
      addCommunityPost,
      togglePostLike,
      togglePostBookmark,
      addPostComment,
      toggleMeetupJoin,
      addWorkshop,
      setAuthUser,
      setDriveSync,
      updateUserProfile,
      toggleSourceFavourite,
      addNewsSource,
      deleteNewsSource,
      toggleNewsBookmark,
      setPeerOptIn,
      togglePeerSharedVehicle,
      importFullState,
      toggleAccessoryInstalled,
      recordAffiliateClick,
      addRoute,
      toggleRouteSaved,
      resetDemoData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
