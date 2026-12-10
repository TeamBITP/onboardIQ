"use client";

import { CircleHelp, MapPin, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { KnowledgeItem } from "@/types";

export function Knowledge({ items, loading }: { items: KnowledgeItem[]; loading: boolean }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[10px] font-bold tracking-[0.16em] text-slate-500">STRUCTURED LOCAL RECORDS</div>
          <h1 className="mt-1 font-heading text-3xl font-bold tracking-tight text-[#14243D]">Knowledge base</h1>
          <p className="mt-1 text-sm text-slate-500">Searchable onboarding guides scoped to one Bengaluru office.</p>
        </div>
        <Badge variant="info"><span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />{items.length} demo records</Badge>
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800" role="note">
        <CircleHelp className="mt-0.5 shrink-0" size={17} aria-hidden="true" />
        <span><strong>Not official Wipro guidance.</strong> These synthetic records illustrate the workflow. Replace them with verified, approved office information before use.</span>
      </div>

      {loading ? <div className="flex min-h-48 items-center justify-center text-sm text-slate-500">Loading local records…</div> : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <Card className="flex flex-col p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md" key={item.id}>
              <div className="flex items-center justify-between gap-3"><Badge variant="info">{item.category}</Badge><span className="text-[10px] font-bold tracking-wider text-amber-700">DEMO</span></div>
              <h3 className="mt-4 font-heading text-base font-bold text-[#14243D]">{item.title}</h3>
              <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500"><MapPin size={13} />{item.location}</div>
              <p className="mt-4 flex-1 text-sm leading-relaxed text-slate-600">{item.body}</p>
              <div className="mt-5 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs font-medium text-emerald-700"><ShieldCheck size={14} /> Local demo record</div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
