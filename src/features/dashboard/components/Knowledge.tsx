"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Bell, ChevronDown, Megaphone, Pencil, Plus } from "lucide-react";
import {
  NOTICE_DESCRIPTION_LIMIT,
  NOTICE_PRIORITIES,
  NOTICE_TITLE_LIMIT,
  type Notice,
  type NoticeDraft,
  type NoticePriority,
} from "@/features/dashboard/notices";
import styles from "./Knowledge.module.css";

const PRIORITY_LABELS: Record<NoticePriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

const SECTIONS = [
  { id: "manager", title: "Manager notices", Icon: Megaphone },
  { id: "general", title: "General notices", Icon: Bell },
] as const;

function NoticeEditor({ notice, onSaved, onCancel }: {
  notice: Notice | null;
  onSaved: (notice: Notice) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<NoticeDraft>(notice ?? { title: "", description: "", priority: "medium" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/notices", {
        method: notice ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...draft, id: notice?.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save the notice.");
      onSaved(result);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save the notice.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={styles.editor} onSubmit={save}>
      <h3>{notice ? "Edit notice" : "New manager notice"}</h3>
      <label>
        Heading
        <input autoFocus required maxLength={NOTICE_TITLE_LIMIT} value={draft.title} disabled={saving}
          onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
      </label>
      <label>
        Description
        <textarea required rows={4} maxLength={NOTICE_DESCRIPTION_LIMIT} value={draft.description} disabled={saving}
          onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
      </label>
      <label className={styles.priorityField}>
        Priority
        <select value={draft.priority} disabled={saving}
          onChange={(event) => setDraft({ ...draft, priority: event.target.value as NoticePriority })}>
          {NOTICE_PRIORITIES.map((priority) => <option key={priority} value={priority}>{PRIORITY_LABELS[priority]}</option>)}
        </select>
      </label>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className="outline-button" type="button" onClick={onCancel} disabled={saving}>Cancel</button>
        <button className="primary-button" type="submit" disabled={saving || !draft.title.trim() || !draft.description.trim()}>
          {saving ? "Saving..." : notice ? "Save changes" : "Post notice"}
        </button>
      </div>
    </form>
  );
}

export function Knowledge({ canManage }: { canManage: boolean }) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [editor, setEditor] = useState<Notice | null>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/notices", { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load notices.");
        if (!controller.signal.aborted) setNotices(result);
      } catch (reason) {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : "Could not load notices.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  function handleSaved(saved: Notice) {
    setNotices((current) => editor
      ? current.map((notice) => notice.id === saved.id ? saved : notice)
      : [...current, saved]);
    setEditor(undefined);
  }

  return (
    <div className={`page-section ${styles.board}`}>
      <div className="page-heading">
        <div>
          <h1>Notice board</h1>
          <p>Team announcements, deadlines, and office events.</p>
        </div>
      </div>

      {loading && <p className={styles.state} role="status">Loading notices...</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {!loading && !error && SECTIONS.map(({ id, title, Icon }) => (
        <section key={id} className={styles.section} data-section={id} aria-labelledby={`notices-${id}`}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionIcon}><Icon size={21} aria-hidden="true" /></span>
            <h2 id={`notices-${id}`}>{title}</h2>
            {id === "manager" && canManage && (
              <button className="primary-button" type="button" disabled={editor !== undefined} onClick={() => setEditor(null)}>
                <Plus size={16} aria-hidden="true" /> Add notice
              </button>
            )}
          </div>
          {id === "manager" && canManage && editor === null && (
            <NoticeEditor notice={null} onSaved={handleSaved} onCancel={() => setEditor(undefined)} />
          )}
          <div className={styles.notices}>
            {notices.filter((notice) => notice.section === id).map((notice) => (
              <article className={styles.notice} key={notice.id}>
                <div className={styles.noticeRow}>
                  <details className={styles.details}>
                    <summary className={styles.summary}>
                      <span className={styles.title}>{notice.title}</span>
                      <span className={styles.priority} data-priority={notice.priority}>
                        {PRIORITY_LABELS[notice.priority]} priority
                      </span>
                      <ChevronDown className={styles.chevron} size={18} aria-hidden="true" />
                    </summary>
                    <div className={styles.description}>
                      {notice.description.trim().split(/\r?\n(?:[ \t]*\r?\n)+/).map((paragraph, index) => (
                        <p key={index}>{paragraph}</p>
                      ))}
                    </div>
                  </details>
                  {canManage && (
                    <button className={styles.editButton} type="button" disabled={editor !== undefined}
                      aria-label={`Edit ${notice.title}`} onClick={() => setEditor(notice)}>
                      <Pencil size={16} aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>
                {canManage && editor?.id === notice.id && (
                  <NoticeEditor notice={notice} onSaved={handleSaved} onCancel={() => setEditor(undefined)} />
                )}
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
