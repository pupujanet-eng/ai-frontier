import {verifyIssue} from "./desk";
import { buildLibrary, type Publication } from "../src/lib/library";
import { checkLead, evidenceHistory, type Agenda } from "./editor";
import { compileReading, type ReadingDraft } from "../src/lib/reading";
import { evidenceEnd } from "../src/lib/issue-time";
import { promises as fs } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import type { DailyDigest, CoreInsight, TrendTopic, DigestItem, SourceKind, FeedHealth } from "../src/types";
import { beijingDay, displayDigest } from "../src/lib/edition-display";
import { validateCoreInsight } from "../src/lib/core-insight";
import { canonicalUrl, classifiedItems, sourceId, textField, validatedTopics } from "./content-utils";
import { assertCompleteEdition } from "./publish-digest";
import { prepareEditions } from "./prepare-editions";

type Story = Pick<DigestItem, "source" | "title" | "url" | "category" | "titleZh" | "summaryZh" | "tags" | "importance" | "layers" | "whyItMatters" | "limitations"> &
  {key:string; originUrl?:string; publishedAt:string; kind:SourceKind; relevance?:DigestItem["relevance"]; insight?:string};
export type Copy = {
  publication?: Publication;
  agenda?: Agenda;
  reading?: ReadingDraft;
  date:string; cutoff?:string; articles:Story[];
  core: Pick<CoreInsight, "takeaway" | "highlights" | "points" | "boundary">;
  topics: Pick<TrendTopic, "title" | "thesis" | "whyNow" | "layers" | "sections" | "watchNext">[];
};

export function compileCopy(copy: Copy, date: string, now = new Date()): DailyDigest {
  const end = evidenceEnd(date,copy.cutoff);
  if (copy.date !== date || (copy.cutoff ? end > now.getTime() : date > beijingDay(now))) throw Error("Wrong or future edition date: " + date);
  if (date > "2026-12-17" && !copy.cutoff) throw Error("Missing evening cutoff");
  const keys = new Map<string,string>();
  const groups = new Map<string,FeedHealth>();
  const inputs = copy.articles.map(a => {
    const url = canonicalUrl(a.url);
    const id = sourceId(url);
    const when = Date.parse(a.publishedAt);
    if (!url || new URL(url).username || new URL(url).password || !Number.isFinite(when)
        || when > Math.min(now.getTime(),end) || end - when > 7 * 86400000)
      throw Error("Invalid or stale source: " + a.key);
    if (!a.key || keys.has(a.key) || [...keys.values()].includes(id)) throw Error("Duplicate source: " + a.key);
    if (!["research","industry","thought-leader","chinese","github-new","github-hot"].includes(a.category)
        || !["primary","reporting","analysis","community"].includes(a.kind)) throw Error("Unknown source type");
    keys.set(a.key,id);
    const source = textField(a.source,"source");
    const group = groups.get(source) ?? {source,url,status:"ok",items:0,undated:0};
    group.items++; groups.set(source, group);
    return {id,url,source,title:textField(a.title,"original title"),kind:a.kind,category:a.category,
      publishedAt:a.publishedAt,content:a.title};
  });
  const resolve = (ids:string[]) => ids.map(k => {
    const id = keys.get(k);
    if (!id) throw Error("Unknown citation: " + k);
    return id;
  });
  const stories = classifiedItems(copy.articles.map((a,i) => ({relevance:"general",...a,
    id:inputs[i].id,include:true,evidenceQuality:"substantial"})), inputs, date).sort((a,b)=>b.importance-a.importance);
  const coreInsight = validateCoreInsight({...copy.core,points:copy.core.points.map(p=>({...p,
    watch:copy.agenda?.review ? p.watch ?? "" : p.watch,sourceIds:resolve(p.sourceIds)}))},inputs,date,"generated",copy.cutoff);
  if (!copy.topics.length || copy.topics.length>5) throw Error("Expected 1–5 topics");
  const topics = validatedTopics(copy.topics.map(t=>({...t,sections:t.sections.map(s=>({...s,sourceIds:resolve(s.sourceIds)}))})),inputs,date);
  const by = (category:DigestItem["category"])=>stories.filter(i=>i.category===category);
  const publication=copy.publication && {...copy.publication};
  if(publication && copy.agenda?.review){
    verifyIssue(copy);
    const {desk,events}=copy.agenda.review;
    publication.front=events.map(e=>({label:e.label,name:e.name,news:e.news,ids:resolve([e.ref,...e.also??[]])}));
    publication.evidence=Object.fromEntries(Object.entries(desk!.proof).map(([key,p])=>{
      const origin=copy.articles.find(a=>a.key===key)?.originUrl;
      if(origin && !canonicalUrl(origin))throw Error("Invalid primary link");
      return [resolve([key])[0],{...p,origin:origin && canonicalUrl(origin)}];
    }));
    publication.market="gap" in desk!.market ? undefined : {...desk!.market,ref:resolve([desk!.market.ref])[0]};
    publication.connections=publication.connections.map(c=>({...c,ref:resolve([c.ref!])[0]}));
    const {chart,voice}=publication;
    if(!copy.reading && (!publication.comment?.trim() || publication.comment.length>145))
      throw Error("Keep one concise editorial judgment");
    if(copy.reading && (chart||voice))throw Error("Use the feature chart and voices");
    if(chart){
      const source=copy.articles.find(a=>a.key===chart.source);
      if(!source || source.kind!=="primary" || !chart.credit.trim() || chart.credit.length>42 || chart.title.length>19 ||
        chart.unit.length>29 || chart.condition.length>42 || !chart.title.trim() || !chart.condition.trim() || !chart.unit.trim() ||
        chart.rows.length<2 || chart.rows.length>4 || chart.rows.some(r=>!r.label.trim() || r.label.length>20 || !Number.isFinite(r.value) || r.value<=0 ||
         !source.summaryZh.match(/\d+(?:\.\d+)?/g)?.some(n=>Number(n)===r.value))) throw Error("Check chart against primary source summary");
      publication.chart={...chart,source:resolve([chart.source])[0]};
    }
    if(voice) {
      if(!voice.role.trim()||!voice.name.trim()||!voice.summary.trim()||!copy.articles.some(a=>a.key===voice.source && a.kind==="primary"))
        throw Error("Missing primary voice");
      publication.voice={...voice,source:resolve([voice.source])[0]};
    }
  }
  const digest = displayDigest({
    publication,
    reading: copy.reading ? compileReading(copy.reading,date,copy.cutoff,copy.articles) : undefined,
    schemaVersion:2,date,cutoff:copy.cutoff,dateZh:new Intl.DateTimeFormat("zh-CN",{dateStyle:"full",timeZone:"Asia/Shanghai"}).format(new Date(date+"T00:00:00+08:00")),
    hotRanking:stories.slice(0,10),pmHighlights:stories.filter(i=>i.relevance!=="general"),
    githubNew:by("github-new"),githubHot:by("github-hot"),research:by("research"),industry:by("industry"),
    thoughtLeaders:by("thought-leader"),chinese:by("chinese"),editorNote:"",highlights:[],github:[],
    coreInsight,topics,topicGeneration:{status:"complete",attempted:topics.length,published:topics.length,failures:[]},
    coverage:{fetchedAt:copy.cutoff ?? date,lookbackDays:7,sources:[...groups.values()],selected:stories.length,published:stories.length,warnings:[]}
  },date);
  assertCompleteEdition(digest,date);
  return digest;
}

