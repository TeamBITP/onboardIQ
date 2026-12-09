import { formatContactLine, getContactByKey } from "@/server/ai/contacts";
import {
  getRecordVerificationStatus,
  type KnowledgeRecord,
} from "@/server/ai/schemas/agent.schema";
import { prisma } from "@/server/db";

export interface KnowledgeSearchOptions {
  query: string;
  categoryFilter?: string;
  strictCategory?: string;
  limit?: number;
}

const IT_SERVICE_DESK_LINE = formatContactLine(getContactByKey("it")).replace(/^- /, "");

/**
 * Code-defined demo laptop records merged before strictCategory filtering and scoring
 * so shared teammate databases do not need re-seeding.
 */
const CODE_DEFINED_RECORDS: readonly KnowledgeRecord[] = [
  {
    id: "demo-laptop-pickup-setup",
    title: "Laptop pickup and first-time setup",
    category: "IT & Access",
    location: "Bengaluru · Tower S1 (demo)",
    body: `Pick up your laptop from Tower S1, ground floor, Laptop Walk-in Center. Steps: confirm laptop assignment and pickup time with the IT Service Desk (${IT_SERVICE_DESK_LINE}), collect the device, sign in, and check that it connects to the work network. (Demo placeholder)`,
    isDemo: true,
    verificationStatus: "demo",
  },
  {
    id: "demo-laptop-issues",
    title: "Laptop issues (delayed, network, damaged, or lost)",
    category: "IT & Access",
    location: "Bengaluru · Tower S1 (demo)",
    body: `For laptops that are delayed, not assigned, not connecting to the work network, damaged or lost, contact the IT Service Desk: ${IT_SERVICE_DESK_LINE}. (Demo placeholder)`,
    isDemo: true,
    verificationStatus: "demo",
  },
];

const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ["laptop", "notebook", "machine", "device", "computer"],
  ["wifi", "vpn", "network", "internet", "connectivity"],
  ["pickup", "collect", "collection", "walk", "center", "tower", "ground"],
  ["setup", "configure", "signin", "login", "first"],
  ["damaged", "broken", "lost", "stolen", "delayed", "unassigned", "missing"],
];

function expandTerms(terms: string[]): string[] {
  const expanded = new Set(terms);
  for (const term of terms) {
    for (const group of SYNONYM_GROUPS) {
      if (group.includes(term)) {
        for (const synonym of group) {
          expanded.add(synonym);
        }
      }
    }
  }
  return Array.from(expanded);
}

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "your",
  "you",
  "are",
  "can",
  "could",
  "would",
  "should",
  "please",
  "need",
  "want",
  "submit",
  "create",
  "request",
  "requests",
  "ask",
  "help",
  "info",
  "information",
  "how",
  "what",
  "where",
  "when",
  "who",
  "which",
  "why",
  "show",
  "tell",
  "explain",
  "get",
  "demo",
  "where",
  "does",
  "did",
  "raise",
  "ticket",
  "tickets",
  "open",
  "file",
  "book",
  "grant",
  "apply",
]);

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/\W+/)
      .filter((term) => term.length > 2),
  );
}

/**
 * Returns the unified onboarding knowledge directory (Prisma KnowledgeItem rows
 * excluding the outdated contacts placeholder, merged and deduplicated with
 * code-defined demo records).
 */
export async function listKnowledgeDirectory(): Promise<KnowledgeRecord[]> {
  const dbItems = await prisma.knowledgeItem.findMany({
    orderBy: [{ category: "asc" }, { title: "asc" }],
  });

  const byIdentity = new Map<string, KnowledgeRecord>();
  const seenIds = new Set<string>();

  for (const item of dbItems) {
    if (item.title === "Where to get onboarding help") continue;
    const key = `${item.category.trim().toLowerCase()}::${item.title.trim().toLowerCase()}`;
    if (byIdentity.has(key) || seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    byIdentity.set(key, {
      id: item.id,
      title: item.title,
      category: item.category,
      location: item.location,
      body: item.body,
      isDemo: item.isDemo,
      verificationStatus: getRecordVerificationStatus({ isDemo: item.isDemo }),
    });
  }

  for (const codeRecord of CODE_DEFINED_RECORDS) {
    const key = `${codeRecord.category.trim().toLowerCase()}::${codeRecord.title.trim().toLowerCase()}`;
    const existing = byIdentity.get(key);
    if (!existing) {
      if (!seenIds.has(codeRecord.id)) {
        seenIds.add(codeRecord.id);
        byIdentity.set(key, codeRecord);
      }
      continue;
    }

    // Preserve the richer record if a DB entry overlaps with a code-defined record
    if (codeRecord.body.trim().length > existing.body.trim().length) {
      byIdentity.set(key, codeRecord);
    }
  }

  return Array.from(byIdentity.values()).sort(
    (a, b) => a.category.localeCompare(b.category) || a.title.localeCompare(b.title),
  );
}

/**
 * Searches the onboarding KnowledgeItem table merged with code-defined demo records
 * using stopword-filtered, synonym-expanded, word-boundary weighted matching.
 */
export async function searchKnowledgeBase({
  query,
  categoryFilter,
  strictCategory,
  limit = 3,
}: KnowledgeSearchOptions): Promise<KnowledgeRecord[]> {
  const allItems = await listKnowledgeDirectory();

  const items = strictCategory
    ? allItems.filter((item) => item.category === strictCategory)
    : allItems;

  const baseTerms = Array.from(tokenize(query)).filter((term) => !STOPWORDS.has(term));
  if (baseTerms.length === 0) {
    return [];
  }

  const terms = expandTerms(baseTerms);

  const scored = items
    .map((item) => {
      const titleTokens = tokenize(item.title);
      const categoryTokens = tokenize(item.category);
      const bodyTokens = tokenize(`${item.location} ${item.body}`);

      let score = 0;
      for (const term of terms) {
        if (titleTokens.has(term)) score += 3;
        if (categoryTokens.has(term)) score += 2;
        if (bodyTokens.has(term)) score += 1;
      }

      if (
        score > 0 &&
        categoryFilter &&
        item.category.toLowerCase() === categoryFilter.toLowerCase()
      ) {
        score += 1;
      }

      return { item, score };
    })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score);

  const topScore = scored[0]?.score ?? 0;
  const minScore = topScore >= 3 ? Math.ceil(topScore * 0.4) : 1;

  return scored
    .filter(({ score }) => score >= minScore)
    .slice(0, limit)
    .map(({ item }) => item);
}
