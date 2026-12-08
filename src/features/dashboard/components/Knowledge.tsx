"use client";

import { CircleHelp, MapPin, ShieldCheck } from "lucide-react";
import { KnowledgeItem } from "@/types/index";

export function Knowledge({ items, loading }: { items: KnowledgeItem[]; loading: boolean }) {
  return (
    <div className="page-section">
      <div className="page-heading">
        <div><div className="eyebrow">STRUCTURED LOCAL RECORDS</div><h1>Knowledge base</h1><p>Searchable onboarding guides scoped to one Bengaluru office.</p></div>
        <span className="demo-pill"><span /> {items.length} demo records</span>
      </div>
      <div className="knowledge-warning"><CircleHelp size={17} /><span><strong>Not official Wipro guidance.</strong> These synthetic records illustrate the workflow. Replace them with verified, approved office information before use.</span></div>
      <div className="knowledge-grid">
        {loading ? <div className="empty-state">Loading local records…</div> : items.map((item) => (
          <article className="knowledge-card panel" key={item.id}>
            <div className="knowledge-card-top"><span className="category-chip">{item.category}</span><span className="source-demo">DEMO</span></div>
            <h3>{item.title}</h3>
            <div className="knowledge-location"><MapPin size={13} />{item.location}</div>
            <p>{item.body}</p>
            <div className="knowledge-card-footer"><ShieldCheck size={14} /> Local demo record</div>
          </article>
        ))}
      </div>
    </div>
  );
}