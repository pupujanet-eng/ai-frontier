import type { KnowledgeLayer } from "../types";
import { evidenceEnd } from "./issue-time";
import { KNOWLEDGE_LAYERS } from "./knowledge";
import { safeURL } from "./reader-data";

type Reference = { key: string; source: string; url: string; publishedAt: string };
type Background = { key:string; source:string; url:string; date?:string };
type Technology = {
  question:string; definition:string; problem:string;
  comparisonTitle:string;
  examples:{product:string; mechanism:string; consequence:string; ref:string}[];
  evidence:{text:string; ref:string};
  forecast:string;
};
type Comparison = {
  caption: string; base: string; variant: string; note: string;
  rows: { label: string; base: number; variant: number }[];
};
export type ReadingDraft = {
  date: string;
  extra?: Reference[];
  background?: Background[];
  technology?: Technology;
  cover: { subject: string; title: string; art?: "arm" | "pointer"; lead: string; highlight: string; ref: string };
  feature: { title: string; intro: string; mechanism: string; limit: string; ref: string; related?: string[]; comparison?: {label:string; items:[string,string][]}; chart?: Comparison };
  productTitle: string; voiceTitle: string;
  products: { team: string; product: string; title: string; fact: string; view: string; question: string; ref: string }[];
  market: {
    title: string; hypothesis: string; test: string;
    layers: Record<KnowledgeLayer, { text: string; ref: string }>;
  };
  voices: { name: string; role: string; medium: string; topic: string; answer: string; prompt: string; ref: string }[];
  closing: string;
};
export type Reading = Omit<ReadingDraft, "extra"> & { references: Record<string, Reference> };

function requireText(...values: string[]) {
  if (values.some(v => typeof v !== "string" || !v.trim() || v.length > 600))
    throw Error("Missing or oversized editorial text");
}

// Resolve editorial keys before sorting articles. Copy only public citation fields.
export function compileReading(draft: ReadingDraft, date: string, cutoff: string | undefined, articles: Reference[]): Reading {
  if (draft.date !== date) throw Error("Reading date mismatch");
  const end = evidenceEnd(date, cutoff);
  const available = new Map<string, Reference>();
  for (const { key, source, url, publishedAt } of [...articles, ...(draft.extra ?? [])]) {
    requireText(key, source, publishedAt);
    const age = end - Date.parse(publishedAt);
    if (!/^[a-z0-9_-]+$/i.test(key) || available.has(key) || !safeURL(url) ||
        !Number.isFinite(age) || age < 0 || age > 7 * 86400000) throw Error("Invalid reading source: " + key);
    available.set(key, { key, source, url, publishedAt });
  }
  // Older research and living documentation can explain an implementation.
  // Never admit them to the news pool or the freshness check.
  const background = new Map<string, Background>();
  for (const item of draft.background ?? []) {
    requireText(item.key,item.source);
    if (!safeURL(item.url) || background.has(item.key) || available.has(item.key) ||
        (item.date !== undefined && (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) ||
          !(Date.parse(item.date)<=end) || new Date(item.date).toISOString().slice(0,10)!==item.date)))
      throw Error("Invalid technical background: "+item.key);
    background.set(item.key,item);
  }
  const used = new Map<string, Reference>();
  function cite(key: string) {
    const item = available.get(key);
    if (!item) throw Error("Unknown reading citation: " + key);
    used.set(key, item);
  }
  const technicalSource = (key:string) => {
    if (!background.has(key)) cite(key);
  };
  const technology=draft.technology;
  if (technology) {
    requireText(technology.question,technology.definition,technology.problem,technology.forecast,
      technology.comparisonTitle,technology.evidence.text);
    technicalSource(technology.evidence.ref);
    if (new Set(technology.examples.map(e=>e.product)).size < 2)
      throw Error("Compare distinct technical implementations");
    for (const e of technology.examples) {
      requireText(e.product,e.mechanism,e.consequence);
      technicalSource(e.ref);
    }
  }
  const { cover, feature, productTitle, products, voiceTitle, voices, market, closing } = draft;
  requireText(cover.title, cover.subject, cover.lead, cover.highlight, productTitle, voiceTitle, closing);
  if (!cover.lead.includes(cover.highlight)) throw Error("Missing highlight in lead");
  cite(cover.ref);
  requireText(feature.title, feature.intro, feature.mechanism, feature.limit);
  cite(feature.ref);
  for (const key of feature.related ?? []) cite(key);
  if (feature.comparison) {
    requireText(feature.comparison.label);
    if (!feature.comparison.items.length || feature.chart) throw Error("Invalid comparison layout");
    for (const [name,body] of feature.comparison.items) requireText(name,body);
  }
  const chart = feature.chart;
  if (chart) {
    requireText(chart.caption, chart.base, chart.variant, chart.note);
    if (!Array.isArray(chart.rows) || !chart.rows.length) throw Error("Empty comparison");
    for (const row of chart.rows) {
      requireText(row.label);
      if (![row.base, row.variant].every(n => Number.isFinite(n) && n >= 0 && n <= 100))
        throw Error("Invalid comparison percentage");
    }
  }
  if (!Array.isArray(products) || !products.length || !Array.isArray(voices) || !voices.length)
    throw Error("Missing product or voice");
  for (const p of products) {
    requireText(p.team, p.product, p.title, p.fact, p.view, p.question);
    cite(p.ref);
  }
  for (const v of voices) {
    requireText(v.name, v.role, v.medium, v.topic, v.answer, v.prompt);
    technicalSource(v.ref);
  }
  requireText(market.title, market.hypothesis, market.test);
  for (const layer of KNOWLEDGE_LAYERS) {
    const step = market.layers[layer.id];
    if (!step) throw Error("Missing knowledge layer: " + layer.id);
    requireText(step.text);
    technicalSource(step.ref);
  }
  return { date, cover, feature, technology, background:draft.background, productTitle, products, market, voiceTitle, voices, closing, references: Object.fromEntries(used) };
}
