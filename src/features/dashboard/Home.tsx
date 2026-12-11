"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { NoticeBanner } from "@/components/ui/NoticeBanner";
import { Approvals } from "@/features/dashboard/components/Approvals";
import { Assistant } from "@/features/dashboard/components/Assistant";
import { EmployeeTracking } from "@/features/dashboard/components/EmployeeTracking";
import { Knowledge } from "@/features/dashboard/components/Knowledge";
import { LoginScreen } from "@/features/dashboard/components/LoginScreen";
import { Overview } from "@/features/dashboard/components/Overview";
import { RequestModal } from "@/features/dashboard/components/RequestModal";
import { Requests } from "@/features/dashboard/components/Requests";
import { TeamChat } from "@/features/dashboard/components/TeamChat";
import { useAssistantChat } from "@/features/dashboard/hooks/useAssistantChat";
import { useChatInbox } from "@/features/dashboard/hooks/useChatInbox";
import { useDashboardData } from "@/features/dashboard/hooks/useDashboardData";
import { Onboarding } from "@/features/onboarding/Onboarding";
import { ONBOARDING_REQUESTS, type OnboardingRequest } from "@/features/onboarding/checklist";
import { useOnboardingProgress } from "@/features/onboarding/useOnboardingProgress";
import { useAuth } from "@/hooks/use-session";
import type { RequestFilter, Section } from "@/types";

const SECTION_TO_PARAM: Record<Section, string> = {
  Overview: "overview",
  Onboarding: "onboarding",
  "AI assistant": "assistant",
  "My requests": "requests",
  Approvals: "approvals",
  "Employee tracking": "employee-tracking",
  "Notice board": "knowledge",
  Chat: "chat",
};

const PARAM_TO_SECTION: Record<string, Section> = {
  overview: "Overview",
  onboarding: "Onboarding",
  assistant: "AI assistant",
  requests: "My requests",
  approvals: "Approvals",
  "employee-tracking": "Employee tracking",
  knowledge: "Notice board",
  chat: "Chat",
};

