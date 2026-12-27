import { Attachment, ServiceLog } from "./types";

const MAX_IMAGE_DIM = 1400;
const IMAGE_QUALITY = 0.78;
const MAX_PDF_BYTES = 2 * 1024 * 1024; // 2 MB cap for localStorage safety

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Reads an image or PDF file into a base64 Attachment.
 * Images are resized/compressed via canvas so multiple receipts fit comfortably in localStorage.
 */
export async function readFileAsAttachment(file: File): Promise<Attachment> {
  const uploadedAt = new Date().toISOString().slice(0, 10);

  if (file.type === "application/pdf") {
    if (file.size > MAX_PDF_BYTES) {
      throw new Error("PDF must be under 2 MB for local storage.");
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Could not read PDF file."));
      reader.readAsDataURL(file);
    });
    return {
      name: file.name,
      mimeType: file.type,
      dataUrl,
      sizeBytes: file.size,
      uploadedAt,
    };
  }

  if (file.type.startsWith("image/")) {
    const rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Could not read image file."));
      reader.readAsDataURL(file);
    });

    // Compress/resize on canvas
    const compressed = await new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", IMAGE_QUALITY));
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });

    const approxBytes = Math.round((compressed.length * 3) / 4);
    return {
      name: file.name,
      mimeType: "image/jpeg",
      dataUrl: compressed,
      sizeBytes: approxBytes,
      uploadedAt,
    };
  }

  throw new Error("Supported formats: JPG, PNG, WebP, or PDF.");
}

export function evaluateDocumentExpiry(expiryDate?: string): {
  status: "valid" | "expiring" | "expired" | "permanent";
  label: string;
  daysLeft?: number;
} {
  if (!expiryDate) return { status: "permanent", label: "No expiry" };
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const exp = new Date(expiryDate);
  exp.setHours(0, 0, 0, 0);
  const daysLeft = Math.ceil((exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (daysLeft < 0) {
    return { status: "expired", label: `Expired ${Math.abs(daysLeft)}d ago`, daysLeft };
  }
  if (daysLeft <= 30) {
    return { status: "expiring", label: `Expires in ${daysLeft}d`, daysLeft };
  }
  return { status: "valid", label: `Valid · ${daysLeft}d left`, daysLeft };
}

/** Returns all attached receipts for a service log (merging legacy single `receipt` + `receipts[]`). */
export function getServiceReceipts(log: Pick<ServiceLog, "receipt" | "receipts">): Attachment[] {
  const list: Attachment[] = [];
  if (log.receipt) list.push(log.receipt);
  if (Array.isArray(log.receipts)) list.push(...log.receipts);
  return list;
}

/** True when explicitly marked authorized, or heuristic matches common authorized dealer names. */
export function isAuthorizedGarage(
  log: Pick<ServiceLog, "workshop" | "isAuthorizedWorkshop">
): boolean {
  if (typeof log.isAuthorizedWorkshop === "boolean") return log.isAuthorizedWorkshop;
  const w = (log.workshop ?? "").toLowerCase();
  return /(authorized|authorised|company service|showroom|dealer|downtown|re company|royal enfield|vw |volkswagen|ktm |triumph |honda |mahindra |hyundai )/.test(
    w
  );
}
