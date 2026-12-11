"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Bell, ChevronDown, Megaphone, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  NOTICE_DESCRIPTION_LIMIT,
  NOTICE_PRIORITIES,
  NOTICE_TITLE_LIMIT,
  type Notice,
  type NoticeDraft,
  type NoticePriority,
} from "@/features/dashboard/notices";
import { cn } from "@/lib/utils";

const PRIORITY_LABELS: Record<NoticePriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};
const SECTIONS = [
  { id: "manager", title: "Manager notices", Icon: Megaphone },
  { id: "general", title: "General notices", Icon: Bell },
] as const;
const priorityClasses: Record<NoticePriority, string> = {
  low: "bg-slate-100 text-slate-600",
  medium: "bg-amber-100 text-amber-800",
  high: "bg-rose-100 text-rose-800",
};

function NoticeEditor({
  notice,
  onSaved,
  onCancel,
}: {
  notice: Notice | null;
  onSaved: (notice: Notice) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<NoticeDraft>(
    notice ?? { title: "", description: "", priority: "medium" },
  );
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
      if (!response.ok)
        throw new Error(result.error ?? "Could not save the notice.");
      onSaved(result);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not save the notice.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="mx-3 mb-4 grid gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4 text-[#193653] sm:mx-5"
      onSubmit={save}
    >
      <h3 className="m-0 text-base font-bold">
        {notice ? "Edit notice" : "New manager notice"}
      </h3>
      <label className="grid gap-1.5 text-sm font-bold">
        Heading
        <Input
          autoFocus
          required
          maxLength={NOTICE_TITLE_LIMIT}
          value={draft.title}
          disabled={saving}
          onChange={(event) =>
            setDraft({ ...draft, title: event.target.value })
          }
        />
      </label>
      <label className="grid gap-1.5 text-sm font-bold">
        Description
        <textarea
          className="min-h-24 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm font-normal text-foreground shadow-sm outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50"
          required
          rows={4}
          maxLength={NOTICE_DESCRIPTION_LIMIT}
          value={draft.description}
          disabled={saving}
          onChange={(event) =>
            setDraft({ ...draft, description: event.target.value })
          }
        />
      </label>
      <label className="grid w-full max-w-[180px] gap-1.5 text-sm font-bold">
        Priority
        <select
          className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-normal text-foreground shadow-sm outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50"
          value={draft.priority}
          disabled={saving}
          onChange={(event) =>
            setDraft({
              ...draft,
              priority: event.target.value as NoticePriority,
            })
          }
        >
          {NOTICE_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {PRIORITY_LABELS[priority]}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p className="m-0 text-sm text-rose-800" role="alert">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          type="button"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={saving || !draft.title.trim() || !draft.description.trim()}
        >
          {saving ? "Saving..." : notice ? "Save changes" : "Post notice"}
        </Button>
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
        const response = await fetch("/api/notices", {
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok)
          throw new Error(result.error ?? "Could not load notices.");
        if (!controller.signal.aborted) setNotices(result);
      } catch (reason) {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error
              ? reason.message
              : "Could not load notices.",
          );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  function handleSaved(saved: Notice) {
    setNotices((current) =>
      editor
        ? current.map((notice) => (notice.id === saved.id ? saved : notice))
        : [...current, saved],
    );
    setEditor(undefined);
  }

  return (
    <div className="grid gap-5">
      <div className="workspace-heading">
        <h1 className="font-heading text-3xl font-bold tracking-tight text-[#14243D]">
          Notice board
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Team announcements, deadlines, and office events.
        </p>
      </div>
      {loading && (
        <p className="text-sm text-slate-600" role="status">
          Loading notices...
        </p>
      )}
      {error && (
        <p className="text-sm text-rose-800" role="alert">
          {error}
        </p>
      )}
      {!loading &&
        !error &&
        SECTIONS.map(({ id, title, Icon }) => (
          <Card
            className={cn(
              "min-w-0 overflow-hidden rounded-2xl border-[#d9e4ef] bg-white shadow-[0_3px_12px_#152e4b08]",
              id === "manager" && "border-t-[3px] border-t-[#268b86]",
            )}
            key={id}
          >
            <div className="flex flex-wrap items-center gap-3 px-5 py-[17px] max-[540px]:px-3">
              <span
                className={cn(
                  "grid size-[38px] shrink-0 place-items-center rounded-[10px]",
                  id === "manager"
                    ? "bg-[#e9f5f4] text-[#146e6b]"
                    : "bg-[#eef3fa] text-[#355d85]",
                )}
              >
                <Icon size={21} aria-hidden="true" />
              </span>
              <h2 className="min-w-0 flex-1 text-lg font-bold text-[#162f49]">
                {title}
              </h2>
              {id === "manager" && canManage && (
                <Button
                  type="button"
                  disabled={editor !== undefined}
                  onClick={() => setEditor(null)}
                >
                  <Plus size={16} aria-hidden="true" /> Add notice
                </Button>
              )}
            </div>
            {id === "manager" && canManage && editor === null && (
              <NoticeEditor
                notice={null}
                onSaved={handleSaved}
                onCancel={() => setEditor(undefined)}
              />
            )}
            <div>
              {notices
                .filter((notice) => notice.section === id)
                .map((notice) => (
                  <article
                    className="border-t border-slate-200"
                    key={notice.id}
                  >
                    <div className="flex items-start">
                      <details className="group min-w-0 flex-1">
                        <summary className="flex cursor-pointer list-none items-center gap-3 px-6 py-5 text-[#111827] transition hover:bg-slate-50 max-[540px]:gap-1.5 max-[540px]:px-4 max-[540px]:py-4 [&::-webkit-details-marker]:hidden">
                          <span className="min-w-0 flex-1 break-words text-[15px] font-bold text-[#111827]">
                            {notice.title}
                          </span>
                          <span
                            className={cn(
                              "shrink-0 rounded-[7px] px-2 py-1 text-[11px] font-bold",
                              priorityClasses[notice.priority],
                            )}
                          >
                            {PRIORITY_LABELS[notice.priority]} priority
                          </span>
                          <ChevronDown
                            className="shrink-0 text-[#111827] transition-transform group-open:rotate-180"
                            size={18}
                            aria-hidden="true"
                          />
                        </summary>
                        <div className="max-w-[80ch] whitespace-pre-wrap break-words mx-2 px-6 py-4 text-sm font-medium leading-[1.6] text-[#07080c] max-[540px]:px-4 max-[540px]:py-4">
                          {notice.description
                            .trim()
                            .split(/\r?\n(?:[ \t]*\r?\n)+/)
                            .map((paragraph, index) => (
                              <p
                                className={index > 0 ? "mt-2.5" : undefined}
                                key={index}
                              >
                                {paragraph}
                              </p>
                            ))}
                        </div>
                      </details>
                      {canManage && (
                        <Button
                          className="mr-3 mt-2 inline-flex h-[34px] gap-1.5 px-2 text-[13px] font-bold text-[#245c8c] hover:bg-blue-50 max-[540px]:mr-1 max-[540px]:[&>span]:hidden"
                          variant="ghost"
                          type="button"
                          disabled={editor !== undefined}
                          aria-label={`Edit ${notice.title}`}
                          onClick={() => setEditor(notice)}
                        >
                          <Pencil size={16} aria-hidden="true" />
                          <span>Edit</span>
                        </Button>
                      )}
                    </div>
                    {canManage && editor?.id === notice.id && (
                      <NoticeEditor
                        notice={notice}
                        onSaved={handleSaved}
                        onCancel={() => setEditor(undefined)}
                      />
                    )}
                  </article>
                ))}
            </div>
          </Card>
        ))}
    </div>
  );
}
