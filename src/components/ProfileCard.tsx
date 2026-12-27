"use client";

import React, { useEffect, useState } from "react";
import { Check, Pencil, Tag, User } from "lucide-react";
import { useApp } from "@/lib/store";
import { Field, inputCls, Modal, StatusPill } from "./ui";

const TAG_PRESETS = [
  "Touring & Daily Garage",
  "Weekend Track Spec",
  "ADV Explorer",
  "City Commuter",
  "OEM+ Enthusiast",
  "Collector Fleet",
];

export function ProfileCard() {
  const { state, updateUserProfile } = useApp();
  const profile = state.userProfile;
  const [editing, setEditing] = useState(false);

  const initials = (profile.name || "OW")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <>
      <div className="panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft border border-brand-soft text-brand font-display text-base font-bold shrink-0">
            {initials || <User className="h-5 w-5" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-base font-bold text-white truncate">
                {profile.name}
              </span>
              <span className="text-xs font-mono font-semibold text-brand">
                {profile.nametag}
              </span>
              <StatusPill tone="accent">
                <Tag className="h-2.5 w-2.5" />
                {profile.overviewTag || "Owner"}
              </StatusPill>
            </div>
            {profile.city && (
              <div className="text-[11px] text-zinc-400 mt-0.5">{profile.city}</div>
            )}
            {profile.bio && (
              <p className="text-xs text-zinc-300 mt-1.5 leading-relaxed max-w-xl">
                {profile.bio}
              </p>
            )}
            <div className="text-[10px] text-zinc-500 mt-1.5">
              Printed on every fuel, service, and transport receipt &amp; Passport PDF.
            </div>
          </div>
        </div>

        <button
          onClick={() => setEditing(true)}
          className="btn-secondary px-3.5 py-2 shrink-0"
        >
          <Pencil className="h-3.5 w-3.5 text-brand" />
          Edit Profile
        </button>
      </div>

      {editing && (
        <ProfileEditModal
          onClose={() => setEditing(false)}
          onSave={(next) => {
            updateUserProfile(next);
            setEditing(false);
          }}
        />
      )}
    </>
  );
}

export function ProfileEditModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (patch: {
    name: string;
    nametag: string;
    overviewTag: string;
    city: string;
    bio: string;
  }) => void;
}) {
  const { state } = useApp();
  const [name, setName] = useState(state.userProfile.name);
  const [nametag, setNametag] = useState(state.userProfile.nametag);
  const [overviewTag, setOverviewTag] = useState(state.userProfile.overviewTag);
  const [city, setCity] = useState(state.userProfile.city);
  const [bio, setBio] = useState(state.userProfile.bio);

  useEffect(() => {
    setName(state.userProfile.name);
    setNametag(state.userProfile.nametag);
    setOverviewTag(state.userProfile.overviewTag);
    setCity(state.userProfile.city);
    setBio(state.userProfile.bio);
  }, [state.userProfile]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedTag = nametag.trim()
      ? nametag.trim().startsWith("@")
        ? nametag.trim().toLowerCase().replace(/\s+/g, "")
        : `@${nametag.trim().toLowerCase().replace(/\s+/g, "")}`
      : "@owner";
    onSave({
      name: name.trim() || "Vehicle Owner",
      nametag: cleanedTag,
      overviewTag: overviewTag.trim() || "Daily Garage",
      city: city.trim(),
      bio: bio.trim(),
    });
  }

  return (
    <Modal
      title="Customize Owner Profile"
      subtitle="Shown on Overview, receipts, Passport PDF & community posts"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Owner Name">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ankur Saxena"
              className={inputCls}
            />
          </Field>
          <Field label="Nametag / Handle">
            <input
              type="text"
              required
              value={nametag}
              onChange={(e) => setNametag(e.target.value)}
              placeholder="@ankur"
              className={`${inputCls} font-mono`}
            />
          </Field>
        </div>

        <Field label="Overview Tag" hint="Shown on Overview hero">
          <input
            type="text"
            value={overviewTag}
            onChange={(e) => setOverviewTag(e.target.value)}
            placeholder="Touring & Daily Garage"
            className={inputCls}
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {TAG_PRESETS.map((preset) => (
              <button
                type="button"
                key={preset}
                onClick={() => setOverviewTag(preset)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-semibold border transition ${
                  overviewTag === preset
                    ? "bg-brand text-brand-ink border-brand"
                    : "bg-[#0c0f14] text-zinc-400 border-white/10 hover:text-white"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </Field>

        <Field label="City / Region" hint="Optional">
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Bengaluru, KA"
            className={inputCls}
          />
        </Field>

        <Field label="Bio / Garage Note" hint="Optional">
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Short note about your riding/driving style..."
            className={inputCls}
          />
        </Field>

        <button type="submit" className="btn-brand w-full py-3 mt-1">
          <Check className="h-4 w-4" />
          Save Profile
        </button>
      </form>
    </Modal>
  );
}
