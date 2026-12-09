"use client";

import {
  ArrowDownLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  CheckCheck,
  ChevronDown,
  CircleHelp,
  ClipboardList,
  Clock3,
  Command,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageCircle,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";

type Task = {
  id: string;
  title: string;
  description: string;
  category: string;
  location: string;
  status: string;
  createdAt: string;
};

type KnowledgeItem = {
  id: string;
  title: string;
  category: string;
  location: string;
  body: string;
  isDemo: boolean;
};

type Activity = {
  id: string;
  action: string;
  details: string;
  createdAt: string;
  task: { title: string; category: string } | null;
};

type ChatMessage = {
  role: "assistant" | "user";
  text: string;
  sources?: KnowledgeItem[];
  workflow?: OrchestrationResult;
};

type TeamMessage = {
  id: string;
  senderUsername: string;
  senderName: string;
  senderRole: "user" | "manager";
  text: string;
  createdAt: string;
};

type SessionUser = {
  username: string;
  name: string;
  initials: string;
  role: "user" | "manager";
};

type AgentStep = {
  agent: string;
  purpose: string;
  dependsOn: string[];
  input: string[];
  output: string[];
};

type AgentExecution = {
  agent: string;
  status: "COMPLETED" | "WAITING_FOR_APPROVAL" | "SKIPPED";
  output: string;
  data?: Record<string, unknown>;
};

type OrchestrationResult = {
  workflowId: string;
  userMessage: string;
  intent: string;
  agents: string[];
  requiresApproval: boolean;
  summary: string;
  steps: AgentStep[];
  status: string;
  executions: AgentExecution[];
};

type Section = "Overview" | "AI assistant" | "My requests" | "Approvals" | "Knowledge base" | "Chat";

const navItems: { label: Section; icon: typeof LayoutDashboard }[] = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "AI assistant", icon: MessageCircle },
  { label: "My requests", icon: ClipboardList },
  { label: "Knowledge base", icon: BookOpen },
  { label: "Approvals", icon: FileCheck2 },
];

const examples = [
  "How do I register for cab service?",
  "What do I need for application access?",
  "What should I finish before joining my project?",
];

function statusLabel(status: string) {
  return status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function shortDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(new Date(value));
}

