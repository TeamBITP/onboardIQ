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
  ["wifi", "vpn", "network", "internet", "connectivity", "connecting", "connect", "connection", "offline"],
  ["pickup", "collect", "collection", "walk", "center", "ground"],
  ["setup", "configure", "signin", "login", "first"],
  ["damaged", "broken", "lost", "stolen", "delayed", "unassigned", "missing"],
  ["cab", "transport", "transportation", "shuttle"],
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

type QueryAttribute = "fee" | "timing" | "deadline" | "location" | "eligibility";

function detectRequestedAttributes(query: string): QueryAttribute[] {
  const attrs: QueryAttribute[] = [];
  if (/\b(fee|fees|cost|costs|price|pricing|charge|charges|payment|deposit)\b/i.test(query)) {
    attrs.push("fee");
  }
  if (
    /\b(timing|timings|hours|working\s+hours|office\s+hours|schedule|schedules|shift\s+time|opening|closing)\b/i.test(
      query,
    )
  ) {
    attrs.push("timing");
  }
  if (/\b(deadline|deadlines|due\s+date|due\s+dates|last\s+date|cutoff)\b/i.test(query)) {
    attrs.push("deadline");
  }
  if (/\b(where|location|locations|floor|tower|building|address|desk|center|centre)\b/i.test(query)) {
    attrs.push("location");
  }
  if (/\b(eligible|eligibility|prerequisite|prerequisites|requirement|requirements)\b/i.test(query)) {
    attrs.push("eligibility");
  }
  return attrs;
}

function recordSupportsAttribute(record: KnowledgeRecord, attr: QueryAttribute): boolean {
  const text = `${record.title} ${record.location} ${record.body}`;
  switch (attr) {
    case "fee":
      return /(?:[$€£₹]|rs\.?|inr|usd)\s*\d+(?:[.,]\d+)?|\b\d+(?:[.,]\d+)?\s*(?:dollars|rupees|inr|usd)\b|\b(?:free\s+of\s+charge|no\s+fee|no\s+cost|no\s+charge|complimentary)\b/i.test(
        text,
      );
    case "timing":
      return /\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b|\b\d{1,2}:\d{2}\b|\b(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\s*[-–to]+\s*(?:mon|tue|wed|thu|fri|sat|sun)/i.test(
        text,
      );
    case "deadline":
      return /\b(?:\d+\s+(?:business\s+|working\s+)?(?:minutes?|hours?|days?|weeks?|months?)|within\s+\d+|by\s+\d{1,2}\b)/i.test(
        text,
      );
    case "location":
      return /\b(tower\s+[a-z0-9]+|floor|center|centre|kodathi|bengaluru|location|desk|building)\b/i.test(
        text,
      );
    case "eligibility":
      return /\b(eligible|eligibility|prerequisite|include\s+the\s+application|business\s+justification|approver|mandatory|required)\b/i.test(
        text,
      );
  }
}

function scoreAndFilterRecords(
  query: string,
  candidates: readonly KnowledgeRecord[],
  categoryFilter?: string,
): KnowledgeRecord[] {
  const requestedAttributes = detectRequestedAttributes(query);
  const towerMatch = query.match(/\btower\s+([a-z]*\d+[a-z0-9]*|[a-z])\b/i);
  const requestedTower = towerMatch ? `tower ${towerMatch[1].toLowerCase()}` : null;

  const items = candidates.filter((item) => {
    if (!requestedTower) return true;
    const haystack = `${item.title} ${item.location} ${item.body}`.toLowerCase();
    return haystack.includes(requestedTower);
  });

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
      let titleMatches = 0;
      let nonCategoryBodyMatches = 0;

      for (const term of terms) {
        if (titleTokens.has(term)) {
          score += 3;
          titleMatches += 1;
        }
        if (categoryTokens.has(term)) {
          score += 2;
        }
        if (bodyTokens.has(term)) {
          score += 1;
          if (!categoryTokens.has(term)) {
            nonCategoryBodyMatches += 1;
          }
        }
      }

      if (
        score > 0 &&
        categoryFilter &&
        item.category.toLowerCase() === categoryFilter.toLowerCase()
      ) {
        score += 1;
      }

      return { item, score, titleMatches, nonCategoryBodyMatches };
    })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score);

  const categoriesWithTitleMatch = new Set(
    scored
      .filter(({ titleMatches }) => titleMatches > 0)
      .map(({ item }) => item.category),
  );

  const topScore = scored[0]?.score ?? 0;
  const minScore = topScore >= 3 ? Math.ceil(topScore * 0.4) : 1;

  return scored
    .filter(({ score, item, titleMatches, nonCategoryBodyMatches }) => {
      if (score < minScore) return false;
      // When a category already has a title-matched record, suppress incidental
      // matches in that category that only overlap on a single non-category body term.
      if (
        categoriesWithTitleMatch.has(item.category) &&
        titleMatches === 0 &&
        nonCategoryBodyMatches < 2
      ) {
        return false;
      }
      if (requestedAttributes.length === 0) return true;
      return requestedAttributes.every((attr) => recordSupportsAttribute(item, attr));
    })
    .map(({ item }) => item);
}

/**
 * Reuses the knowledge-base relevance and attribute checks to narrow an existing
 * set of candidate records for deterministic agent fallbacks.
 */
export function selectRelevantRecordsForQuery(
  query: string,
  records: readonly KnowledgeRecord[],
): KnowledgeRecord[] {
  const relevant = scoreAndFilterRecords(query, records);
  if (relevant.length > 0) return relevant;
  return records.length > 0 ? [records[0]] : [];
}

/**
 * Searches the onboarding KnowledgeItem table merged with code-defined demo records
 * using stopword-filtered, synonym-expanded, word-boundary weighted matching,
 * plus attribute-evidence filtering when the query asks for a specific attribute.
 */
export async function searchKnowledgeBase({
  query,
  categoryFilter,
  strictCategory,
  limit = 3,
}: KnowledgeSearchOptions): Promise<KnowledgeRecord[]> {
  const allItems = await listKnowledgeDirectory();
  const candidates = strictCategory
    ? allItems.filter((item) => item.category === strictCategory)
    : allItems;

  return scoreAndFilterRecords(query, candidates, categoryFilter).slice(0, limit);
}