/** Root interactive onboarding workspace component. */
export function Home() {
  const {
    user,
    authLoading,
    authBusy,
    authError,
    loginEmail,
    loginPassword,
    setUser,
    setAuthError,
    setLoginEmail,
    setLoginPassword,
    signIn,
    signUp,
    signOut,
  } = useAuth();

  const router = useRouter();
  const searchParams = useSearchParams();
  const [notice, setNotice] = useState("");
  const [requestForm, setRequestForm] = useState<"general" | OnboardingRequest | null>(null);
  const selectedRequestId = searchParams.get("request") ?? undefined;
  const [chatFollowUp, setChatFollowUp] = useState<{ username: string; draft: string }>();
  const progress = useOnboardingProgress(user?.role === "user" ? user.username : undefined);

  const sectionParam = searchParams.get("section") ?? "overview";
  const rawSection = PARAM_TO_SECTION[sectionParam] ?? "Overview";
  const managerOnboarding = rawSection === "Onboarding" && user?.role === "manager";
  const employeeTracking = rawSection === "Employee tracking" && user?.role === "user";
  const section: Section = managerOnboarding || employeeTracking || (rawSection === "Approvals" && user?.role !== "manager")
    ? "Overview"
    : rawSection;
  useEffect(() => {
    if (managerOnboarding || employeeTracking) router.replace("/");
  }, [managerOnboarding, employeeTracking, router]);
  const chat = useChatInbox(user?.username, Boolean(user));
  const isAssistant = section === "AI assistant";
  const requestFilter: RequestFilter =
    searchParams.get("filter") === "pending" ? "pending" : "all";

  const requestPageUrl = section === "My requests" || section === "Approvals"
    ? `/api/tasks?${new URLSearchParams({
        page: searchParams.get("page") ?? "1",
        filter: section === "Approvals" ? "pending" : requestFilter,
        ...(selectedRequestId ? { requestId: selectedRequestId } : {}),
      })}`
    : undefined;

  const navigate = useCallback(
    (nextSection: Section, nextFilter?: RequestFilter, requestId?: string, page?: number) => {
      setChatFollowUp(undefined);
      const params = new URLSearchParams();
      if (nextSection !== "Overview") {
        params.set("section", SECTION_TO_PARAM[nextSection]);
      }
      if (nextSection === "My requests") {
        params.set("filter", nextFilter ?? "all");
      }
      if (requestId) params.set("request", requestId);
      if (page && page > 1) params.set("page", String(page));
      const queryString = params.toString();
      router.push(queryString ? `/?${queryString}` : "/");
    },
    [router],
  );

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
    pendingCount,
    requestPage,
    openTasks,
    refresh,
    createRequest,
    updateTask,
  } = useDashboardData({
    user,
    requestPageUrl,
    onUnauthorized: handleUnauthorized,
    onNotice: setNotice,
  });

  const { messages, query, sending, awaitingDescription, progress: workflowProgress, loadingInitial, loadingOlder, hasMore, loadOlderMessages, setQuery, sendMessage } = useAssistantChat({
    username: user?.username,
    onTaskCreated: refresh,
  });

  async function handleSignIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await signIn();
    if (ok) {
      navigate("Overview");
    }
  }

  async function handleSignUp(event: React.FormEvent<HTMLFormElement>, name: string, email: string, password: string) {
    event.preventDefault();
    const ok = await signUp(name, email, password);
    if (ok) navigate("Overview");
  }

  async function handleSignOut() {
    try {
      await signOut();
      router.replace("/");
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
      <main className="flex min-h-screen items-center justify-center bg-background px-4 text-sm text-muted-foreground">
        <p>Checking your sign-in…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        email={loginEmail}
        password={loginPassword}
        error={authError}
        busy={authBusy}
        onEmailChange={setLoginEmail}
        onPasswordChange={setLoginPassword}
        onSignIn={(event) => void handleSignIn(event)}
        onSignUp={(event, name, email, password) => void handleSignUp(event, name, email, password)}
      />
    );
  }

  return (
    <main className="flex min-h-screen bg-background">
      <Sidebar
        user={user}
        section={section}
        pendingCount={pendingCount}
        onSelectSection={(nextSection) => navigate(nextSection)}
        onLocationNotice={() =>
          setNotice("The workspace is set to the Kodathi office in Bengaluru.")
        }
      />

      <section className={`workspace-canvas ml-64 flex min-w-0 flex-1 flex-col max-[1000px]:ml-[215px] max-[720px]:ml-[58px] ${isAssistant ? "h-dvh overflow-hidden" : ""}`}>
        <Topbar
          key={user.username}
          user={user}
          section={section}
          notifications={chat.inbox?.notifications ?? []}
          onNotificationsRead={chat.reload}
          onOpenNotification={(message) => {
            const requestId = message.decisionRequestId ?? message.requestId ?? undefined;
            if (user.role === "manager" && message.requestId) {
              navigate("Approvals", undefined, requestId);
            } else {
              navigate(requestId ? "My requests" : "Chat", undefined, requestId);
            }
          }}
          onSignOut={() => void handleSignOut()}
        />

        <div className={`mx-auto w-full max-w-[1440px] ${isAssistant ? "flex min-h-0 flex-1 flex-col px-2 py-2 sm:px-5 sm:py-4 xl:px-8" : "px-[clamp(22px,4vw,57px)] py-5 max-[720px]:px-3 sm:py-8"}`}>
          <NoticeBanner message={notice} onDismiss={() => setNotice("")} />

          {section === "Overview" && (
            <Overview
              tasks={tasks}
              openTasks={openTasks}
              activity={activity}
              loading={loading}
              displayName={user.name}
              knowledgeCount={knowledge.length}
              canCreateRequest={user.role === "user"}
              onChat={() => navigate("AI assistant")}
              onRequest={() => setRequestForm("general")}
              onViewTasks={() => navigate("My requests")}
              progress={progress}
              onViewOnboarding={user.role === "user" ? () => navigate("Onboarding") : undefined}
              onViewApprovals={() =>
                user.role === "manager"
                  ? navigate("Approvals")
                  : navigate("My requests", "pending")
              }
              onViewKnowledge={() => navigate("Notice board")}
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
                navigate("My requests", "all", id);
              }}
            />
          )}

          {section === "AI assistant" && (
            <Assistant
              messages={messages}
              awaitingDescription={awaitingDescription}
              query={query}
              sending={sending}
              progress={workflowProgress}
              loadingInitial={loadingInitial}
              loadingOlder={loadingOlder}
              hasMore={hasMore}
              onLoadOlder={() => void loadOlderMessages()}
              onQueryChange={setQuery}
              onSend={(text) => void sendMessage(text)}
              onRequest={() => setRequestForm("general")}
            />
          )}

          {section === "My requests" && (
            <Requests
              page={requestPage}
              onPageChange={(page) => navigate("My requests", requestFilter, undefined, page)}
              filter={requestFilter}
              loading={loading}
              canCreateRequest={user.role === "user"}
              canCompleteRequests={user.role === "user"}
              canDecideRequests={user.role === "manager"}
              onFilterChange={(nextFilter) => navigate("My requests", nextFilter)}
              selectedRequestId={selectedRequestId}
              onCreate={() => setRequestForm("general")}
              onUpdate={updateTask}
            />
          )}

          {section === "Approvals" && user.role === "manager" && (
            <Approvals
              page={requestPage}
              onPageChange={(page) => navigate("Approvals", undefined, undefined, page)}
              loading={loading}
              selectedRequestId={selectedRequestId}
              onUpdate={updateTask}
              onRequests={() => navigate("My requests", "all")}
            />
          )}

          {section === "Employee tracking" && user.role === "manager" && (
            <EmployeeTracking
              onMessage={(employee, draft) => {
                setChatFollowUp({ username: employee.username, draft });
                router.push("/?section=chat");
              }}
              onDecision={() => { void refresh(); }}
            />
          )}

          {section === "Notice board" && (
            <Knowledge key={user.username} canManage={user.role === "manager"} />
          )}

          {section === "Chat" && (
            <TeamChat
              key={`${user.username}:${chatFollowUp?.username ?? ""}`}
              currentUser={user}
              initialRecipient={chatFollowUp?.username}
              initialDraft={chatFollowUp?.draft}
              peers={chat.inbox?.peers ?? []}
              messages={chat.inbox?.messages ?? []}
              error={chat.error}
              loading={!chat.inbox && !chat.error}
              onSent={chat.reload}
              onOpenRequest={(requestId) => {
                if (user.role === "manager") {
                  navigate("Approvals", undefined, requestId);
                } else {
                  navigate("My requests", "all", requestId);
                }
              }}
            />
          )}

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
