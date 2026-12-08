"use client";

import { useCallback, useState } from "react";
import { Footer } from "@/components/layout/Footer";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { NoticeBanner } from "@/components/ui/NoticeBanner";
import { Approvals } from "@/features/dashboard/components/Approvals";
import { Assistant } from "@/features/dashboard/components/Assistant";
import { Knowledge } from "@/features/dashboard/components/Knowledge";
import { LoginScreen } from "@/features/dashboard/components/LoginScreen";
import { Overview } from "@/features/dashboard/components/Overview";
import { RequestModal } from "@/features/dashboard/components/RequestModal";
import { Requests } from "@/features/dashboard/components/Requests";
import { useAssistantChat } from "@/features/dashboard/hooks/useAssistantChat";
import { useDashboardData } from "@/features/dashboard/hooks/useDashboardData";
import { useAuth } from "@/hooks/use-session";
import type { Section } from "@/types";

/** Root interactive onboarding workspace component. */
export function Home() {
  const {
    user,
    authLoading,
    authBusy,
    authError,
    loginUsername,
    loginPassword,
    setUser,
    setAuthError,
    setLoginUsername,
    setLoginPassword,
    signIn,
    signOut,
  } = useAuth();

  const [section, setSection] = useState<Section>("Overview");
  const [notice, setNotice] = useState("");
  const [showRequestForm, setShowRequestForm] = useState(false);

  const handleUnauthorized = useCallback(
    (message: string) => {
      setUser(null);
      setAuthError(message);
    },
    [setAuthError, setUser],
  );

  const {
    tasks,
    knowledge,
    activity,
    loading,
    pendingTasks,
    openTasks,
    refresh,
    createRequest,
    updateTask,
  } = useDashboardData({
    user,
    onUnauthorized: handleUnauthorized,
    onNotice: setNotice,
  });

  const { messages, query, sending, setQuery, sendMessage } = useAssistantChat({
    onTaskCreated: refresh,
  });

  async function handleSignIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await signIn();
    if (ok) {
      setSection("Overview");
    }
  }

  async function handleSignOut() {
    try {
      await signOut();
      setSection("Overview");
      setShowRequestForm(false);
      setNotice("");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not sign out.");
    }
  }

  async function handleCreateRequest(payload: {
    title: string;
    description: string;
    category: string;
    location: string;
  }) {
    try {
      setShowRequestForm(false);
      setSection("My requests");
      await createRequest(payload);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not submit the request.");
    }
  }

  if (authLoading) {
    return (
      <main className="auth-shell">
        <p className="auth-loading">Checking your sign-in…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        username={loginUsername}
        password={loginPassword}
        error={authError}
        busy={authBusy}
        onUsernameChange={setLoginUsername}
        onPasswordChange={setLoginPassword}
        onSubmit={(event) => void handleSignIn(event)}
      />
    );
  }

  return (
    <main className="app-shell">
      <Sidebar
        user={user}
        section={section}
        pendingCount={pendingTasks.length}
        onSelectSection={setSection}
        onLocationNotice={() =>
          setNotice("This demo is scoped to one Bengaluru office location.")
        }
      />

      <section className="main-area">
        <Topbar
          user={user}
          section={section}
          onSelectApprovals={() => setSection("Approvals")}
          onSignOut={() => void handleSignOut()}
        />

        <div className="content">
          <NoticeBanner message={notice} onDismiss={() => setNotice("")} />

          {section === "Overview" && (
            <Overview
              tasks={tasks}
              openTasks={openTasks}
              activity={activity}
              loading={loading}
              displayName={user.username === "manager" ? "Manager" : "Utkarsh"}
              canCreateRequest={user.role === "user"}
              onChat={() => setSection("AI assistant")}
              onRequest={() => setShowRequestForm(true)}
              onViewTasks={() => setSection("My requests")}
              onViewApprovals={() =>
                setSection(user.role === "manager" ? "Approvals" : "My requests")
              }
              onViewKnowledge={() => setSection("Knowledge base")}
            />
          )}

          {section === "AI assistant" && (
            <Assistant
              messages={messages}
              query={query}
              sending={sending}
              canCreateRequest={user.role === "user"}
              onQueryChange={setQuery}
              onSend={(text) => void sendMessage(text)}
              onRequest={() => setShowRequestForm(true)}
            />
          )}

          {section === "My requests" && (
            <Requests
              tasks={tasks}
              loading={loading}
              canCreateRequest={user.role === "user"}
              canCompleteRequests={user.role === "user"}
              onCreate={() => setShowRequestForm(true)}
              onUpdate={(task, status) => void updateTask(task, status)}
            />
          )}

          {section === "Approvals" && user.role === "manager" && (
            <Approvals
              tasks={pendingTasks}
              loading={loading}
              onUpdate={(task, status) => void updateTask(task, status)}
              onRequests={() => setSection("My requests")}
            />
          )}

          {section === "Knowledge base" && (
            <Knowledge items={knowledge} loading={loading} />
          )}

          <Footer />
        </div>
      </section>

      <RequestModal
        open={showRequestForm}
        onClose={() => setShowRequestForm(false)}
        onSubmit={handleCreateRequest}
      />
    </main>
  );
}
