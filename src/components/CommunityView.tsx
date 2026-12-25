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
  X,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { PostCategory } from "@/lib/types";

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
      author: "You",
      handle: "@rider",
      vehicleModel: activeBike.model,
      modelId: activeBike.modelId,
      kind: activeBike.kind,
      category: pCat,
      location: pLocation.trim() || "India",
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
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#323a46]">
        <div>
          <div className="spec-label">Community · Clubs & Feed</div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-1">
            Enthusiast Feed
          </h1>
          <p className="text-xs text-[#9ca7b8] mt-1">
            Dawn run reports, real economy logs, service bills, Q&A, and local group meets.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center border border-[#323a46] bg-[#12151a]">
            <button
              onClick={() => setTab("feed")}
              className={`px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider transition ${
                tab === "feed" ? "bg-accent text-accent-ink" : "text-[#9ca7b8] hover:text-white"
              }`}
            >
              Feed ({state.posts.length})
            </button>
            <button
              onClick={() => setTab("meetups")}
              className={`px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider transition ${
                tab === "meetups" ? "bg-accent text-accent-ink" : "text-[#9ca7b8] hover:text-white"
              }`}
            >
              Meetups ({state.meetups.length})
            </button>
          </div>
          <button
            onClick={() => setShowPostModal(true)}
            className="flex items-center gap-1.5 rounded-sm bg-accent hover:bg-accent-hover px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-accent-ink"
          >
            <Plus className="h-3.5 w-3.5" /> Post
          </button>
        </div>
      </div>

      {tab === "feed" ? (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setFilter(cat)}
                className={`shrink-0 rounded-sm px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${
                  filter === cat
                    ? "bg-white text-[#060708]"
                    : "border border-[#323a46] bg-[#12151a] text-[#9ca7b8] hover:text-white"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Posts */}
          <div className="space-y-4">
            {filteredPosts.map((post) => {
              const VIcon = post.kind === "car" ? Car : BikeIcon;
              const isOpen = openCommentsId === post.id;
              return (
                <article key={post.id} className="panel overflow-hidden">
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center border border-[#3a4352] bg-[#0b0d11] text-accent shrink-0">
                          <VIcon className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-white">{post.author}</span>
                            <span className="text-xs text-[#9ca7b8]">{post.handle}</span>
                            <span className="border border-[#3a4352] bg-[#0b0d11] px-1.5 py-0.5 text-[10px] font-bold uppercase text-accent">
                              {post.vehicleModel}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-[#9ca7b8] mt-0.5">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" /> {post.location}
                            </span>
                            <span>·</span>
                            <span>{post.timeAgo}</span>
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 border border-[#3a4352] bg-[#1a1f27] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-200">
                        {post.category}
                      </span>
                    </div>

                    <h2 className="text-base sm:text-lg font-bold text-white mt-4 leading-snug">
                      {post.title}
                    </h2>
                    <p className="text-sm text-[#c8d0dc] mt-1.5 leading-relaxed">
                      {post.body}
                    </p>

                    {post.stats && post.stats.length > 0 && (
                      <div className="grid grid-cols-3 border border-[#2a313d] bg-[#0b0d11] mt-4">
                        {post.stats.map((st, idx) => (
                          <div
                            key={st.label}
                            className={`p-3 ${idx < post.stats!.length - 1 ? "border-r border-[#2a313d]" : ""}`}
                          >
                            <div className="spec-label">{st.label}</div>
                            <div className="text-sm font-bold text-accent telemetry-num mt-0.5">
                              {st.value}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Action Bar */}
                  <div className="flex items-center justify-between px-5 py-2.5 border-t border-[#2a313d] bg-[#0d1014]">
                    <div className="flex items-center gap-4">
                      <button
                        onClick={() => togglePostLike(post.id)}
                        className={`flex items-center gap-1.5 text-xs font-bold transition ${
                          post.likedByMe ? "text-accent" : "text-[#9ca7b8] hover:text-white"
                        }`}
                      >
                        <Heart className={`h-4 w-4 ${post.likedByMe ? "fill-accent" : ""}`} />
                        <span className="telemetry-num">{post.likes}</span>
                      </button>
                      <button
                        onClick={() => setOpenCommentsId(isOpen ? null : post.id)}
                        className={`flex items-center gap-1.5 text-xs font-bold transition ${
                          isOpen ? "text-white" : "text-[#9ca7b8] hover:text-white"
                        }`}
                      >
                        <MessageSquare className="h-4 w-4" />
                        <span className="telemetry-num">{post.comments.length}</span>
                      </button>
                    </div>
                    <button
                      onClick={() => togglePostBookmark(post.id)}
                      className="text-[#9ca7b8] hover:text-accent transition"
                      title="Save post"
                    >
                      <Bookmark
                        className={`h-4 w-4 ${post.bookmarked ? "fill-accent text-accent" : ""}`}
                      />
                    </button>
                  </div>

                  {/* Comments Thread */}
                  {isOpen && (
                    <div className="border-t border-[#2a313d] bg-[#0b0d11] p-4 space-y-3">
                      {post.comments.map((c) => (
                        <div key={c.id} className="text-xs border-l-2 border-[#323a46] pl-3">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white">{c.author}</span>
                            <span className="text-[10px] text-accent font-semibold">
                              {c.vehicleLabel}
                            </span>
                            <span className="text-[10px] text-[#9ca7b8]">{c.timeAgo}</span>
                          </div>
                          <p className="text-[#c8d0dc] mt-0.5">{c.text}</p>
                        </div>
                      ))}
                      {post.comments.length === 0 && (
                        <p className="text-xs text-[#9ca7b8]">No replies yet — start the thread.</p>
                      )}
                      <form
                        onSubmit={(e) => handleCommentSubmit(e, post.id)}
                        className="flex gap-2 pt-1"
                      >
                        <input
                          type="text"
                          value={commentDraft}
                          onChange={(e) => setCommentDraft(e.target.value)}
                          placeholder={`Reply as ${activeBike.model}...`}
                          className="flex-1 rounded-sm border border-[#323a46] bg-[#12151a] px-3 py-1.5 text-xs text-white focus:border-accent focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="flex items-center gap-1 rounded-sm bg-accent px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-accent-ink"
                        >
                          <Send className="h-3 w-3" /> Send
                        </button>
                      </form>
                    </div>
                  )}
                </article>
              );
            })}
            {filteredPosts.length === 0 && (
              <div className="panel p-10 text-center text-xs text-[#9ca7b8]">
                No posts for this filter yet.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Meetups Grid */
        <div className="grid gap-4 md:grid-cols-2">
          {state.meetups.map((m) => (
            <div key={m.id} className="panel p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="border border-accent-soft bg-accent-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
                    {m.vehicleFocus}
                  </span>
                  <span className="text-[11px] font-bold text-white telemetry-num inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-accent" />
                    {m.dateLabel}
                  </span>
                </div>
                <h2 className="text-base font-bold text-white mt-3">{m.title}</h2>
                <p className="text-xs text-[#c8d0dc] mt-1">{m.routeSummary}</p>
                <div className="text-[11px] text-[#9ca7b8] mt-2">
                  {m.city} · Hosted by <span className="text-white font-semibold">{m.host}</span>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-[#2a313d] flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#c8d0dc] telemetry-num">
                  <Users className="h-3.5 w-3.5 text-accent" />
                  {m.attendees} going
                </span>
                <button
                  onClick={() => toggleMeetupJoin(m.id)}
                  className={`rounded-sm px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider transition ${
                    m.joined
                      ? "border border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                      : "bg-accent text-accent-ink hover:bg-accent-hover"
                  }`}
                >
                  {m.joined ? "Joined" : "Join Run"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Post Modal */}
      {showPostModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
          <div className="w-full max-w-md border border-[#455060] bg-[#12151a] p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#323a46]">
              <h2 className="text-sm font-black uppercase tracking-[0.12em] text-white">
                New Community Post
              </h2>
              <button onClick={() => setShowPostModal(false)} className="p-1 text-[#9ca7b8] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreatePost} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="spec-label block mb-1.5">Category</label>
                  <select
                    value={pCat}
                    onChange={(e) => setPCat(e.target.value as PostCategory)}
                    className={inputCls}
                  >
                    {(["Trip", "Economy", "Service", "Build", "Help"] as PostCategory[]).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="spec-label block mb-1.5">Location</label>
                  <input
                    type="text"
                    value={pLocation}
                    onChange={(e) => setPLocation(e.target.value)}
                    placeholder="City / Route"
                    className={inputCls}
                  />
                </div>
              </div>
              <div>
                <label className="spec-label block mb-1.5">Title</label>
                <input
                  type="text"
                  required
                  value={pTitle}
                  onChange={(e) => setPTitle(e.target.value)}
                  placeholder="Share a run, bill, economy tip, or question"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="spec-label block mb-1.5">Details</label>
                <textarea
                  rows={4}
                  required
                  value={pBody}
                  onChange={(e) => setPBody(e.target.value)}
                  placeholder="Tagged automatically with your active vehicle..."
                  className={inputCls}
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-sm bg-accent hover:bg-accent-hover py-2.5 text-xs font-bold uppercase tracking-widest text-accent-ink"
              >
                Publish as {activeBike.model}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const inputCls =
  "w-full rounded-sm border border-[#323a46] bg-[#0b0d11] px-3 py-2 text-sm text-white focus:border-accent focus:outline-none";
