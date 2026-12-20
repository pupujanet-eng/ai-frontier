import type { DailyDigest, KnowledgeLayer } from "../types";
import { KNOWLEDGE_LAYERS } from "./knowledge";

export type Connection = { concept:string; layer:KnowledgeLayer; lesson:string };
export type Publication = {
  format:"brief"|"feature";
  title:string; summary:string; coverTitle?:string; subject?:string;
  connections:Connection[]; question:string;
};
export type Entry = Omit<Publication,"format"> & {date:string; originalTitle?:string; format:Publication["format"]|"archive"};
export const labels = {brief:"前沿速报",feature:"精品专题",archive:"往期"} as const;

export function verifyPublication(meta:Publication) {
  const text=(v:string,min:number)=>typeof v==="string" && v.trim().length>=min;
  if (!["brief","feature"].includes(meta.format) || !text(meta.title,5) || !text(meta.summary,12) ||
      !text(meta.question,8) || !Array.isArray(meta.connections) || !meta.connections.length)
    throw Error("Incomplete publication metadata");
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
      return {...d.publication,date:d.date};
    }
    const note=notes[d.date];
    const topic=d.topics![0];
    return {date:d.date,format:"archive" as const,title:note?.title ?? topic.title,
      summary:note?.summary ?? topic.thesis,question:note?.question ?? topic.watchNext[0],
      connections:note?.connections ?? []};
  }).sort((a,b)=>b.date.localeCompare(a.date));
}

export function recommend(entries:Entry[], current:Entry) {
  const topics=new Set(current.connections.map(c=>c.concept));
  const overlap=(e:Entry)=>e.connections.filter(c=>topics.has(c.concept)).length;
  return entries.filter(e=>e.format==="feature" && e.date!==current.date)
    .sort((a,b)=>overlap(b)-overlap(a)||b.date.localeCompare(a.date)).slice(0,3);
}

export function threads(entries:Entry[], current:Entry) {
  const groups=new Map<string,{issue:Entry;step:Connection}[]>();
  for (const issue of entries) for (const step of issue.connections) {
    const chain=groups.get(step.concept) ?? [];
    chain.push({issue,step});
    groups.set(step.concept,chain);
  }
  const focus=new Set(current.connections.map(c=>c.concept));
  return [...groups].sort(([a],[b])=>Number(focus.has(b))-Number(focus.has(a)));
}
