export const NOTICE_PRIORITIES = ["low", "medium", "high"] as const;
export type NoticePriority = (typeof NOTICE_PRIORITIES)[number];

export type NoticeDraft = {
  title: string;
  description: string;
  priority: NoticePriority;
};

export type Notice = NoticeDraft & {
  id: number;
  section: "manager" | "general";
};

export const NOTICE_TITLE_LIMIT = 120;
export const NOTICE_DESCRIPTION_LIMIT = 4000;
