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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between pb-4 border-b border-[#262b34]">
        <div>
          <div className="spec-label">
            Upgrades & Fixes · {activeBike.kind === "car" ? "Automobile" : "Motorcycle"}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-1">
            {activeBike.model} Parts Guide
          </h1>
          <p className="text-xs text-[#8a94a6] mt-1">
            Common problems owners solve, real benefits, and tiered hardware options with partner links.
          </p>
        </div>

        <div className="panel-inset px-4 py-2.5 shrink-0">
          <div className="spec-label">Build Spend</div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-lg font-bold text-accent telemetry-num">
              {formatInr(installedTotal)}
            </span>
            <span className="text-[11px] text-[#7c8594] telemetry-num">
              {activeBike.installedAccessoryIds.length} fitted
            </span>
          </div>
        </div>
      </div>

      {/* Search + Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6d7685]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by problem, part, or brand..."
            className="w-full rounded-sm border border-[#2a303b] bg-[#14171c] pl-9 pr-4 py-2 text-sm text-white placeholder:text-[#5c6575] focus:border-accent focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <Pill
            active={selectedCategory === "All"}
            onClick={() => setSelectedCategory("All")}
            label={`All (${compatibleGroups.length})`}
          />
          <Pill
            active={selectedCategory === "Installed"}
            onClick={() => setSelectedCategory("Installed")}
            label={`Fitted (${activeBike.installedAccessoryIds.length})`}
          />
          {categories.map((cat) => (
            <Pill
              key={cat}
              active={selectedCategory === cat}
              onClick={() => setSelectedCategory(cat)}
              label={cat}
            />
          ))}
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto z-50 md:max-w-md border border-accent bg-[#14171c] px-4 py-3 text-xs text-zinc-200 shadow-2xl">
          <div className="spec-label text-accent">Partner Link Tracked</div>
          <p className="mt-0.5">{toast}</p>
        </div>
      )}

      {/* Problem Groups */}
      <div className="space-y-5">
        {filteredGroups.map((group) => (
          <section key={group.id} className="panel overflow-hidden">
            <div className="border-b border-[#262b34] bg-[#101317] p-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="max-w-2xl">
                  <div className="spec-label text-accent">{group.category}</div>
                  <h2 className="text-base sm:text-lg font-bold text-white mt-1">
                    {group.problemTitle}
                  </h2>
                  <p className="text-xs text-[#8a94a6] mt-1 leading-relaxed">
                    {group.problemDescription}
                  </p>
                </div>
                <div className="shrink-0 panel-inset px-3 py-2 text-center">
                  <div className="text-lg font-bold text-accent telemetry-num leading-none">
                    {group.adoptionPercent}%
                  </div>
                  <div className="spec-label mt-1">Adoption</div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {group.benefits.map((b) => (
                  <span
                    key={b}
                    className="inline-flex items-center gap-1.5 border border-[#28313c] bg-[#151920] px-2.5 py-1 text-[11px] text-zinc-300"
                  >
                    <Check className="h-3 w-3 text-accent shrink-0" />
                    {b}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#222730]">
              {group.options.map((opt) => {
                const isInstalled = activeBike.installedAccessoryIds.includes(opt.id);
                const clicks = state.affiliateClicks[opt.id] ?? 0;

                return (
                  <div
                    key={opt.id}
                    className={`flex flex-col justify-between p-4 ${
                      isInstalled ? "bg-[#161b18]" : "bg-[#14171b]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="border border-[#303744] bg-[#0e1115] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                          {opt.tier}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-zinc-300 font-bold telemetry-num">
                          <Star className="h-3 w-3 fill-accent text-accent" />
                          {opt.rating}
                          <span className="text-[#6d7685] font-normal">
                            ({opt.reviewCount})
                          </span>
                        </span>
                      </div>

                      <div className="mt-3">
                        <div className="spec-label">{opt.brand}</div>
                        <h3 className="text-sm font-bold text-white leading-snug mt-0.5">
                          {opt.name}
                        </h3>
                      </div>

                      <div className="mt-2.5 flex items-baseline justify-between">
                        <span className="text-lg font-bold text-white telemetry-num">
                          {formatInr(opt.priceInr)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] text-[#7c8594]">
                          <Wrench className="h-3 w-3" />
                          {opt.installDifficulty}
                        </span>
                      </div>

                      <div className="mt-3 space-y-1.5 text-[11px]">
                        {opt.pros.slice(0, 2).map((p) => (
                          <div key={p} className="flex items-start gap-1.5 text-zinc-300">
                            <ThumbsUp className="h-3 w-3 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{p}</span>
                          </div>
                        ))}
                        {opt.cons.slice(0, 1).map((c) => (
                          <div key={c} className="flex items-start gap-1.5 text-[#7c8594]">
                            <ThumbsDown className="h-3 w-3 text-[#5c6575] shrink-0 mt-0.5" />
                            <span>{c}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#222730] space-y-2">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleAffiliateClick(opt)}
                          className="flex-1 flex items-center justify-center gap-1.5 rounded-sm bg-accent hover:bg-accent-hover px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-accent-ink transition-colors"
                        >
                          {opt.affiliateVendor}
                          <ExternalLink className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => toggleAccessoryInstalled(opt.id)}
                          className={`rounded-sm border px-2.5 py-2 text-[10px] font-bold uppercase tracking-wider transition ${
                            isInstalled
                              ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                              : "border-[#2f3642] bg-[#1a1f26] text-zinc-300 hover:bg-[#232933]"
                          }`}
                        >
                          {isInstalled ? "Fitted" : "Own"}
                        </button>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-[#6d7685] telemetry-num">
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
          <div className="panel p-10 text-center text-xs text-[#6d7685]">
            No upgrades match the current filter.
          </div>
        )}
      </div>

      <p className="text-[11px] text-[#5c6575] text-center pt-1">
        Disclosure: Purchases through partner links may earn a referral commission at no additional cost. Click tracking is stored locally in this preview.
      </p>
    </div>
  );
}

function Pill({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 rounded-sm px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${
        active
          ? "bg-accent text-accent-ink"
          : "border border-[#2a303b] bg-[#14171c] text-[#8a94a6] hover:text-white"
      }`}
    >
      {label}
    </button>
  );
}
