"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import type { Sheet } from "../lib/question";
import { Brand } from "./brand";

export type WorkspaceView = "overview" | "practice" | "review";

interface AppShellProps {
  user: User;
  sheets: Sheet[];
  sheet: Sheet;
  topics: Array<{ name: string; total: number; solved: number }>;
  view: WorkspaceView;
  topic: string;
  questionCount: number;
  reviewCount: number;
  streak: number;
  avatarUrl: string;
  children: React.ReactNode;
  onNavigate: (view: WorkspaceView) => void;
  onSelectTopic: (topic: string) => void;
  onSelectSheet: (sheetId: string) => void;
  onManageSheets: () => void;
  onManageModules: () => void;
  onConnectExtension: () => void;
  onExport: () => void;
  onSignOut: () => void;
}

function ProfileAvatar({ url, fallback }: { url: string; fallback: string }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [url]);

  return (
    <div className="avatar" aria-hidden="true">
      {url && !failed
        ? <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
        : fallback}
    </div>
  );
}

const navigation: Array<{ id: WorkspaceView; icon: string; label: string }> = [
  { id: "overview", icon: "◫", label: "Overview" },
  { id: "practice", icon: "⌘", label: "Practice list" },
  { id: "review", icon: "↻", label: "Review queue" },
];

export function AppShell({
  user,
  sheets,
  sheet,
  topics,
  view,
  topic,
  questionCount,
  reviewCount,
  streak,
  avatarUrl,
  children,
  onNavigate,
  onSelectTopic,
  onSelectSheet,
  onManageSheets,
  onManageModules,
  onConnectExtension,
  onExport,
  onSignOut,
}: AppShellProps) {
  const topicColor = ["#78916f", "#c49b71", "#93aeb3", "#c28f88", "#a695af", "#7da69a"];
  const breadcrumb = view === "overview" ? "Overview" : view === "review" ? "Review queue" : topic || "Practice list";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <div className="sidebar-label">Notebook</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navigation.map((item) => (
            <button
              key={item.id}
              className={`nav-link${view === item.id ? " active" : ""}`}
              type="button"
              aria-current={view === item.id ? "page" : undefined}
              onClick={() => onNavigate(item.id)}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.label}
              {item.id === "practice" && <span className="nav-count">{questionCount}</span>}
              {item.id === "review" && <span className="nav-count">{reviewCount}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-label topics-label">
          Modules
          <button className="icon-button" type="button" aria-label="Manage modules and questions" onClick={onManageModules}>＋</button>
        </div>
        <nav className="topic-nav" aria-label="DSA topics">
          {topics.map((item, index) => (
            <button
              key={item.name}
              className={`topic-link${topic === item.name && view !== "overview" ? " active" : ""}`}
              type="button"
              onClick={() => onSelectTopic(item.name)}
            >
              <i className="topic-color" style={{ background: topicColor[index % topicColor.length] }} />
              <span>{item.name}</span>
              <span className="topic-qty">{item.total}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-card">
            <span className="privacy-icon" aria-hidden="true">◉</span>
            <div><strong>Your progress stays yours</strong><p>Synced privately to your account.</p></div>
          </div>
          <div className="profile">
            <ProfileAvatar url={avatarUrl} fallback={user.email?.trim().charAt(0).toUpperCase() || "P"} />
            <div className="profile-copy"><strong>{user.email || "My practice"}</strong><span>Synced notebook</span></div>
            <button className="profile-sign-out" type="button" onClick={onSignOut}>Sign out</button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-separator">/</span><strong>{breadcrumb}</strong></div>
          <div className="topbar-actions">
            <label className="sheet-picker">Sheet
              <select aria-label="Active DSA sheet" value={sheet.id} onChange={(event) => onSelectSheet(event.target.value)}>
                {sheets.map((item) => {
                  const shared = item.owner_id !== user.id && !item.is_system;
                  const access = item.is_system ? "Default" : shared ? "Shared" : item.visibility;
                  return <option key={item.id} value={item.id}>{item.name} · {access}</option>;
                })}
              </select>
            </label>
            <button id="manage-sheets" className="button button-quiet" type="button" onClick={onManageSheets}>My sheets</button>
            <div className="streak-pill"><span aria-hidden="true">✳</span> <strong>{streak}</strong><span>day streak</span></div>
            <button id="extension-connect" className="button button-quiet" title="Connect the optional LeetCode extension" type="button" onClick={onConnectExtension}>↗ <span>LeetCode</span></button>
            <button id="backup-button" className="button button-quiet" title="Download a JSON export of your progress" type="button" onClick={onExport}>↓ <span>Export</span></button>
          </div>
        </header>
        <div className="page-wrap">
          {children}
          <footer className="page-footer"><span>Made for the long game.</span><span>Practice with purpose <b>✳</b></span></footer>
        </div>
      </main>
    </div>
  );
}