export function checkNewEvidence(current: DailyDigest, past: DailyDigest[]) {
  const previous = past.filter(d=>d.date<current.date).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,7);
  const covered = new Set(previous.flatMap(d => d.topics?.flatMap(t=>t.sources.map(s=>canonicalUrl(s.url))) ?? []));
  for (const topic of current.topics ?? []) {
    const factIds = new Set(topic.sections[0].sourceIds);
    const cutoff = evidenceEnd(current.date,current.cutoff);
    const fresh = topic.sources.some(s=>factIds.has(s.id) && !covered.has(canonicalUrl(s.url))
      && cutoff-Date.parse(s.publishedAt ?? "") <= 72*3600000);
    if (!fresh) throw Error("Topic needs new evidence in its fact section: "+topic.title);
  }
}

export async function preparePublication() {
  const dir = await fs.mkdtemp(path.join(tmpdir(),"ai-frontier-"));
  try {
    const editions = new Map<string,DailyDigest>();
    const recent: Copy[] = [];
    for (const folder of ["data/reviewed-editions","data/codex"]) {
      for (const name of (await fs.readdir(folder)).filter(n=>n.endsWith(".json")).sort()) {
        if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(name)) throw Error("Invalid edition filename: "+name);
        const date = name.slice(0,10);
        if (editions.has(date) || (folder!=="data/codex" && date > beijingDay())) throw Error("Duplicate or future date: "+date);
        const raw = JSON.parse(await fs.readFile(path.join(folder,name),"utf8"));
        if (folder === "data/codex") {
          // Optional review overlays keep existing source editions unchanged.
          const overlay = await fs.readFile(path.join("data/reading",name),"utf8")
            .catch(error => { if (error.code !== "ENOENT") throw error; });
          if (overlay !== undefined) {
            if (raw.reading) throw Error("Duplicate reading draft: " + date);
            raw.reading = JSON.parse(overlay);
          }
          if (date >= "2026-12-20" || raw.agenda || raw.publication) checkLead(raw,raw.reading,evidenceHistory(recent));
          recent.push(raw);
        }
        const digest = folder==="data/codex" ? compileCopy(raw,date) : displayDigest(raw,date);
        assertCompleteEdition(digest,date);
        if (folder==="data/codex") checkNewEvidence(digest,[...editions.values()]);
        editions.set(date,digest);
        await fs.writeFile(path.join(dir,name),JSON.stringify(digest));
      }
    }
    const dates = [...editions.keys()].sort().reverse();
    if (!dates.length) throw Error("No complete edition");
    const notes=JSON.parse(await fs.readFile("data/backlist.json","utf8"));
    const library=buildLibrary([...editions.values()],notes);
    // Previous releases remain accessible without adding a second entry to
    // the timeline or treating the old file as a new issue.
    const originals:Record<string,DailyDigest>={};
    for (const entry of library) {
      const file=path.join("data/originals",entry.date+".json");
      const saved=await fs.readFile(file,"utf8").catch(e=>{ if(e.code!=="ENOENT") throw e; });
      if (saved) {
        const original=compileCopy(JSON.parse(saved),entry.date);
        originals[entry.date]=original;
        entry.originalTitle=original.topics![0].title;
      }
    }
    const published = await prepareEditions(dir,"public/editions",dates.length);
    if (JSON.stringify(published)!==JSON.stringify(dates)) throw Error("Archive mismatch");
    for (const [date,original] of Object.entries(originals))
      await fs.writeFile("public/editions/original-"+date+".json",JSON.stringify(original));
    await fs.writeFile("public/editions/library.json",JSON.stringify(library));
    console.log("Latest complete edition: "+dates[0]);
  } finally { await fs.rm(dir,{recursive:true,force:true}); }
}
if (process.argv[1]?.endsWith("codex-edition.ts")) preparePublication().catch(e=>{console.error(e);process.exitCode=1;});
