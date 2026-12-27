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
        <div className="panel-inset px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand shrink-0">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{value.name}</div>
              <div className="text-[10px] text-zinc-400 telemetry-num">
                {formatBytes(value.sizeBytes)} · {value.mimeType === "application/pdf" ? "PDF" : "Image"}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="btn-secondary px-2.5 py-1 text-[11px]"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => onChange(undefined)}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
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
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-white/[0.02] hover:bg-white/[0.05] hover:border-brand-soft px-3 py-3 text-xs font-medium text-zinc-400 hover:text-white transition"
        >
          {busy ? (
            <span>Processing file…</span>
          ) : (
            <>
              <Upload className="h-3.5 w-3.5 text-brand" />
              <span>Attach receipt photo or PDF</span>
            </>
          )}
        </button>
      )}
      {error && <p className="text-[11px] text-rose-400 mt-1">{error}</p>}
    </div>
  );
}

interface MultiAttachmentPickerProps {
  label?: string;
  values: Attachment[];
  onChange: (attachments: Attachment[]) => void;
}

export function MultiAttachmentPicker({
  label = "Service Receipts & Bills (JPG, PNG, PDF)",
  values,
  onChange,
}: MultiAttachmentPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setBusy(true);
    try {
      const added: Attachment[] = [];
      for (const file of Array.from(fileList)) {
        const att = await readFileAsAttachment(file);
        added.push(att);
      }
      onChange([...values, ...added]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to attach file.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="spec-label">{label}</label>
        {values.length > 0 && (
          <span className="text-[10px] font-semibold text-accent telemetry-num">
            {values.length} attached
          </span>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,application/pdf"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {values.length > 0 && (
        <div className="space-y-1.5">
          {values.map((val, idx) => (
            <div
              key={`${val.name}-${idx}`}
              className="panel-inset px-3 py-2 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-brand shrink-0">
                  <FileText className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{val.name}</div>
                  <div className="text-[10px] text-zinc-400 telemetry-num">
                    {formatBytes(val.sizeBytes)} · {val.mimeType === "application/pdf" ? "PDF" : "Image"}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onChange(values.filter((_, i) => i !== idx))}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                title="Remove receipt"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-white/[0.02] hover:bg-white/[0.05] hover:border-brand-soft px-3 py-2.5 text-xs font-medium text-zinc-300 hover:text-white transition"
      >
        {busy ? (
          <span>Processing receipt…</span>
        ) : (
          <>
            <Upload className="h-3.5 w-3.5 text-brand" />
            <span>{values.length > 0 ? "Add another receipt photo or PDF" : "Attach receipt photos or PDFs"}</span>
          </>
        )}
      </button>
      {error && <p className="text-[11px] text-rose-400 mt-1">{error}</p>}
    </div>
  );
}

interface AttachmentViewerModalProps {
  title: string;
  subtitle?: string;
  ownerName?: string;
  ownerTag?: string;
  attachment?: Attachment;
  onReplace: (attachment: Attachment | undefined) => void;
  onClose: () => void;
}

export function AttachmentViewerModal({
  title,
  subtitle,
  ownerName,
  ownerTag,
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-2xl border border-white/12 bg-[#11151d] shadow-2xl max-h-[90vh] flex flex-col overflow-hidden animate-modal-in">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="spec-label">Stored Receipt / File</span>
              {(ownerName || ownerTag) && (
                <span className="inline-flex items-center gap-1 rounded-full border border-brand-soft bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-white">
                  {ownerName && <span>{ownerName}</span>}
                  {ownerTag && <span className="font-mono text-brand">{ownerTag}</span>}
                </span>
              )}
            </div>
            <h2 className="font-display text-sm font-bold text-white truncate mt-1">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[11px] text-zinc-400 telemetry-num truncate mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-zinc-400 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4 bg-[#07090d] flex items-center justify-center min-h-[260px]">
          {attachment ? (
            attachment.mimeType === "application/pdf" ? (
              <iframe
                src={attachment.dataUrl}
                title={attachment.name}
                className="w-full h-[60vh] rounded-xl border border-white/10 bg-white"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={attachment.dataUrl}
                alt={attachment.name}
                className="max-h-[60vh] w-auto object-contain rounded-xl border border-white/10"
              />
            )
          ) : (
            <div className="text-center py-10">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.04] border border-white/10 mb-3">
                <Paperclip className="h-5 w-5 text-zinc-500" />
              </div>
              <p className="text-sm font-semibold text-zinc-200">No file attached yet</p>
              <p className="text-xs text-zinc-500 mt-1">
                Upload a photo or PDF copy (stored locally on this device).
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-white/[0.07] bg-[#11151d]">
          <input
            ref={inputRef}
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <div className="text-[11px] text-zinc-400 telemetry-num truncate">
            {attachment
              ? `${attachment.name} · ${formatBytes(attachment.sizeBytes)}`
              : "JPG, PNG, WebP, or PDF (max 2 MB)"}
            {error && <span className="text-rose-400 ml-2">{error}</span>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="btn-secondary px-3 py-1.5"
            >
              <Upload className="h-3.5 w-3.5 text-brand" />
              {attachment ? "Replace" : "Upload"}
            </button>
            {attachment && (
              <>
                <a
                  href={attachment.dataUrl}
                  download={attachment.name}
                  className="btn-brand px-3 py-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  Save
                </a>
                <button
                  type="button"
                  onClick={() => onReplace(undefined)}
                  className="p-2 rounded-lg border border-white/10 text-zinc-400 hover:text-rose-400 hover:border-rose-500/30 transition"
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
