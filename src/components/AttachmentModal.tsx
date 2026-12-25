"use client";

import React, { useRef, useState } from "react";
import { Download, FileText, Paperclip, Trash2, Upload, X } from "lucide-react";
import { Attachment } from "@/lib/types";
import { formatBytes, readFileAsAttachment } from "@/lib/files";

interface AttachmentPickerProps {
  label?: string;
  value?: Attachment;
  onChange: (attachment: Attachment | undefined) => void;
  compact?: boolean;
}

export function AttachmentPicker({
  label = "Receipt / File (JPG, PNG, PDF)",
  value,
  onChange,
  compact = false,
}: AttachmentPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const att = await readFileAsAttachment(file);
      onChange(att);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to attach file.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      {!compact && <label className="spec-label block mb-1.5">{label}</label>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {value ? (
        <div className="panel-inset px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="h-4 w-4 text-accent shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{value.name}</div>
              <div className="text-[10px] text-[#7c8594] telemetry-num">
                {formatBytes(value.sizeBytes)} · {value.mimeType === "application/pdf" ? "PDF" : "Image"}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="border border-[#2f3642] bg-[#1a1f26] px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-200 hover:bg-[#232933]"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => onChange(undefined)}
              className="p-1 text-[#6d7685] hover:text-rose-400"
              title="Remove attachment"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="w-full flex items-center justify-center gap-2 border border-dashed border-[#343c4a] bg-[#0e1115] px-3 py-2.5 text-xs font-semibold text-[#9aa3b2] hover:border-accent hover:text-white transition"
        >
          {busy ? (
            <span>Processing file…</span>
          ) : (
            <>
              <Upload className="h-3.5 w-3.5 text-accent" />
              <span>Attach receipt photo or PDF</span>
            </>
          )}
        </button>
      )}
      {error && <p className="text-[11px] text-rose-400 mt-1">{error}</p>}
    </div>
  );
}

interface AttachmentViewerModalProps {
  title: string;
  subtitle?: string;
  attachment?: Attachment;
  onReplace: (attachment: Attachment | undefined) => void;
  onClose: () => void;
}

export function AttachmentViewerModal({
  title,
  subtitle,
  attachment,
  onReplace,
  onClose,
}: AttachmentViewerModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const att = await readFileAsAttachment(file);
      onReplace(att);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not attach file.");
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
      <div className="w-full max-w-2xl border border-[#323946] bg-[#14171c] shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#262b34]">
          <div className="min-w-0">
            <div className="spec-label">Stored File</div>
            <h2 className="text-sm font-black uppercase tracking-[0.08em] text-white truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[11px] text-[#7c8594] telemetry-num truncate">{subtitle}</p>
            )}
          </div>
          <button onClick={onClose} className="p-1.5 text-[#7c8594] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4 bg-[#0c0f13] flex items-center justify-center min-h-[260px]">
          {attachment ? (
            attachment.mimeType === "application/pdf" ? (
              <iframe
                src={attachment.dataUrl}
                title={attachment.name}
                className="w-full h-[60vh] border border-[#262b34] bg-white"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={attachment.dataUrl}
                alt={attachment.name}
                className="max-h-[60vh] w-auto object-contain border border-[#262b34]"
              />
            )
          ) : (
            <div className="text-center py-10">
              <Paperclip className="h-8 w-8 text-[#3f4654] mx-auto mb-2" />
              <p className="text-sm font-semibold text-zinc-300">No file attached yet</p>
              <p className="text-xs text-[#6d7685] mt-1">
                Upload a photo or PDF copy (stored locally on this device).
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-[#262b34] bg-[#14171c]">
          <input
            ref={inputRef}
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <div className="text-[11px] text-[#7c8594] telemetry-num truncate">
            {attachment
              ? `${attachment.name} · ${formatBytes(attachment.sizeBytes)}`
              : "JPG, PNG, WebP, or PDF (max 2 MB)"}
            {error && <span className="text-rose-400 ml-2">{error}</span>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-sm border border-[#323946] bg-[#1a1f26] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white hover:bg-[#242b36]"
            >
              <Upload className="h-3.5 w-3.5 text-accent" />
              {attachment ? "Replace" : "Upload"}
            </button>
            {attachment && (
              <>
                <a
                  href={attachment.dataUrl}
                  download={attachment.name}
                  className="flex items-center gap-1.5 rounded-sm bg-accent px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-accent-ink hover:bg-accent-hover"
                >
                  <Download className="h-3.5 w-3.5" />
                  Save
                </a>
                <button
                  type="button"
                  onClick={() => onReplace(undefined)}
                  className="p-1.5 border border-[#323946] text-[#7c8594] hover:text-rose-400 hover:border-rose-500/40"
                  title="Delete file"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
