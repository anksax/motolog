"use client";

import React, { useEffect, useState } from "react";
import {
  Cloud,
  CloudOff,
  Download,
  KeyRound,
  LogOut,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { useApp } from "@/lib/store";
import {
  fetchGoogleUserProfile,
  getGoogleClientId,
  loadStateFromDrive,
  requestGoogleAccessToken,
  revokeGoogleToken,
  saveGoogleClientId,
  syncStateToDrive,
} from "@/lib/google-drive";
import { formatDateDdMm } from "@/lib/metrics";
import { compactInputCls, StatusPill } from "./ui";

export function DriveSyncPanel() {
  const {
    state,
    setAuthUser,
    setDriveSync,
    setPeerOptIn,
    togglePeerSharedVehicle,
    importFullState,
  } = useApp();

  const [clientId, setClientId] = useState("");
  const [showSetup, setShowSetup] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setClientId(getGoogleClientId());
  }, []);

  async function ensureToken(prompt: "" | "consent" = ""): Promise<string> {
    if (accessToken) return accessToken;
    const id = clientId.trim() || getGoogleClientId();
    if (!id) {
      setShowSetup(true);
      throw new Error("Add your Google OAuth Client ID first to enable live sign-in.");
    }
    const token = await requestGoogleAccessToken(id, prompt);
    setAccessToken(token);
    return token;
  }

  async function handleSignIn() {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const token = await ensureToken("consent");
      const profile = await fetchGoogleUserProfile(token);
      setAuthUser(profile);
      setStatusMsg(`Signed in as ${profile.email}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  function handleSignOut() {
    if (accessToken) revokeGoogleToken(accessToken);
    setAccessToken(null);
    setAuthUser(null);
    setStatusMsg("Signed out. Local data remains on this device.");
  }

  async function handleSyncUp() {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const token = await ensureToken();
      const { fileId, syncedAt } = await syncStateToDrive(token, state);
      setDriveSync({ fileId, lastSyncedAt: syncedAt });
      setStatusMsg("Backed up to your Google Drive (motolog-data.json).");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Drive upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLoadDown() {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const token = await ensureToken();
      const result = await loadStateFromDrive(token, state.driveSync.fileId);
      if (!result) {
        setStatusMsg("No MotoLog backup found in your Google Drive yet.");
        return;
      }
      importFullState({
        ...result.state,
        authUser: state.authUser,
        driveSync: { fileId: result.fileId, lastSyncedAt: new Date().toISOString() },
      });
      setStatusMsg("Restored garage & logs from your Google Drive.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Drive restore failed.");
    } finally {
      setBusy(false);
    }
  }

  function handleSaveClientId(e: React.FormEvent) {
    e.preventDefault();
    saveGoogleClientId(clientId);
    setStatusMsg("Google Client ID saved locally.");
    setShowSetup(false);
  }

  const lastSyncLabel = state.driveSync.lastSyncedAt
    ? `${formatDateDdMm(state.driveSync.lastSyncedAt.slice(0, 10), true)} · ${new Date(
        state.driveSync.lastSyncedAt
      ).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`
    : "Never synced";

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Account & Google Drive */}
      <div className="panel p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="spec-label flex items-center gap-1.5">
                {state.authUser ? (
                  <Cloud className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <CloudOff className="h-3.5 w-3.5 text-zinc-500" />
                )}
                Account & Google Drive
              </div>
              <h2 className="font-display text-base font-bold text-white mt-1.5">
                {state.authUser ? state.authUser.name : "Your Data, Your Drive"}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                {state.authUser
                  ? state.authUser.email
                  : "Sign in with Google to save logs, receipts & documents directly to your own Drive."}
              </p>
            </div>
            {state.authUser && (
              <button onClick={handleSignOut} className="btn-secondary px-2.5 py-1.5 text-[11px] hover:text-rose-300 hover:border-rose-500/30">
                <LogOut className="h-3 w-3" /> Out
              </button>
            )}
          </div>

          <div className="mt-4 panel-inset px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="text-zinc-400">Last Drive Sync</span>
            <span className="font-semibold text-white telemetry-num">{lastSyncLabel}</span>
          </div>

          <div className="mt-3.5 flex flex-wrap gap-2">
            {!state.authUser ? (
              <button
                onClick={handleSignIn}
                disabled={busy}
                className="btn-brand px-4 py-2.5 disabled:opacity-60"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {busy ? "Connecting…" : "Sign in with Google"}
              </button>
            ) : (
              <>
                <button onClick={handleSyncUp} disabled={busy} className="btn-brand px-3.5 py-2 disabled:opacity-60">
                  <Upload className="h-3.5 w-3.5" /> Save to Drive
                </button>
                <button onClick={handleLoadDown} disabled={busy} className="btn-secondary px-3.5 py-2 disabled:opacity-60">
                  <Download className="h-3.5 w-3.5" /> Load from Drive
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowSetup((v) => !v)}
              className="btn-secondary px-3 py-2 text-[11px] text-zinc-400"
            >
              {showSetup ? "Hide Setup" : "OAuth Config"}
            </button>
          </div>

          {showSetup && (
            <form onSubmit={handleSaveClientId} className="mt-3.5 panel-inset p-3.5 space-y-2.5 animate-modal-in">
              <div className="spec-label">Google OAuth Client ID</div>
              <input
                type="text"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="123456-abc.apps.googleusercontent.com"
                className={compactInputCls}
              />
              <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-400">
                <span>Or set NEXT_PUBLIC_GOOGLE_CLIENT_ID in Vercel env.</span>
                <button type="submit" className="btn-brand px-3 py-1 text-[10px]">
                  Save
                </button>
              </div>
            </form>
          )}

          {statusMsg && <p className="text-[11px] text-emerald-400 mt-3">{statusMsg}</p>}
          {errorMsg && <p className="text-[11px] text-rose-400 mt-3">{errorMsg}</p>}
        </div>

        <div className="mt-4 pt-3.5 border-t border-white/[0.06] flex items-center gap-2 text-[11px] text-zinc-400">
          <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>Uses drive.file scope — MotoLog can only access its own backup file.</span>
        </div>
      </div>

      {/* Opt-In Peer Sharing Privacy */}
      <div className="panel p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="spec-label">Privacy & Data Sharing</div>
              <h2 className="font-display text-base font-bold text-white mt-1.5">
                Peer Benchmarks (Opt-In)
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                Off by default. Choose whether to share anonymized economy & service totals to power same-model benchmarks.
              </p>
            </div>
            <button
              onClick={() => setPeerOptIn(!state.peerOptIn)}
              className={`shrink-0 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider border transition ${
                state.peerOptIn
                  ? "border-brand-soft bg-brand text-brand-ink shadow-brand"
                  : "border-white/12 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]"
              }`}
            >
              {state.peerOptIn ? "Opted In" : "Off"}
            </button>
          </div>

          {state.peerOptIn ? (
            <div className="mt-4 space-y-2">
              <div className="spec-label">Vehicles Included</div>
              {state.bikes.map((v) => {
                const shared = state.peerSharedVehicleIds.includes(v.id);
                return (
                  <label
                    key={v.id}
                    className="panel-inset px-3.5 py-2.5 flex items-center justify-between cursor-pointer text-xs hover:border-white/15 transition"
                  >
                    <span className="font-semibold text-white">
                      {v.brand} {v.model}{" "}
                      <span className="text-zinc-500 font-normal">({v.year})</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={shared}
                      onChange={() => togglePeerSharedVehicle(v.id)}
                      className="accent-purple-500 h-4 w-4 rounded"
                    />
                  </label>
                );
              })}
            </div>
          ) : (
            <div className="mt-4 panel-inset p-4 space-y-1.5">
              <StatusPill tone="good">Completely Private</StatusPill>
              <p className="text-xs text-zinc-400 leading-relaxed pt-1">
                No stats leave your device or Google Drive. Your name, email, plate number, receipts, and documents are never shared even when opted in.
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 pt-3.5 border-t border-white/[0.06] text-[10px] font-medium text-zinc-500">
          Shared when opted in: Model · Fuel Economy · Service Cost Totals
        </div>
      </div>
    </div>
  );
}
