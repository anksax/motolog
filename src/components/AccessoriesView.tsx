"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  ExternalLink,
  Search,
  Star,
  ThumbsDown,
  ThumbsUp,
  Wrench,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { ACCESSORY_PROBLEMS } from "@/lib/seed-data";
import { AccessoryOption, AccessoryProblemCategory } from "@/lib/types";
import { formatInr } from "@/lib/metrics";
import { FilterChip, StatusPill } from "./ui";

export function AccessoriesView() {
  const { state, activeBike, toggleAccessoryInstalled, recordAffiliateClick } =
    useApp();

  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<
    AccessoryProblemCategory | "All" | "Installed"
  >("All");
  const [toast, setToast] = useState<string | null>(null);

  const compatibleGroups = useMemo(
    () =>
      ACCESSORY_PROBLEMS.filter((g) =>
        g.compatibleKinds.includes(activeBike.kind)
      ),
    [activeBike.kind]
  );

  const categories = useMemo(() => {
    const set = new Set<AccessoryProblemCategory>();
    compatibleGroups.forEach((g) => set.add(g.category));
    return Array.from(set);
  }, [compatibleGroups]);

  const installedTotal = useMemo(() => {
    let total = 0;
    for (const g of ACCESSORY_PROBLEMS) {
      for (const opt of g.options) {
        if (activeBike.installedAccessoryIds.includes(opt.id)) {
          total += opt.priceInr;
        }
      }
    }
    return total;
  }, [activeBike.installedAccessoryIds]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return compatibleGroups.filter((g) => {
      if (selectedCategory === "Installed") {
        if (!g.options.some((o) => activeBike.installedAccessoryIds.includes(o.id))) {
          return false;
        }
      } else if (selectedCategory !== "All" && g.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        g.problemTitle.toLowerCase().includes(q) ||
        g.problemDescription.toLowerCase().includes(q) ||
        g.options.some(
          (o) =>
            o.name.toLowerCase().includes(q) ||
            o.brand.toLowerCase().includes(q)
        )
      );
    });
  }, [compatibleGroups, selectedCategory, query, activeBike.installedAccessoryIds]);

  function handleAffiliateClick(opt: AccessoryOption) {
    recordAffiliateClick(opt.id);
    setToast(
      `Referral logged: ${opt.affiliateVendor} (${opt.commissionPct}%) — ${opt.brand} ${opt.name}`
    );
    window.setTimeout(() => setToast(null), 3500);
  }

  return (
    <div className="space-y-5">
      <div className="panel p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="spec-label">
            Upgrades & Fixes · {activeBike.kind === "car" ? "Automobile" : "Motorcycle"}
          </div>
          <h2 className="font-display text-xl font-bold text-white mt-0.5">
            {activeBike.model} Parts Guide
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Common problems owners solve, real benefits, and tiered hardware picks.
          </p>
        </div>

        <div className="panel-inset px-4 py-3 shrink-0 border-accent-soft bg-accent-soft">
          <div className="spec-label text-accent">Build Spend</div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-xl font-bold text-accent telemetry-num">
              {formatInr(installedTotal)}
            </span>
            <span className="text-[11px] text-zinc-300 telemetry-num">
              {activeBike.installedAccessoryIds.length} fitted
            </span>
          </div>
        </div>
      </div>

      {/* Search + Chips */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by problem, part, or brand..."
            className="w-full rounded-xl border border-white/[0.09] bg-white/[0.03] pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-brand focus:outline-none focus:ring-2 focus:ring-[var(--brand-soft)] transition"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <FilterChip active={selectedCategory === "All"} onClick={() => setSelectedCategory("All")}>
            All ({compatibleGroups.length})
          </FilterChip>
          <FilterChip active={selectedCategory === "Installed"} onClick={() => setSelectedCategory("Installed")}>
            Fitted ({activeBike.installedAccessoryIds.length})
          </FilterChip>
          {categories.map((cat) => (
            <FilterChip key={cat} active={selectedCategory === cat} onClick={() => setSelectedCategory(cat)}>
              {cat}
            </FilterChip>
          ))}
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-24 lg:bottom-6 right-4 left-4 lg:left-auto z-50 lg:max-w-md rounded-2xl border border-brand-soft bg-[#11151d]/95 backdrop-blur-xl px-4 py-3 text-xs text-zinc-200 shadow-2xl animate-modal-in">
          <div className="spec-label text-brand">Partner Link Tracked</div>
          <p className="mt-0.5">{toast}</p>
        </div>
      )}

      {/* Problem Groups */}
      <div className="space-y-5">
        {filteredGroups.map((group) => (
          <section key={group.id} className="panel overflow-hidden">
            <div className="border-b border-white/[0.07] bg-white/[0.02] p-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="max-w-2xl">
                  <div className="spec-label text-brand">{group.category}</div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-white mt-1">
                    {group.problemTitle}
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                    {group.problemDescription}
                  </p>
                </div>
                <div className="shrink-0 panel-inset px-3.5 py-2 text-center">
                  <div className="text-lg font-bold text-brand telemetry-num leading-none">
                    {group.adoptionPercent}%
                  </div>
                  <div className="spec-label mt-1">Adoption</div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {group.benefits.map((b) => (
                  <span
                    key={b}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-[11px] text-zinc-300"
                  >
                    <Check className="h-3 w-3 text-brand shrink-0" />
                    {b}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/[0.06]">
              {group.options.map((opt) => {
                const isInstalled = activeBike.installedAccessoryIds.includes(opt.id);
                const clicks = state.affiliateClicks[opt.id] ?? 0;

                return (
                  <div
                    key={opt.id}
                    className={`flex flex-col justify-between p-5 transition-colors ${
                      isInstalled ? "bg-emerald-500/[0.05]" : "hover:bg-white/[0.02]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <StatusPill
                          tone={
                            opt.tier === "Premium"
                              ? "brand"
                              : opt.tier === "Mid-Range"
                              ? "neutral"
                              : "good"
                          }
                        >
                          {opt.tier}
                        </StatusPill>
                        <span className="inline-flex items-center gap-1 text-[11px] text-zinc-200 font-semibold telemetry-num">
                          <Star className="h-3 w-3 fill-brand text-brand" />
                          {opt.rating}
                          <span className="text-zinc-500 font-normal">({opt.reviewCount})</span>
                        </span>
                      </div>

                      <div className="mt-3.5">
                        <div className="spec-label">{opt.brand}</div>
                        <h4 className="font-display text-sm font-bold text-white leading-snug mt-0.5">
                          {opt.name}
                        </h4>
                      </div>

                      <div className="mt-3 flex items-baseline justify-between gap-2">
                        <span className="text-lg font-bold text-white telemetry-num">
                          {formatInr(opt.priceInr)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] text-zinc-400">
                          <Wrench className="h-3 w-3 text-zinc-500" />
                          {opt.installDifficulty}
                        </span>
                      </div>

                      <div className="mt-3.5 space-y-1.5 text-[11px]">
                        {opt.pros.slice(0, 2).map((p) => (
                          <div key={p} className="flex items-start gap-2 text-zinc-300">
                            <ThumbsUp className="h-3 w-3 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{p}</span>
                          </div>
                        ))}
                        {opt.cons.slice(0, 1).map((c) => (
                          <div key={c} className="flex items-start gap-2 text-zinc-500">
                            <ThumbsDown className="h-3 w-3 text-zinc-600 shrink-0 mt-0.5" />
                            <span>{c}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-white/[0.06] space-y-2">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleAffiliateClick(opt)}
                          className="btn-brand flex-1 py-2 text-[11px]"
                        >
                          {opt.affiliateVendor}
                          <ExternalLink className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => toggleAccessoryInstalled(opt.id)}
                          className={`rounded-[10px] border px-3 py-2 text-[11px] font-semibold transition ${
                            isInstalled
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                              : "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]"
                          }`}
                        >
                          {isInstalled ? "Fitted" : "Own"}
                        </button>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-zinc-500 telemetry-num">
                        <span>Affiliate · {opt.commissionPct}%</span>
                        <span>{clicks} clicks</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}

        {filteredGroups.length === 0 && (
          <div className="panel p-12 text-center text-xs text-zinc-500">
            No upgrades match the current filter.
          </div>
        )}
      </div>

      <p className="text-[11px] text-zinc-500 text-center pt-1">
        Disclosure: Purchases through partner links may earn a referral commission at no extra cost. Click tracking is stored locally in this preview.
      </p>
    </div>
  );
}
