"use client";

import { CircleHelp, MapPin, ShieldCheck } from "lucide-react";
import { KnowledgeItem } from "@/types/index";

export function Knowledge({ items, loading }: { items: KnowledgeItem[]; loading: boolean }) {
  const demoCount = items.filter((item) => item.isDemo === true).length;
  const countLabel =
    demoCount === items.length
      ? `${items.length} demo records`
      : `${items.length} local records`;

  return (
    <div className="page-section">
      <div className="page-heading">
        <div><div className="eyebrow">STRUCTURED LOCAL RECORDS</div><h1>Knowledge base</h1><p>Searchable onboarding guides scoped to one Bengaluru office.</p></div>
        <span className="demo-pill"><span /> {countLabel}</span>
      </div>
      <div className="knowledge-warning"><CircleHelp size={17} /><span><strong>Not official Wipro guidance.</strong> These synthetic records illustrate the workflow. Replace them with verified, approved office information before use.</span></div>
      <div className="knowledge-grid">
        {loading ? <div className="empty-state">Loading local records…</div> : items.map((item) => {
          const isDemo = item.isDemo === true;
          const isUnverified = item.isDemo === false;
          const badge = isDemo ? (
            <span className="source-demo">DEMO</span>
          ) : isUnverified ? (
            <span className="category-chip">UNVERIFIED</span>
          ) : (
            <span className="category-chip">UNKNOWN</span>
          );
          const footerLabel = isDemo
            ? "Local demo record"
            : isUnverified
              ? "Local record (not officially verified)"
              : "Local record (verification unknown)";

          return (
            <article className="knowledge-card panel" key={item.id}>
              <div className="knowledge-card-top"><span className="category-chip">{item.category}</span>{badge}</div>
              <h3>{item.title}</h3>
              <div className="knowledge-location"><MapPin size={13} />{item.location}</div>
              <p>{item.body}</p>
              <div className="knowledge-card-footer"><ShieldCheck size={14} /> {footerLabel}</div>
            </article>
          );
        })}
      </div>
    </div>
  );
}