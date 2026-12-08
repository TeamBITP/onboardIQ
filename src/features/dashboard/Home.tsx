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
import { Onboarding } from "@/features/onboarding/Onboarding";
import { ONBOARDING_REQUESTS, type OnboardingRequest } from "@/features/onboarding/checklist";
import { useOnboardingProgress } from "@/features/onboarding/useOnboardingProgress";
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
  const [requestForm, setRequestForm] = useState<"general" | OnboardingRequest | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string>();
  const progress = useOnboardingProgress(user?.username);

  function navigate(nextSection: Section) {
    setSelectedRequestId(undefined);
    setSection(nextSection);
    if (nextSection === "Onboarding") void refresh();
  }

  const handleUnauthorized = useCallback(
    (message: string) => {
      setUser(null);
      setRequestForm(null);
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

  const { messages, query, sending, progress: workflowProgress, setQuery, sendMessage } = useAssistantChat({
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
      navigate("Overview");
      setRequestForm(null);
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
    await createRequest(payload);
    setRequestForm(null);
    if (requestForm === "general") navigate("My requests");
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
        onSelectSection={navigate}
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
              onRequest={() => setRequestForm("general")}
              onViewTasks={() => navigate("My requests")}
              progress={progress}
              onViewOnboarding={() => navigate("Onboarding")}
              onViewApprovals={() =>
                setSection(user.role === "manager" ? "Approvals" : "My requests")
              }
              onViewKnowledge={() => setSection("Knowledge base")}
            />
          )}

          {section === "Onboarding" && (
            <Onboarding
              username={user.username}
              progress={progress}
              tasks={tasks}
              requestsLoading={loading}
              canCreateRequest={user.role === "user"}
              onRequest={setRequestForm}
              onViewRequest={(id) => {
                setSelectedRequestId(id);
                setSection("My requests");
              }}
            />
          )}

          {section === "AI assistant" && (
            <Assistant
              messages={messages}
              query={query}
              sending={sending}
              progress={workflowProgress}
              canCreateRequest={user.role === "user"}
              onQueryChange={setQuery}
              onSend={(text) => void sendMessage(text)}
              onRequest={() => setRequestForm("general")}
            />
          )}

          {section === "My requests" && (
            <Requests
              tasks={tasks}
              loading={loading}
              canCreateRequest={user.role === "user"}
              canCompleteRequests={user.role === "user"}
              selectedRequestId={selectedRequestId}
              onCreate={() => setRequestForm("general")}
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

      {requestForm && (
        <RequestModal
          preset={requestForm === "general" ? undefined : ONBOARDING_REQUESTS[requestForm]}
          onClose={() => setRequestForm(null)}
          onSubmit={handleCreateRequest}
        />
      )}
    </main>
  );
}
