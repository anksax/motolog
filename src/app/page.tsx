"use client";

import React, { useState } from "react";
import { AppShell, AppTab, QuickActionKind } from "@/components/AppShell";
import { TrackerView } from "@/components/TrackerView";
import { RoutesView } from "@/components/RoutesView";
import { GarageView } from "@/components/GarageView";
import { PeersView } from "@/components/PeersView";
import { CommunityView } from "@/components/CommunityView";
import { NewsView } from "@/components/NewsView";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<AppTab>("tracker");
  const [quickSignal, setQuickSignal] = useState<{
    action: QuickActionKind;
    nonce: number;
  } | null>(null);

  function handleQuickAction(action: QuickActionKind) {
    if (action === "route") {
      setActiveTab("routes");
    } else {
      setActiveTab("tracker");
    }
    setQuickSignal({ action, nonce: Date.now() });
  }

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onQuickAction={handleQuickAction}
    >
      <div key={activeTab} className="animate-view-in">
        {activeTab === "tracker" && (
          <TrackerView
            quickAction={
              quickSignal && quickSignal.action !== "route"
                ? { kind: quickSignal.action, nonce: quickSignal.nonce }
                : null
            }
          />
        )}
        {activeTab === "routes" && (
          <RoutesView
            quickOpenLogNonce={
              quickSignal && quickSignal.action === "route"
                ? quickSignal.nonce
                : null
            }
          />
        )}
        {activeTab === "garage" && <GarageView />}
        {activeTab === "peers" && <PeersView />}
        {activeTab === "community" && <CommunityView />}
        {activeTab === "news" && <NewsView />}
      </div>
    </AppShell>
  );
}