export default function Home() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [section, setSection] = useState<Section>("Overview");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [knowledge, setKnowledge] = useState<KnowledgeItem[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: "Hi! I can help you find onboarding guidance for the Bengaluru demo office or submit a request. I only use records in this local prototype; I won't guess when an answer isn't available.",
    },
  ]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestTitle, setRequestTitle] = useState("");
  const [requestDescription, setRequestDescription] = useState("");
  const [requestCategory, setRequestCategory] = useState("Facilities");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [taskResponse, knowledgeResponse, activityResponse] = await Promise.all([
        fetch("/api/tasks"),
        fetch("/api/knowledge"),
        fetch("/api/activity"),
      ]);
      if ([taskResponse, knowledgeResponse, activityResponse].some((response) => response.status === 401)) {
        setUser(null);
        setAuthError("Your session expired. Sign in again.");
        return;
      }
      if (!taskResponse.ok || !knowledgeResponse.ok || !activityResponse.ok) {
        throw new Error("Could not load your local onboarding data.");
      }
      const [taskData, knowledgeData, activityData] = await Promise.all([
        taskResponse.json(),
        knowledgeResponse.json(),
        activityResponse.json(),
      ]);
      setTasks(taskData);
      setKnowledge(knowledgeData);
      setActivity(activityData);
      setNotice("");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not load local onboarding data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/session")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not verify your sign-in. Reload the page to try again.");
        const data = await response.json() as { user: SessionUser | null };
        if (active) setUser(data.user);
      })
      .catch((error: unknown) => {
        if (active) setAuthError(error instanceof Error ? error.message : "Could not verify your sign-in.");
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (user) void refresh();
  }, [refresh, user]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthBusy(true);
    setAuthError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await response.json() as { user?: SessionUser; error?: string };
      if (!response.ok || !data.user) throw new Error(data.error ?? "Sign-in failed.");
      setUser(data.user);
      setLoginPassword("");
      setSection("Overview");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Sign-in failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthBusy(true);
    setAuthError("");
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: signupName, email: signupEmail, password: signupPassword }),
      });
      const data = await response.json() as { user?: SessionUser; error?: string };
      if (!response.ok || !data.user) throw new Error(data.error ?? "Sign-up failed.");
      setUser(data.user);
      setSignupPassword("");
      setSection("Overview");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Sign-up failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Could not sign out. Please try again.");
      setUser(null);
      setSection("Overview");
      setShowRequestForm(false);
      setNotice("");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not sign out.");
    }
  }

  const pendingTasks = useMemo(
    () => tasks.filter((task) => task.status === "PENDING_APPROVAL"),
    [tasks],
  );
  const openTasks = useMemo(
    () => tasks.filter((task) => !["COMPLETED", "REJECTED"].includes(task.status)),
    [tasks],
  );
  const visibleNavItems = navItems.filter(
    ({ label }) => label !== "Approvals" || user?.role === "manager",
  );

  if (authLoading) {
    return <main className="auth-shell"><p className="auth-loading">Checking your sign-in…</p></main>;
  }
  if (!user) {
    return (
      <LoginScreen
        mode={authMode}
        email={authMode === "signin" ? loginEmail : signupEmail}
        name={signupName}
        password={authMode === "signin" ? loginPassword : signupPassword}
        error={authError}
        busy={authBusy}
        onEmailChange={authMode === "signin" ? setLoginEmail : setSignupEmail}
        onNameChange={setSignupName}
        onPasswordChange={authMode === "signin" ? setLoginPassword : setSignupPassword}
        onModeChange={(mode) => { setAuthMode(mode); setAuthError(""); }}
        onSubmit={authMode === "signin" ? signIn : signUp}
      />
    );
  }

  async function sendMessage(text = query) {
    const clean = text.trim();
    if (!clean || sending) return;
    setMessages((current) => [...current, { role: "user", text: clean }]);
    setQuery("");
    setSending(true);
    try {
      const response = await fetch("/api/orchestrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: clean }),
      });
      const data = await response.json() as OrchestrationResult | { error?: string };
      if (!response.ok || !("workflowId" in data)) throw new Error("error" in data ? data.error ?? "The assistant could not start the workflow." : "The assistant could not start the workflow.");
      const waiting = data.status === "WAITING_FOR_APPROVAL" ? " Human approval is required before sensitive action can proceed." : "";
      setMessages((current) => [
        ...current,
        { role: "assistant", text: `${data.summary}${waiting}`, workflow: data },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        { role: "assistant", text: error instanceof Error ? error.message : "Search failed." },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: requestTitle,
          description: requestDescription,
          category: requestCategory,
          location: "Bengaluru · Kodathi (demo)",
        }),
      });
      const data = await response.json() as {
        error?: string;
        emailNotification?: { sent: boolean; error?: string };
      };
      if (!response.ok) throw new Error(data.error ?? "Could not submit the request.");
      setRequestTitle("");
      setRequestDescription("");
      setShowRequestForm(false);
      setSection("My requests");
      await refresh();
      setNotice(data.emailNotification?.sent
        ? "Request saved and emailed to the manager for approval."
        : data.emailNotification?.error ?? "Request saved locally, but the manager email was not sent.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not submit the request.");
    }
  }

  async function updateTask(task: Task, status: string) {
    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not update the request.");
      await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update the request.");
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={() => setSection("Overview")}>
          <span className="brand-mark"><Command size={19} strokeWidth={2.2} /></span>
          <span>onboard<span className="brand-iq">IQ</span></span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <button className="location-switcher" type="button" onClick={() => setNotice("This demo is scoped to one Bengaluru office location.")}>
          <span className="location-icon"><MapPin size={15} /></span>
          <span className="location-copy"><strong>Wipro · Bengaluru</strong><small>Kodathi office · demo</small></span>
          <ChevronDown size={15} className="muted-icon" />
        </button>
        <div className="nav-section-label">MENU</div>
        <nav className="main-nav" aria-label="Main navigation">
          {visibleNavItems.map(({ label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              onClick={() => setSection(label)}
              className={`nav-item ${section === label ? "active" : ""}`}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {label === "Approvals" && pendingTasks.length > 0 && (
                <span className="nav-count">{pendingTasks.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-card">
            <ShieldCheck size={17} />
            <div><strong>Private by design</strong><span>Demo data · local database</span></div>
          </div>
          <div className="profile">
            <div className="avatar">{user.initials}</div>
            <div className="profile-copy">
              <strong>{user.name}</strong>
              <span>{user.role === "manager" ? "Manager · Bengaluru" : "New joiner · Bengaluru"}</span>
            </div>
          </div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> <strong>{section}</strong></div>
          <div className="topbar-actions">
            <span className="demo-pill"><span /> Prototype mode</span>
            {user.role === "manager" && (
              <button className="icon-button" aria-label="Approvals" onClick={() => setSection("Approvals")}><Bell size={18} /></button>
            )}
            <button className="sign-out-button" type="button" onClick={() => void signOut()}>
              <LogOut size={15} /> <span>Sign out</span>
            </button>
            <div className="top-avatar">{user.initials}</div>
          </div>
        </header>

        <div className="content">
          {notice && <div className="notice" role="status"><CircleHelp size={17} />{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={15} /></button></div>}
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
              onViewApprovals={() => setSection("Approvals")}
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
              onSend={sendMessage}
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
              onUpdate={updateTask}
            />
          )}
          {section === "Approvals" && user.role === "manager" && (
            <Approvals tasks={pendingTasks} loading={loading} onUpdate={updateTask} onRequests={() => setSection("My requests")} />
          )}
          {section === "Knowledge base" && <Knowledge items={knowledge} loading={loading} />}
          <footer className="footer-note"><ShieldCheck size={14} /> Prototype only. Demo content is not verified Wipro policy or an official service.</footer>
        </div>
      </section>

      {showRequestForm && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setShowRequestForm(false);
        }}>
          <form className="request-modal" onSubmit={submitRequest}>
            <div className="modal-heading">
              <div><span className="eyebrow">LOCAL WORKFLOW</span><h2>Submit a request</h2></div>
              <button type="button" className="icon-button" onClick={() => setShowRequestForm(false)} aria-label="Close"><X size={18} /></button>
            </div>
            <p className="modal-intro">Your request is saved locally. The app attempts to email the configured manager Gmail; delivery issues won’t block the request. No Wipro systems are contacted.</p>
            <label>Request title<input required maxLength={120} value={requestTitle} onChange={(event) => setRequestTitle(event.target.value)} placeholder="e.g. Register for cab service" /></label>
            <label>Category<select value={requestCategory} onChange={(event) => setRequestCategory(event.target.value)}><option>Facilities</option><option>IT &amp; Access</option><option>Learning</option><option>Other</option></select></label>
            <label>What do you need?<textarea required maxLength={1000} rows={4} value={requestDescription} onChange={(event) => setRequestDescription(event.target.value)} placeholder="Add the details the support team needs..." /></label>
            <div className="modal-location"><MapPin size={15} /> Wipro · Bengaluru / Kodathi (demo)</div>
            <button className="primary-button full-button" type="submit">Submit for review <ArrowRight size={16} /></button>
          </form>
        </div>
      )}
    </main>
  );
}

function LoginScreen({
  mode,
  email,
  name,
  password,
  error,
  busy,
  onEmailChange,
  onNameChange,
  onPasswordChange,
  onModeChange,
  onSubmit,
}: {
  mode: "signin" | "signup";
  email: string;
  name: string;
  password: string;
  error: string;
  busy: boolean;
  onEmailChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onModeChange: (mode: "signin" | "signup") => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <main className="auth-shell">
      <a className="brand auth-brand" href="#">
        <span className="brand-mark"><Command size={19} strokeWidth={2.2} /></span>
        <span>onboard<span className="brand-iq">IQ</span></span>
      </a>
      <form className="auth-card" onSubmit={onSubmit}>
        <span className="eyebrow">SECURE WORKSPACE</span>
        <h1>{mode === "signin" ? "Sign in to OnboardIQ" : "Create your account"}</h1>
        <p>{mode === "signin" ? "Use your email and password to continue." : "Create an employee account to start your onboarding journey."}</p>
        {error && <div className="auth-error" role="alert">{error}</div>}
        {mode === "signup" && <label>
          Full name
          <input name="name" autoComplete="name" required value={name} onChange={(event) => onNameChange(event.target.value)} />
        </label>}
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            required
            value={email}
            onChange={(event) => onEmailChange(event.target.value)}
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => onPasswordChange(event.target.value)}
          />
        </label>
        <button className="primary-button full-button" type="submit" disabled={busy}>
          {busy ? (mode === "signin" ? "Signing in…" : "Creating account…") : (mode === "signin" ? "Sign in" : "Create account")}
        </button>
        <p className="auth-help">{mode === "signin" ? <>New here? <button type="button" className="text-button" onClick={() => onModeChange("signup")}>Create an account</button></> : <>Already registered? <button type="button" className="text-button" onClick={() => onModeChange("signin")}>Sign in</button></>}</p>
      </form>
    </main>
  );
}

function Overview({
  tasks, openTasks, activity, loading, displayName, canCreateRequest, onChat, onRequest, onViewTasks, onViewApprovals, onViewKnowledge,
}: {
  tasks: Task[];
  openTasks: Task[];
  activity: Activity[];
  loading: boolean;
  displayName: string;
  canCreateRequest: boolean;
  onChat: () => void;
  onRequest: () => void;
  onViewTasks: () => void;
  onViewApprovals: () => void;
  onViewKnowledge: () => void;
}) {
  return (
    <>
      <div className="welcome-row">
        <div><div className="eyebrow">THURSDAY, 4 DECEMBER</div><h1>Good morning, {displayName} <span className="wave">✦</span></h1><p>Your first steps, all in one place.</p></div>
        {canCreateRequest && <button className="outline-button" type="button" onClick={onRequest}><span>+</span> New request</button>}
      </div>
      <div className="location-banner">
        <div className="banner-icon"><MapPin size={18} /></div>
        <div><strong>Wipro · Bengaluru</strong><span>Kodathi office · single-location prototype</span></div>
        <span className="demo-label">DEMO LOCATION</span>
      </div>

      <div className="section-title-row"><div><h2>Your onboarding</h2><p>A quick view of your progress and next steps.</p></div><button className="text-button" onClick={onViewTasks}>View requests <ArrowRight size={15} /></button></div>
      <div className="stats-grid">
        <StatCard label="Open requests" value={loading ? "—" : String(openTasks.length).padStart(2, "0")} icon={ClipboardList} tone="lavender" meta="Requests in progress" onClick={onViewTasks} />
        <StatCard label="Awaiting review" value={loading ? "—" : String(tasks.filter((task) => task.status === "PENDING_APPROVAL").length).padStart(2, "0")} icon={Clock3} tone="peach" meta="Human approval required" onClick={onViewApprovals} />
        <StatCard label="Knowledge guides" value="05" icon={BookOpen} tone="mint" meta="Local demo records" onClick={onViewKnowledge} />
        <StatCard label="Ready to explore" value="07" icon={Sparkles} tone="blue" meta="Onboarding agents" onClick={onChat} />
      </div>

      <div className="dashboard-grid">
        <section className="panel assistant-card">
          <div className="panel-heading"><div className="agent-icon"><Sparkles size={18} /></div><div><h3>Your onboarding assistant</h3><span>Search approved demo guidance</span></div><span className="online-tag"><span /> READY</span></div>
          <p className="assistant-prompt">Need a hand getting started? Ask about facilities, access, learning or your next steps.</p>
          <button className="assistant-cta" onClick={onChat}>Ask the assistant <ArrowRight size={16} /></button>
          <div className="suggestion-row"><button onClick={onChat}>Cab registration</button><button onClick={onChat}>IT access</button><button onClick={onChat}>Learning checklist</button></div>
        </section>

        <section className="panel progress-card">
          <div className="panel-heading"><div className="panel-icon lavender"><CheckCheck size={18} /></div><div><h3>Getting started</h3><span>Your onboarding checklist</span></div></div>
          <div className="progress-summary"><strong>1 <span>/ 4 steps</span></strong><span>25%</span></div>
          <div className="progress-track"><span /></div>
          <div className="checklist">
            <div className="checklist-item completed"><span className="check-circle"><Check size={12} /></span><span>Explore your workspace</span><small>DONE</small></div>
            <div className="checklist-item"><span className="empty-circle" /><span>Confirm your office details</span><small>UP NEXT</small></div>
            <div className="checklist-item subdued"><span className="empty-circle" /><span>Check your access needs</span></div>
            <div className="checklist-item subdued"><span className="empty-circle" /><span>Review learning checklist</span></div>
          </div>
        </section>

        <section className="panel tasks-card">
          <div className="panel-heading"><div className="panel-icon peach"><ClipboardList size={18} /></div><div><h3>Recent requests</h3><span>Your support requests</span></div><button className="small-link" onClick={onViewTasks}>See all <ArrowRight size={14} /></button></div>
          {loading ? <div className="empty-state compact">Loading local requests…</div> : tasks.length === 0 ? <div className="empty-state compact"><div className="empty-icon"><ClipboardList size={19} /></div><strong>No requests just yet</strong><span>When you need help, create a request and track it here.</span></div> : (
            <div className="mini-task-list">{tasks.slice(0, 3).map((task) => <div className="mini-task" key={task.id}><div className="task-dot" /><div className="mini-task-copy"><strong>{task.title}</strong><span>{task.category} · {shortDate(task.createdAt)}</span></div><StatusBadge status={task.status} /></div>)}</div>
          )}
        </section>

        <section className="panel activity-card">
          <div className="panel-heading"><div className="panel-icon blue"><Clock3 size={18} /></div><div><h3>Recent activity</h3><span>A transparent record of actions</span></div></div>
          {activity.length === 0 ? <div className="empty-state compact activity-empty">Your request and approval history will show here.</div> : <div className="activity-list">{activity.slice(0, 3).map((item) => <div className="activity-item" key={item.id}><span className="activity-marker"><ArrowDownLeft size={13} /></span><div><strong>{item.action}</strong><span>{item.task?.title ?? item.details}</span></div><time>{shortDate(item.createdAt)}</time></div>)}</div>}
          <button className="knowledge-shortcut" onClick={onViewKnowledge}><BookOpen size={15} /> Browse the knowledge base <ArrowRight size={14} /></button>
        </section>
      </div>
    </>
  );
}

function Orchestrator({
  prompt, plan, loading, error, onPromptChange, onSubmit,
}: {
  prompt: string;
  plan: OrchestrationResult | null;
  loading: boolean;
  error: string;
  onPromptChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="page-section orchestrator-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">MULTI-AGENT WORKFLOW</div>
          <h1>Ask the onboarding team</h1>
          <p>The Orchestrator identifies intent, routes specialized agents, and pauses sensitive work for approval.</p>
        </div>
      </div>
      <form className="orchestrator-form panel" onSubmit={onSubmit}>
        <label htmlFor="orchestrator-prompt">What do you need help with?</label>
        <textarea
          id="orchestrator-prompt"
          value={prompt}
          onChange={(event) => onPromptChange(event.target.value)}
          maxLength={4000}
          rows={5}
          placeholder="Example: I need Udemy access. Can you check the requirements and start the request?"
        />
        <div className="orchestrator-form-footer">
          <span>{prompt.length}/4000 · Sensitive actions require human approval.</span>
          <button className="primary-button" type="submit" disabled={!prompt.trim() || loading}>
            {loading ? "Routing…" : "Start workflow"} <ArrowRight size={16} />
          </button>
        </div>
      </form>
      {error && <div className="notice" role="alert"><CircleHelp size={17} />{error}</div>}
      {plan && (
        <section className="orchestrator-plan">
          <div className="panel orchestrator-summary">
            <div className="eyebrow">WORKFLOW {plan.workflowId}</div>
            <h2>{plan.intent.replaceAll("_", " ")}</h2>
            <p>{plan.summary}</p>
            <div className="orchestrator-badges"><span>STATUS: {plan.status.replaceAll("_", " ")}</span><span>AGENTS: {plan.agents.join(" → ")}</span>{plan.requiresApproval && <span className="orchestrator-approval">HUMAN APPROVAL REQUIRED</span>}</div>
          </div>
          <div className="orchestrator-tasks">
            {plan.steps.map((step, index) => (
              <article className="panel orchestrator-task" key={step.agent}>
                <div className="orchestrator-task-header">
                  <span className="orchestrator-task-number">{index + 1}</span>
                  <div><div className="eyebrow">AGENT {step.agent}</div><h3>{step.purpose}</h3></div>
                </div>
                {step.dependsOn.length > 0 && <p className="orchestrator-dependencies">Depends on: {step.dependsOn.join(", ")}</p>}
                <div className="orchestrator-task-columns">
                  <div><strong>Input</strong><ul>{step.input.map((item) => <li key={item}>{item}</li>)}</ul></div>
                  <div><strong>Output</strong><ul>{step.output.map((item) => <li key={item}>{item}</li>)}</ul></div>
                </div>
                {plan.executions.filter((execution) => execution.agent === step.agent).map((execution) => (
                  <div className="orchestrator-execution" key={`${execution.agent}-${execution.status}`}><strong>{execution.status.replaceAll("_", " ")}</strong><span>{execution.output}</span></div>
                ))}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function TeamChat({
  messages, currentUser, draft, loading, sending, error, onDraftChange, onSend,
}: {
  messages: TeamMessage[];
  currentUser: SessionUser;
  draft: string;
  loading: boolean;
  sending: boolean;
  error: string;
  onDraftChange: (value: string) => void;
  onSend: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const composerRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "user" | "manager">("all");
  const filteredMessages = useMemo(() => {
    const term = search.trim().toLowerCase();
    return messages.filter((message) => {
      const matchesRole = roleFilter === "all" || message.senderRole === roleFilter;
      const matchesSearch = !term || `${message.senderName} ${message.text}`.toLowerCase().includes(term);
      return matchesRole && matchesSearch;
    });
  }, [messages, roleFilter, search]);

  return (
    <section className="team-chat panel" aria-label="Employee and manager group chat">
      <aside className="team-chat-sidebar">
        <button className="team-new-message" type="button" onClick={() => composerRef.current?.focus()}>
          <MessageCircle size={16} /> New message
        </button>
        <div className="team-chat-sidebar-section">
          <span>SHORTCUTS</span>
          <button type="button" className="team-chat-sidebar-link active"><LayoutDashboard size={15} /> Home</button>
        </div>
        <div className="team-chat-sidebar-section">
          <span>SPACES</span>
          <button type="button" className="team-chat-sidebar-link selected"><span className="team-chat-hash">#</span> Onboarding team</button>
        </div>
        <div className="team-chat-sidebar-section">
          <span>PEOPLE</span>
          <button type="button" className={`team-chat-person ${roleFilter === "user" ? "selected" : ""}`} onClick={() => setRoleFilter(roleFilter === "user" ? "all" : "user")}>
            <span className="team-person-avatar employee">U</span><span><strong>Utkarsh</strong><small>Employee</small></span>
          </button>
          <button type="button" className={`team-chat-person ${roleFilter === "manager" ? "selected" : ""}`} onClick={() => setRoleFilter(roleFilter === "manager" ? "all" : "manager")}>
            <span className="team-person-avatar manager">M</span><span><strong>Manager</strong><small>Manager</small></span>
          </button>
        </div>
      </aside>
      <div className="team-chat-main">
        <header className="team-chat-main-header">
          <div className="team-chat-title"><h2><span className="team-chat-hash">#</span> Onboarding team</h2><p>Shared conversation · Saved in the local database</p></div>
          <label className="team-chat-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search messages" aria-label="Search chat messages" /></label>
        </header>
        <div className="team-chat-tabs" role="group" aria-label="Filter messages">
          {(["all", "user", "manager"] as const).map((filter) => (
            <button type="button" className={roleFilter === filter ? "active" : ""} key={filter} onClick={() => setRoleFilter(filter)}>
              {filter === "all" ? "All" : filter === "user" ? "Employee" : "Manager"}
            </button>
          ))}
          <span>{filteredMessages.length} {filteredMessages.length === 1 ? "message" : "messages"}</span>
        </div>
        <div className="team-chat-feed" aria-live="polite">
          {loading ? <p className="team-chat-placeholder">Loading team messages…</p> : filteredMessages.length === 0 ? (
            <p className="team-chat-placeholder">{messages.length === 0 ? "No messages yet. Start the conversation with the other account." : "No messages match this filter."}</p>
          ) : filteredMessages.map((message) => (
            <article className="team-message" key={message.id}>
              <span className={`team-message-avatar ${message.senderRole}`}>{message.senderName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span>
              <div className="team-message-body">
                <div className="team-message-meta">
                  <strong>{message.senderName}{message.senderUsername === currentUser.username ? " · You" : ""}</strong>
                  <span>{message.senderRole === "manager" ? "Manager" : "Employee"} · {new Date(message.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</span>
                </div>
                <p>{message.text}</p>
              </div>
            </article>
          ))}
        </div>
        {error && <p className="team-chat-error" role="alert">{error}</p>}
        <form className="team-chat-compose" onSubmit={onSend}>
          <input
            ref={composerRef}
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
            maxLength={2000}
            placeholder={`Message #onboarding-team as ${currentUser.role === "manager" ? "Manager" : "Employee"}…`}
            aria-label="Message the employee and manager group"
          />
          <button type="submit" disabled={!draft.trim() || sending} aria-label="Send group message">
            <Send size={16} /> {sending ? "Sending…" : "Send"}
          </button>
        </form>
      </div>
    </section>
  );
}

function StatCard({ label, value, icon: Icon, tone, meta, onClick }: { label: string; value: string; icon: typeof LayoutDashboard; tone: string; meta: string; onClick: () => void }) {
  return <button type="button" className="stat-card" onClick={onClick}><div className={`stat-icon ${tone}`}><Icon size={18} /></div><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-meta">{meta}</span></button>;
}

function Assistant({ messages, query, sending, canCreateRequest, onQueryChange, onSend, onRequest }: { messages: ChatMessage[]; query: string; sending: boolean; canCreateRequest: boolean; onQueryChange: (value: string) => void; onSend: (text?: string) => void; onRequest: () => void }) {
  return <div className="assistant-page">
    <div className="page-heading"><div><div className="eyebrow">ONBOARDING SUPPORT</div><h1>AI assistant</h1><p>Answers based on local, structured onboarding records.</p></div><span className="online-tag page-ready"><span /> ONLINE</span></div>
    <div className="chat-panel">
      <div className="chat-top"><div className="agent-icon"><Sparkles size={18} /></div><div><strong>OnboardIQ assistant</strong><span>Local search · Bengaluru demo</span></div><span className="chat-safe"><ShieldCheck size={14} /> Verified sources only</span></div>
      <div className="messages">
        {messages.map((message, index) => <div className={`message-row ${message.role}`} key={`${message.role}-${index}`}>
          {message.role === "assistant" && <div className="message-avatar"><Sparkles size={14} /></div>}
          <div className="message-content"><div className="message-bubble">{message.text}</div>{message.sources && message.sources.length > 0 && <div className="source-list">{message.sources.map((source) => <div className="source-card" key={source.id}><div><strong>{source.title}</strong><span>{source.category} · {source.location}</span></div>{source.isDemo && <span className="source-demo">DEMO DATA</span>}<p>{source.body}</p></div>)}</div>}</div>
        </div>)}
        {sending && <div className="typing-indicator"><span /><span /><span /> Searching the local directory…</div>}
      </div>
      {messages.length < 2 && <div className="example-prompts"><span>TRY ASKING</span>{examples.map((example) => <button key={example} onClick={() => onSend(example)}>{example}<ArrowRight size={13} /></button>)}</div>}
      <form className="chat-input-row" onSubmit={(event) => { event.preventDefault(); onSend(); }}><input value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Ask a question about your onboarding…" aria-label="Ask the assistant" /><button className="send-button" type="submit" disabled={!query.trim() || sending} aria-label="Send"><Send size={17} /></button></form>
      <div className="chat-disclaimer">Demo content may be incomplete. For authoritative information, contact your Wipro onboarding representative.</div>
    </div>
    {canCreateRequest && <button className="inline-request" onClick={onRequest}><CircleHelp size={16} /> Need someone to take action? <strong>Create a request</strong><ArrowRight size={15} /></button>}
  </div>;
}

function Requests({ tasks, loading, canCreateRequest, canCompleteRequests, onCreate, onUpdate }: { tasks: Task[]; loading: boolean; canCreateRequest: boolean; canCompleteRequests: boolean; onCreate: () => void; onUpdate: (task: Task, status: string) => void }) {
  return <div className="page-section">
    <div className="page-heading"><div><div className="eyebrow">LOCAL REQUEST TRACKER</div><h1>My requests</h1><p>Track onboarding support requests from submission to completion.</p></div>{canCreateRequest && <button className="primary-button" onClick={onCreate}>New request <ArrowRight size={16} /></button>}</div>
    <div className="filter-row"><span className="filter-active">All requests <small>{tasks.length}</small></span><span>Pending review <small>{tasks.filter((task) => task.status === "PENDING_APPROVAL").length}</small></span></div>
    <div className="request-list panel">
      {loading ? <div className="empty-state">Loading local requests…</div> : tasks.length === 0 ? <div className="empty-state"><div className="empty-icon"><ClipboardList size={21} /></div><strong>No requests yet</strong><span>Submit a request when you need support during onboarding.</span>{canCreateRequest && <button className="outline-button" onClick={onCreate}>Create your first request</button>}</div> : tasks.map((task) => <article className="request-row" key={task.id}><div className="request-icon"><ClipboardList size={18} /></div><div className="request-info"><div className="request-title-row"><h3>{task.title}</h3><StatusBadge status={task.status} /></div><p>{task.description}</p><div className="request-meta"><span>{task.category}</span><span>·</span><span>{task.location}</span><span>·</span><span>Submitted {shortDate(task.createdAt)}</span></div></div>{canCompleteRequests && task.status === "APPROVED" && <button className="small-action" onClick={() => onUpdate(task, "COMPLETED")}>Mark complete <Check size={14} /></button>}</article>)}
    </div>
  </div>;
}

function Approvals({ tasks, loading, onUpdate, onRequests }: { tasks: Task[]; loading: boolean; onUpdate: (task: Task, status: string) => void; onRequests: () => void }) {
  return <div className="page-section">
    <div className="page-heading"><div><div className="eyebrow">HUMAN-IN-THE-LOOP</div><h1>Approval queue</h1><p>Sensitive actions wait for a human decision. Nothing is approved automatically.</p></div><div className="approval-total">{tasks.length}<span> awaiting review</span></div></div>
    <div className="approval-notice"><ShieldCheck size={17} /><span><strong>Demo approvals only.</strong> Decisions update the local database and do not contact Wipro systems or grant access.</span></div>
    <div className="request-list panel">
      {loading ? <div className="empty-state">Loading approvals…</div> : tasks.length === 0 ? <div className="empty-state"><div className="empty-icon"><CheckCheck size={21} /></div><strong>All caught up</strong><span>There are no requests waiting for approval.</span><button className="text-button" onClick={onRequests}>View all requests <ArrowRight size={15} /></button></div> : tasks.map((task) => <article className="request-row approval-row" key={task.id}><div className="request-icon peach"><FileCheck2 size={18} /></div><div className="request-info"><div className="request-title-row"><h3>{task.title}</h3><StatusBadge status={task.status} /></div><p>{task.description}</p><div className="request-meta"><span>{task.category}</span><span>·</span><span>{task.location}</span><span>·</span><span>Submitted {shortDate(task.createdAt)}</span></div></div><div className="approval-actions"><button className="reject-button" onClick={() => onUpdate(task, "REJECTED")}>Decline</button><button className="approve-button" onClick={() => onUpdate(task, "APPROVED")}><Check size={14} /> Approve</button></div></article>)}
    </div>
  </div>;
}

function Knowledge({ items, loading }: { items: KnowledgeItem[]; loading: boolean }) {
  return <div className="page-section">
    <div className="page-heading"><div><div className="eyebrow">STRUCTURED LOCAL RECORDS</div><h1>Knowledge base</h1><p>Searchable onboarding guides scoped to one Bengaluru office.</p></div><span className="demo-pill"><span /> {items.length} demo records</span></div>
    <div className="knowledge-warning"><CircleHelp size={17} /><span><strong>Not official Wipro guidance.</strong> These synthetic records illustrate the workflow. Replace them with verified, approved office information before use.</span></div>
    <div className="knowledge-grid">{loading ? <div className="empty-state">Loading local records…</div> : items.map((item) => <article className="knowledge-card panel" key={item.id}><div className="knowledge-card-top"><span className="category-chip">{item.category}</span><span className="source-demo">DEMO</span></div><h3>{item.title}</h3><div className="knowledge-location"><MapPin size={13} />{item.location}</div><p>{item.body}</p><div className="knowledge-card-footer"><ShieldCheck size={14} /> Local demo record</div></article>)}</div>
  </div>;
}

function StatusBadge({ status }: { status: string }) {
  const tone = status === "APPROVED" ? "approved" : status === "COMPLETED" ? "completed" : status === "REJECTED" ? "rejected" : "pending";
  return <span className={`status-badge ${tone}`}><span />{statusLabel(status)}</span>;
}
