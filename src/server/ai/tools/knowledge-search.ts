import { prisma } from "@/server/db";
import type { KnowledgeRecord } from "@/server/ai/schemas/agent.schema";

export interface KnowledgeSearchOptions {
  query: string;
  categoryFilter?: string;
  strictCategory?: string;
  limit?: number;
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
 * Searches the SQLite KnowledgeItem table using stopword-filtered,
 * word-boundary weighted matching (title > category > body).
 */
export async function searchKnowledgeBase({
  query,
  categoryFilter,
  strictCategory,
  limit = 3,
}: KnowledgeSearchOptions): Promise<KnowledgeRecord[]> {
  const items = await prisma.knowledgeItem.findMany(
    strictCategory ? { where: { category: strictCategory } } : undefined,
  );

  const terms = Array.from(tokenize(query)).filter((term) => !STOPWORDS.has(term));

  if (terms.length === 0) {
    const fallback = strictCategory ? items.slice(0, limit) : [];
    return fallback.map((item) => ({
      id: item.id,
      title: item.title,
      category: item.category,
      location: item.location,
      body: item.body,
      isDemo: item.isDemo,
    }));
  }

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

  const relevant = scored
    .filter(({ score }) => score >= minScore)
    .slice(0, limit)
    .map(({ item }) => item);

  const finalItems =
    relevant.length > 0 ? relevant : strictCategory ? items.slice(0, limit) : [];

  return finalItems.map((item) => ({
    id: item.id,
    title: item.title,
    category: item.category,
    location: item.location,
    body: item.body,
    isDemo: item.isDemo,
  }));
}
