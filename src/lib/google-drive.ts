import { AppState, AuthUser } from "./types";

const DRIVE_FILE_NAME = "motolog-data.json";
const DRIVE_SCOPE =
  "openid email profile https://www.googleapis.com/auth/drive.file";

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: {
              access_token?: string;
              error?: string;
              error_description?: string;
            }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
          revoke?: (token: string, done: () => void) => void;
        };
      };
    };
  }
}

export function getGoogleClientId(): string {
  if (typeof window !== "undefined") {
    const saved = localStorage.getItem("motolog_google_client_id");
    if (saved && saved.trim()) return saved.trim();
  }
  return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
}

export function saveGoogleClientId(id: string) {
  if (typeof window === "undefined") return;
  if (id.trim()) localStorage.setItem("motolog_google_client_id", id.trim());
  else localStorage.removeItem("motolog_google_client_id");
}

let gisPromise: Promise<void> | null = null;

export function loadGoogleGis(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Browser only"));
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisPromise) return gisPromise;

  gisPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisPromise = null;
      reject(new Error("Could not load Google Sign-In script."));
    };
    document.head.appendChild(script);
  });

  return gisPromise;
}

export async function requestGoogleAccessToken(
  clientId: string,
  prompt: "" | "consent" = ""
): Promise<string> {
  if (!clientId.trim()) {
    throw new Error("Missing Google OAuth Client ID.");
  }
  await loadGoogleGis();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error("Google OAuth2 client unavailable.");
  }

  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || "Sign-in cancelled."));
          return;
        }
        resolve(resp.access_token);
      },
    });
    client.requestAccessToken({ prompt });
  });
}

export async function fetchGoogleUserProfile(accessToken: string): Promise<AuthUser> {
  const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error("Failed to fetch Google account profile.");
  const data = (await res.json()) as {
    name?: string;
    email?: string;
    picture?: string;
  };
  return {
    name: data.name || "Driver",
    email: data.email || "",
    picture: data.picture,
  };
}

async function findDriveBackupFile(accessToken: string): Promise<string | null> {
  const q = encodeURIComponent(
    `name = '${DRIVE_FILE_NAME}' and trashed = false`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&spaces=drive`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) throw new Error("Could not query Google Drive.");
  const json = (await res.json()) as { files?: { id: string }[] };
  return json.files && json.files.length > 0 ? json.files[0].id : null;
}

/**
 * Creates or updates `motolog-data.json` inside the user's own Google Drive
 * using minimal `drive.file` scope.
 */
export async function syncStateToDrive(
  accessToken: string,
  state: AppState
): Promise<{ fileId: string; syncedAt: string }> {
  const existingId =
    state.driveSync.fileId || (await findDriveBackupFile(accessToken));

  const payload = JSON.stringify({
    app: "MotoLog",
    version: 2,
    syncedAt: new Date().toISOString(),
    state,
  });

  const metadata = existingId
    ? { name: DRIVE_FILE_NAME }
    : {
        name: DRIVE_FILE_NAME,
        mimeType: "application/json",
        description: "MotoLog personal garage, logs, receipts & documents backup.",
      };

  const boundary = "motolog_drive_boundary_" + Date.now();
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${payload}\r\n` +
    `--${boundary}--`;

  const url = existingId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`;

  const res = await fetch(url, {
    method: existingId ? "PATCH" : "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Drive upload failed (${res.status}): ${errText.slice(0, 120)}`);
  }

  const saved = (await res.json()) as { id: string };
  return { fileId: saved.id, syncedAt: new Date().toISOString() };
}

export async function loadStateFromDrive(
  accessToken: string,
  knownFileId?: string
): Promise<{ state: AppState; fileId: string } | null> {
  const fileId = knownFileId || (await findDriveBackupFile(accessToken));
  if (!fileId) return null;

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) throw new Error(`Drive download failed (${res.status}).`);
  const parsed = await res.json();
  const nextState = (parsed?.state ?? parsed) as AppState;
  if (!nextState || !Array.isArray(nextState.bikes)) {
    throw new Error("Drive backup file is invalid or corrupted.");
  }
  return { state: nextState, fileId };
}

export function revokeGoogleToken(accessToken: string) {
  window.google?.accounts?.oauth2?.revoke?.(accessToken, () => {});
}
