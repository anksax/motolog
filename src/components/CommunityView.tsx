"use client";

import React, { useMemo, useState } from "react";
import {
  Bike as BikeIcon,
  Bookmark,
  Calendar,
  Car,
  Heart,
  MapPin,
  MessageSquare,
  Plus,
  Send,
  Users,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { PostCategory } from "@/lib/types";
import { Field, FilterChip, inputCls, Modal, StatusPill } from "./ui";

type CommunityTab = "feed" | "meetups";

const CATEGORIES: (PostCategory | "All" | "My Model")[] = [
  "All",
  "My Model",
  "Trip",
  "Economy",
  "Service",
  "Build",
  "Help",
];

export function CommunityView() {
  const {
    state,
    activeBike,
    addCommunityPost,
    togglePostLike,
    togglePostBookmark,
    addPostComment,
    toggleMeetupJoin,
  } = useApp();

  const [tab, setTab] = useState<CommunityTab>("feed");
  const [filter, setFilter] = useState<PostCategory | "All" | "My Model">("All");
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [showPostModal, setShowPostModal] = useState(false);

  // Composer state
  const [pCat, setPCat] = useState<PostCategory>("Trip");
  const [pTitle, setPTitle] = useState("");
  const [pBody, setPBody] = useState("");
  const [pLocation, setPLocation] = useState("");

  const filteredPosts = useMemo(() => {
    return state.posts.filter((p) => {
      if (filter === "All") return true;
      if (filter === "My Model") return p.modelId === activeBike.modelId;
      return p.category === filter;
    });
  }, [state.posts, filter, activeBike.modelId]);

  function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    if (!pTitle.trim() || !pBody.trim()) return;
    addCommunityPost({
      author: state.userProfile.name || "Owner",
      handle: state.userProfile.nametag || "@owner",
      vehicleModel: activeBike.model,
      modelId: activeBike.modelId,
      kind: activeBike.kind,
      category: pCat,
      location: pLocation.trim() || state.userProfile.city || "India",
      title: pTitle.trim(),
      body: pBody.trim(),
    });
    setPTitle("");
    setPBody("");
    setPLocation("");
    setShowPostModal(false);
    setTab("feed");
    setFilter("All");
  }

  function handleCommentSubmit(e: React.FormEvent, postId: string) {
    e.preventDefault();
    if (!commentDraft.trim()) return;
    addPostComment(postId, commentDraft);
    setCommentDraft("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="spec-label">Community · Clubs & Feed</div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
            Enthusiast Feed
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Dawn run reports, economy logs, service bills, Q&amp;A, and local group meets.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
            <button
              onClick={() => setTab("feed")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === "feed" ? "bg-white/[0.11] text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              Feed ({state.posts.length})
            </button>
            <button
              onClick={() => setTab("meetups")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === "meetups" ? "bg-white/[0.11] text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              Meetups ({state.meetups.length})
            </button>
          </div>
          <button onClick={() => setShowPostModal(true)} className="btn-brand px-4 py-2.5">
            <Plus className="h-3.5 w-3.5" /> Post
          </button>
        </div>
      </div>

      {tab === "feed" ? (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {CATEGORIES.map((cat) => (
              <FilterChip key={cat} active={filter === cat} onClick={() => setFilter(cat)}>
                {cat}
              </FilterChip>
            ))}
          </div>

          <div className="space-y-4 max-w-3xl">
            {filteredPosts.map((post) => {
              const VIcon = post.kind === "car" ? Car : BikeIcon;
              const isOpen = openCommentsId === post.id;
              return (
                <article key={post.id} className="panel overflow-hidden">
                  <div className="p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-brand-soft bg-brand-soft text-brand shrink-0">
                          <VIcon className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-white">{post.author}</span>
                            <span className="text-xs text-zinc-500">{post.handle}</span>
                            <StatusPill tone="brand">{post.vehicleModel}</StatusPill>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-zinc-400 mt-0.5">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3 text-zinc-500" /> {post.location}
                            </span>
                            <span>·</span>
                            <span>{post.timeAgo}</span>
                          </div>
                        </div>
                      </div>
                      <StatusPill tone="neutral">{post.category}</StatusPill>
                    </div>

                    <h2 className="font-display text-base sm:text-lg font-bold text-white mt-4 leading-snug">
                      {post.title}
                    </h2>
                    <p className="text-sm text-zinc-300 mt-1.5 leading-relaxed">
                      {post.body}
                    </p>

                    {post.stats && post.stats.length > 0 && (
                      <div className="grid grid-cols-3 gap-2.5 mt-4">
                        {post.stats.map((st) => (
                          <div key={st.label} className="panel-inset p-3">
                            <div className="spec-label">{st.label}</div>
                            <div className="text-sm font-bold text-brand telemetry-num mt-0.5">
                              {st.value}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Action Bar */}
                  <div className="flex items-center justify-between px-5 sm:px-6 py-3 border-t border-white/[0.06] bg-white/[0.015]">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => togglePostLike(post.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                          post.likedByMe
                            ? "text-brand bg-brand-soft"
                            : "text-zinc-400 hover:text-white hover:bg-white/[0.05]"
                        }`}
                      >
                        <Heart className={`h-4 w-4 ${post.likedByMe ? "fill-brand" : ""}`} />
                        <span className="telemetry-num">{post.likes}</span>
                      </button>
                      <button
                        onClick={() => setOpenCommentsId(isOpen ? null : post.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                          isOpen
                            ? "text-white bg-white/[0.08]"
                            : "text-zinc-400 hover:text-white hover:bg-white/[0.05]"
                        }`}
                      >
                        <MessageSquare className="h-4 w-4" />
                        <span className="telemetry-num">{post.comments.length}</span>
                      </button>
                    </div>
                    <button
                      onClick={() => togglePostBookmark(post.id)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-brand hover:bg-white/[0.05] transition"
                      title="Save post"
                    >
                      <Bookmark
                        className={`h-4 w-4 ${post.bookmarked ? "fill-brand text-brand" : ""}`}
                      />
                    </button>
                  </div>

                  {/* Threaded Replies */}
                  {isOpen && (
                    <div className="border-t border-white/[0.06] bg-[#090b10]/80 p-5 space-y-3">
                      {post.comments.map((c) => (
                        <div key={c.id} className="text-xs border-l-2 border-white/12 pl-3.5 py-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-white">{c.author}</span>
                            <span className="text-[10px] text-brand font-semibold">
                              {c.vehicleLabel}
                            </span>
                            <span className="text-[10px] text-zinc-500">{c.timeAgo}</span>
                          </div>
                          <p className="text-zinc-300 mt-1 leading-relaxed">{c.text}</p>
                        </div>
                      ))}
                      {post.comments.length === 0 && (
                        <p className="text-xs text-zinc-500">No replies yet — start the thread.</p>
                      )}
                      <form
                        onSubmit={(e) => handleCommentSubmit(e, post.id)}
                        className="flex gap-2 pt-2"
                      >
                        <input
                          type="text"
                          value={commentDraft}
                          onChange={(e) => setCommentDraft(e.target.value)}
                          placeholder={`Reply as ${activeBike.model}...`}
                          className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-brand focus:outline-none"
                        />
                        <button type="submit" className="btn-brand px-3.5 py-2">
                          <Send className="h-3.5 w-3.5" /> Send
                        </button>
                      </form>
                    </div>
                  )}
                </article>
              );
            })}
            {filteredPosts.length === 0 && (
              <div className="panel p-12 text-center text-xs text-zinc-500">
                No posts for this filter yet.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 animate-view-in">
          {state.meetups.map((m) => (
            <div key={m.id} className="panel-interactive p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <StatusPill tone="brand">{m.vehicleFocus}</StatusPill>
                  <span className="text-xs font-semibold text-zinc-200 telemetry-num inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-brand" />
                    {m.dateLabel}
                  </span>
                </div>
                <h2 className="font-display text-base font-bold text-white mt-3.5">
                  {m.title}
                </h2>
                <p className="text-xs text-zinc-300 mt-1.5 leading-relaxed">
                  {m.routeSummary}
                </p>
                <div className="text-[11px] text-zinc-400 mt-2.5">
                  {m.city} · Hosted by <span className="text-white font-semibold">{m.host}</span>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-white/[0.06] flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-300 telemetry-num">
                  <Users className="h-3.5 w-3.5 text-brand" />
                  {m.attendees} going
                </span>
                <button
                  onClick={() => toggleMeetupJoin(m.id)}
                  className={`rounded-[10px] px-4 py-2 text-xs font-bold transition ${
                    m.joined
                      ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/20"
                      : "btn-brand"
                  }`}
                >
                  {m.joined ? "Joined" : "Join Run"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showPostModal && (
        <Modal
          title="New Community Post"
          subtitle={`Publishing as ${activeBike.brand} ${activeBike.model}`}
          onClose={() => setShowPostModal(false)}
        >
          <form onSubmit={handleCreatePost} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Category">
                <select value={pCat} onChange={(e) => setPCat(e.target.value as PostCategory)} className={inputCls}>
                  {(["Trip", "Economy", "Service", "Build", "Help"] as PostCategory[]).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Location">
                <input type="text" value={pLocation} onChange={(e) => setPLocation(e.target.value)} placeholder="City / Route" className={inputCls} />
              </Field>
            </div>
            <Field label="Title">
              <input type="text" required value={pTitle} onChange={(e) => setPTitle(e.target.value)} placeholder="Share a run, bill, economy tip, or question" className={inputCls} />
            </Field>
            <Field label="Details">
              <textarea
                rows={4}
                required
                value={pBody}
                onChange={(e) => setPBody(e.target.value)}
                placeholder="Tagged automatically with your active vehicle..."
                className={inputCls}
              />
            </Field>
            <button type="submit" className="btn-brand w-full py-3 mt-1">
              Publish as {activeBike.model}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
