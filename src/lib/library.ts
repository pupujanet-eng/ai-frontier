import type {News,Proof} from "../../scripts/desk";
import { canonicalUrl } from "./source-url";
import { safeURL } from "./reader-data";
import type { DailyDigest, KnowledgeLayer } from "../types";
import { KNOWLEDGE_LAYERS } from "./knowledge";

export type Connection = { concept:string; layer:KnowledgeLayer; lesson:string; change?:string; question?:string; ref?:string };
export type Publication = {
  format:"brief"|"feature";
  title:string; summary:string; coverTitle?:string; subject?:string;
  connections:Connection[]; question:string;
  background?:{heading:string; source:string; url:string; date:string}[];
  approaches?: { product:string; perspective:string; goal:string; mechanism:string; tradeoff:string; url:string; example?:{action:string; explanation:string} }[];
  illustration?:"order-pricing";
  front?:{label:string;name:string;ids:string[];news?:News}[];
  evidence?:Record<string,Proof & {origin?:string}>;
  market?:{ref:string;fact:string;limit:string};
  comment?:string;
  chart?:{credit:string;title:string;unit:string;condition:string;source:string;rows:{label:string;value:number}[]};
  voice?:{name:string;role:string;summary:string;source:string};
  recommendation?:string;
};
export type Entry = Omit<Publication,"format"> & {date:string; originalTitle?:string; format:Publication["format"]|"archive"};
export const labels = {brief:"前沿速报",feature:"精品专题",archive:"往期"} as const;

export function verifyPublication(meta:Publication) {
  const text=(v:string,min:number)=>typeof v==="string" && v.trim().length>=min;
  if (!["brief","feature"].includes(meta.format) || !text(meta.title,5) || !text(meta.summary,12) ||
      !text(meta.question,8) || !Array.isArray(meta.connections) || !meta.connections.length)
    throw Error("Incomplete publication metadata");
  for (const doc of meta.background ?? []) {
    if (!safeURL(doc.url) || !text(doc.source,2) || !text(doc.heading,2) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(doc.date) || !Number.isFinite(Date.parse(doc.date)) ||
        new Date(doc.date).toISOString().slice(0,10)!==doc.date) throw Error("Invalid background reference");
  }
  if (meta.approaches) {
    const rows=meta.approaches;
    if (meta.format!=="brief" || !Array.isArray(rows) || rows.length<2 || rows.length>3 ||
        new Set(rows.map(row=>row.product)).size!==rows.length ||
        new Set(rows.map(row=>canonicalUrl(row.url))).size!==rows.length ||
        rows.some(row=>!safeURL(row.url) || !text(row.product,2) || !text(row.perspective,4) ||
          !text(row.goal,12) || !text(row.mechanism,15) || !text(row.tradeoff,10)))
      throw Error("Invalid comparison rows");
  }
  if (meta.illustration!==undefined && (meta.illustration!=="order-pricing" || !meta.approaches ||
      meta.approaches.some(row=>!row.example || !text(row.example.action,2) || !text(row.example.explanation,8))))
    throw Error("Incomplete comparison illustration");
  const concepts=new Set<string>();
  for (const c of meta.connections) {
    if (!text(c.concept,2) || !text(c.lesson,10) || !KNOWLEDGE_LAYERS.some(l=>l.id===c.layer) ||
        concepts.has(c.concept.trim())) throw Error("Invalid knowledge connection");
    concepts.add(c.concept.trim());
  }
}

// Archive annotations describe existing articles. Only reviewed new releases
// can carry a feature badge. No inference from dates, names or word counts.
export function buildLibrary(editions:DailyDigest[], notes:Record<string,Partial<Omit<Publication,"format">>>):Entry[] {
  return editions.map(d=>{
    if (d.publication) {
      verifyPublication(d.publication);
      for (const doc of d.publication.background ?? []) {
        if (doc.date >= (d.cutoff ?? d.date).slice(0,10) ||
            !d.topics?.[0]?.sections.some(section=>section.heading===doc.heading && section.kind==="analysis"))
          throw Error("Unmatched or late background reference");
      }
      if (d.publication.approaches) {
        const primary=new Set(d.topics![0].sources.filter(s=>s.kind==="primary").map(s=>canonicalUrl(s.url)));
        const evidence=new Set([...primary,...(d.publication.background ?? []).map(doc=>canonicalUrl(doc.url))]);
        const links=d.publication.approaches.map(row=>canonicalUrl(row.url));
        if (!links.some(link=>primary.has(link)) || links.some(link=>!evidence.has(link)))
          throw Error("Missing comparison evidence");
      }
      return {...d.publication,date:d.date};
    }
    const note=notes[d.date];
    const topic=d.topics![0];
    return {date:d.date,format:"archive" as const,title:note?.title ?? topic.title,
      summary:note?.summary ?? topic.thesis,question:note?.question ?? topic.watchNext[0],
      recommendation:note?.recommendation,connections:note?.connections ?? []};
  }).sort((a,b)=>b.date.localeCompare(a.date));
}

export function recommend(entries:Entry[], current:Entry) {
  const topics=new Set(current.connections.map(c=>c.concept));
  const overlap=(e:Entry)=>e.connections.filter(c=>topics.has(c.concept)).length;
  return entries.filter(e=>(e.format==="feature" || e.recommendation?.trim()) && e.date!==current.date)
    .sort((a,b)=>Number(b.format==="feature")-Number(a.format==="feature") || overlap(b)-overlap(a) || b.date.localeCompare(a.date)).slice(0,3);
}

export function threads(entries:Entry[], current:Entry) {
  const groups=new Map<string,{issue:Entry;step:Connection}[]>();
  for (const issue of entries.filter(e=>e.date<=current.date)) for (const step of issue.connections) {
    const chain=groups.get(step.concept) ?? [];
    chain.push({issue,step});
    groups.set(step.concept,chain);
  }
  const focus=new Set(current.connections.map(c=>c.concept));
  return [...groups].sort(([a],[b])=>Number(focus.has(b))-Number(focus.has(a)));
}
