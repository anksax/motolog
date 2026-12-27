"use client";

import React from "react";
import { X } from "lucide-react";

export const inputCls =
  "w-full rounded-[10px] border border-white/10 bg-[#080a0f]/80 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-[var(--brand-soft)]";

export const compactInputCls =
  "w-full rounded-[10px] border border-white/10 bg-[#080a0f]/80 px-3 py-2 text-xs text-white placeholder:text-zinc-500 telemetry-num transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-[var(--brand-soft)]";

export const chartTooltipStyle: React.CSSProperties = {
  backgroundColor: "rgba(13, 16, 23, 0.96)",
  border: "1px solid rgba(255, 255, 255, 0.12)",
  borderRadius: "12px",
  boxShadow: "0 16px 36px -12px rgba(0, 0, 0, 0.85)",
  fontSize: "12px",
  color: "#f4f6fa",
  padding: "8px 12px",
};

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="spec-label">{label}</label>
        {hint && <span className="text-[10px] text-zinc-500">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

export function Modal({
  title,
  subtitle,
  onClose,
  maxWidth = "max-w-md",
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} rounded-2xl border border-white/12 bg-[#11151d] p-5 sm:p-6 shadow-[0_32px_80px_-20px_rgba(0,0,0,0.95)] max-h-[90vh] overflow-y-auto animate-modal-in`}
      >
        <div className="flex items-start justify-between gap-3 pb-4 mb-5 border-b border-white/[0.07]">
          <div>
            <h2 className="font-display text-base font-bold tracking-tight text-white">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-zinc-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-zinc-400 hover:bg-white/[0.09] hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function StatusPill({
  tone = "neutral",
  pulse = false,
  children,
}: {
  tone?: "brand" | "accent" | "good" | "warn" | "bad" | "neutral";
  pulse?: boolean;
  children: React.ReactNode;
}) {
  const styles: Record<typeof tone, string> = {
    brand: "bg-brand-soft text-brand border-brand-soft",
    accent: "bg-accent-soft text-accent border-accent-soft",
    good: "bg-emerald-500/12 text-emerald-300 border-emerald-500/25",
    warn: "bg-amber-500/12 text-amber-300 border-amber-500/25",
    bad: "bg-rose-500/14 text-rose-300 border-rose-500/30",
    neutral: "bg-white/[0.05] text-zinc-300 border-white/10",
  };
  const dotColors: Record<typeof tone, string> = {
    brand: "bg-brand",
    accent: "bg-accent",
    good: "bg-emerald-400",
    warn: "bg-amber-400",
    bad: "bg-rose-400",
    neutral: "bg-zinc-400",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wide ${styles[tone]}`}
    >
      {pulse && (
        <span
          className={`h-1.5 w-1.5 rounded-full animate-pulse ${dotColors[tone]}`}
        />
      )}
      {children}
    </span>
  );
}

export function FilterChip({
  active,
  onClick,
  tone = "brand",
  children,
}: {
  active: boolean;
  onClick: () => void;
  tone?: "brand" | "accent";
  children: React.ReactNode;
}) {
  const activeCls =
    tone === "accent"
      ? "bg-accent text-accent-ink shadow-accent"
      : "bg-brand text-brand-ink shadow-brand";
  return (
    <button
      onClick={onClick}
      className={`shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition-all duration-150 ${
        active
          ? activeCls
          : "bg-white/[0.04] border border-white/[0.08] text-zinc-400 hover:text-white hover:bg-white/[0.08]"
      }`}
    >
      {children}
    </button>
  );
}
