"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Bookmark,
  ExternalLink,
  Newspaper,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { NewsCategory, NewsSourceCategory } from "@/lib/types";
import { formatDateDdMm } from "@/lib/metrics";
import { matchArticleVehicles } from "@/lib/news";
import { Field, FilterChip, inputCls, Modal, StatusPill } from "./ui";

type NewsFilter = "all" | "garage" | "favourites" | "saved";

const SOURCE_CATEGORIES: NewsSourceCategory[] = [
  "Company",
  "Magazine",
  "Channel",
  "Blog",
  "Club",
];

const NEWS_CATEGORIES: (NewsCategory | "All")[] = [
  "All",
  "Recall",
  "Update",
  "Launch",
  "Review",
  "Accessories",
  "Industry",
];

export function NewsView() {
  const {
    state,
    activeBike,
    toggleSourceFavourite,
    addNewsSource,
    deleteNewsSource,
    toggleNewsBookmark,
  } = useApp();

  const [tab, setTab] = useState<NewsFilter>("all");
  const [catFilter, setCatFilter] = useState<NewsCategory | "All">("All");
  const [query, setQuery] = useState("");
  const [showAddSource, setShowAddSource] = useState(false);

  // Add Source Form
  const [sName, setSName] = useState("");
  const [sCategory, setSCategory] = useState<NewsSourceCategory>("Magazine");
  const [sUrl, setSUrl] = useState("");
  const [sFav, setSFav] = useState(true);

  const favSourceIds = useMemo(
    () => new Set(state.newsSources.filter((s) => s.favourite).map((s) => s.id)),
    [state.newsSources]
  );

  const enrichedArticles = useMemo(() => {
    return state.newsArticles
      .map((article) => ({
        article,
        matchedVehicles: matchArticleVehicles(article, state.bikes),
        isFavSource: favSourceIds.has(article.sourceId),
      }))
      .sort((a, b) => b.article.publishedDate.localeCompare(a.article.publishedDate));
  }, [state.newsArticles, state.bikes, favSourceIds]);

  const garageAlerts = useMemo(
    () => enrichedArticles.filter((x) => x.matchedVehicles.length > 0),
    [enrichedArticles]
  );

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedArticles.filter(({ article, matchedVehicles, isFavSource }) => {
      if (tab === "garage" && matchedVehicles.length === 0) return false;
      if (tab === "favourites" && !isFavSource) return false;
      if (tab === "saved" && !article.bookmarked) return false;
      if (catFilter !== "All" && article.category !== catFilter) return false;
      if (!q) return true;
      return (
        article.title.toLowerCase().includes(q) ||
        article.summary.toLowerCase().includes(q) ||
        article.sourceName.toLowerCase().includes(q) ||
        article.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [enrichedArticles, tab, catFilter, query]);

  const sortedSources = useMemo(() => {
    return [...state.newsSources].sort((a, b) => {
      if (Boolean(a.favourite) !== Boolean(b.favourite)) {
        return a.favourite ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });
  }, [state.newsSources]);

  function handleAddSource(e: React.FormEvent) {
    e.preventDefault();
    if (!sName.trim()) return;
    addNewsSource({
      name: sName.trim(),
      category: sCategory,
      url: sUrl.trim() || undefined,
      favourite: sFav,
    });
    setSName("");
    setSUrl("");
    setSFav(true);
    setShowAddSource(false);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="spec-label inline-flex items-center gap-1.5">
            <Newspaper className="h-3.5 w-3.5 text-brand" />
            Feed, Alerts &amp; Favourites
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
            Auto News &amp; Bulletins
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Follow your favourite companies &amp; magazines, and get alerts whenever your models appear in the news.
          </p>
        </div>

        <button onClick={() => setShowAddSource(true)} className="btn-brand px-4 py-2.5 shrink-0">
          <Plus className="h-3.5 w-3.5" /> Add Source
        </button>
      </div>

      {/* Model-in-the-News Alert Banner */}
      {garageAlerts.length > 0 && (
        <section className="panel border-l-[3px] border-l-amber-400 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 shrink-0">
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-2">
                  Your Garage Models Are in the News
                  <StatusPill tone="warn" pulse>
                    {garageAlerts.length} Alert{garageAlerts.length === 1 ? "" : "s"}
                  </StatusPill>
                </div>
                <p className="text-[11px] text-zinc-400">
                  Auto-matched against {state.bikes.map((b) => b.model).join(", ")}
                </p>
              </div>
            </div>
            <button
              onClick={() => setTab(tab === "garage" ? "all" : "garage")}
              className="btn-secondary px-3 py-1.5 text-[11px]"
            >
              {tab === "garage" ? "Show All News" : "Filter Alerts"}
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {garageAlerts.slice(0, 3).map(({ article, matchedVehicles }) => (
              <div key={article.id} className="panel-inset p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-accent truncate">
                    {matchedVehicles.map((v) => v.model).join(" · ")}
                  </span>
                  <span className="text-[10px] text-zinc-500 telemetry-num shrink-0">
                    {formatDateDdMm(article.publishedDate)}
                  </span>
                </div>
                <div className="text-xs font-semibold text-white leading-snug line-clamp-2">
                  {article.category === "Recall" && (
                    <AlertTriangle className="inline h-3 w-3 text-rose-400 mr-1 -mt-0.5" />
                  )}
                  {article.title}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Split: News Feed + Favourite Sources Rail */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: News Feed */}
        <div className="lg:col-span-8 space-y-4">
          {/* Primary Filter Tabs + Search */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#0c0f14] p-1 overflow-x-auto no-scrollbar">
              {[
                { id: "all" as NewsFilter, label: `All (${enrichedArticles.length})` },
                { id: "garage" as NewsFilter, label: `My Models (${garageAlerts.length})` },
                {
                  id: "favourites" as NewsFilter,
                  label: `Favourites (${enrichedArticles.filter((x) => x.isFavSource).length})`,
                },
                {
                  id: "saved" as NewsFilter,
                  label: `Saved (${enrichedArticles.filter((x) => x.article.bookmarked).length})`,
                },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    tab === t.id
                      ? "bg-brand text-brand-ink"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search headlines, models, companies, magazines..."
                className="w-full rounded-xl border border-white/[0.09] bg-[#0c0f14] pl-10 pr-4 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-brand focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {NEWS_CATEGORIES.map((c) => (
                <FilterChip key={c} active={catFilter === c} onClick={() => setCatFilter(c)}>
                  {c}
                </FilterChip>
              ))}
            </div>
          </div>

          {/* Articles */}
          <div className="space-y-3">
            {filteredArticles.map(({ article, matchedVehicles, isFavSource }) => {
              const matchesActive = matchedVehicles.some((v) => v.id === activeBike.id);
              const catTone =
                article.category === "Recall"
                  ? "bad"
                  : article.category === "Update"
                  ? "warn"
                  : article.category === "Launch"
                  ? "good"
                  : "neutral";
              return (
                <article
                  key={article.id}
                  className={`panel p-5 space-y-3 ${
                    matchesActive ? "border-accent-soft" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => toggleSourceFavourite(article.sourceId)}
                        title={isFavSource ? "Remove source from favourites" : "Add source to favourites"}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0c0f14] px-2.5 py-0.5 text-[11px] font-semibold text-zinc-200 hover:border-brand-soft transition"
                      >
                        <Star
                          className={`h-3 w-3 ${
                            isFavSource ? "fill-brand text-brand" : "text-zinc-500"
                          }`}
                        />
                        {article.sourceName}
                      </button>
                      <StatusPill tone={catTone}>{article.category}</StatusPill>
                      {matchedVehicles.map((mv) => (
                        <StatusPill key={mv.id} tone="accent">
                          <Bell className="h-2.5 w-2.5" />
                          {mv.model}
                        </StatusPill>
                      ))}
                    </div>
                    <span className="text-[11px] text-zinc-500 telemetry-num">
                      {formatDateDdMm(article.publishedDate, true)}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-display text-base font-bold text-white leading-snug">
                      {article.title}
                    </h2>
                    <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                      {article.summary}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                    <div className="flex flex-wrap gap-1.5">
                      {article.keywords.map((kw) => (
                        <span
                          key={kw}
                          className="rounded-md border border-white/[0.08] bg-[#0c0f14] px-2 py-0.5 text-[10px] text-zinc-400"
                        >
                          #{kw}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => toggleNewsBookmark(article.id)}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-brand hover:bg-white/[0.05] transition"
                        title="Save article"
                      >
                        <Bookmark
                          className={`h-4 w-4 ${article.bookmarked ? "fill-brand text-brand" : ""}`}
                        />
                      </button>
                      {article.url && (
                        <a
                          href={article.url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-secondary px-2.5 py-1 text-[11px]"
                        >
                          Read <ExternalLink className="h-3 w-3 text-brand" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
            {filteredArticles.length === 0 && (
              <div className="panel p-12 text-center text-xs text-zinc-500">
                No news matches the current filter.
              </div>
            )}
          </div>
        </div>

        {/* Right: Companies, Magazines & Favourite Sources */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="panel p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <div className="spec-label">Companies &amp; Magazines</div>
                <h2 className="font-display text-base font-bold text-white mt-0.5">
                  Favourite Sources
                </h2>
              </div>
              <span className="text-[11px] font-bold text-brand telemetry-num">
                {favSourceIds.size} ★
              </span>
            </div>

            <div className="space-y-2">
              {sortedSources.map((src) => (
                <div
                  key={src.id}
                  className="panel-inset px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-white truncate">
                        {src.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-zinc-500 mt-0.5">
                      <span>{src.category}</span>
                      {src.url && (
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-zinc-400 hover:text-brand inline-flex items-center gap-0.5"
                        >
                          site <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => toggleSourceFavourite(src.id)}
                      title={src.favourite ? "Unfavourite" : "Add to favourites"}
                      className={`p-1.5 rounded-lg border transition ${
                        src.favourite
                          ? "border-brand-soft bg-brand-soft text-brand"
                          : "border-white/10 text-zinc-500 hover:text-white"
                      }`}
                    >
                      <Star className={`h-3.5 w-3.5 ${src.favourite ? "fill-brand" : ""}`} />
                    </button>
                    <button
                      onClick={() => deleteNewsSource(src.id)}
                      title="Remove source"
                      className="p-1.5 rounded-lg text-zinc-600 hover:text-rose-400 hover:bg-rose-500/10 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => setShowAddSource(true)}
              className="btn-secondary w-full mt-4 py-2 text-[11px]"
            >
              <Plus className="h-3.5 w-3.5 text-brand" />
              Add Company / Magazine
            </button>
          </div>
        </aside>
      </div>

      {/* Add Source Modal */}
      {showAddSource && (
        <Modal
          title="Add News Source"
          subtitle="Follow companies, magazines, YouTube channels, or blogs"
          onClose={() => setShowAddSource(false)}
        >
          <form onSubmit={handleAddSource} className="space-y-3.5">
            <Field label="Name">
              <input
                type="text"
                required
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                placeholder="e.g. TopGear India, RevZilla, Ducati"
                className={inputCls}
              />
            </Field>
            <Field label="Type">
              <select
                value={sCategory}
                onChange={(e) => setSCategory(e.target.value as NewsSourceCategory)}
                className={inputCls}
              >
                {SOURCE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Website URL" hint="Optional">
              <input
                type="url"
                value={sUrl}
                onChange={(e) => setSUrl(e.target.value)}
                placeholder="https://..."
                className={inputCls}
              />
            </Field>
            <label className="flex items-center gap-2.5 panel-inset px-3 py-2.5 cursor-pointer select-none text-xs">
              <input
                type="checkbox"
                checked={sFav}
                onChange={(e) => setSFav(e.target.checked)}
                className="accent-purple-500 h-4 w-4 rounded"
              />
              <span className="font-semibold text-zinc-200">Add to Favourites immediately</span>
            </label>
            <button type="submit" className="btn-brand w-full py-3 mt-1">
              Save Source
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
