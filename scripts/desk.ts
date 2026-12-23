import legacy from "../data/legacy-leads.json";
import type {Copy} from "./codex-edition";
import type {Review} from "./coverage";
import type {FeedItem} from "./fetch-feeds";
import {canonicalUrl} from "./content-utils";

export const beats = ["模型研究","智能体","算力","产品使用","商业竞争","实体产业"] as const;
export const roles = ["官方发布","厂商自测","第三方验证","独立复测","论文预印本","客户案例","媒体实测","演讲实录","原始采访","媒体报道","同行评审"] as const;
export type Proof = {role:typeof roles[number]; group:string; note:string};
export type News = {beat:typeof beats[number]; status:string};
export type Desk = {
  proof:Record<string,Proof>;
  market:{ref:string; fact:string; limit:string} | {gap:string};
  searches:string[];
};
const present=(v:unknown,min=8,max=180):v is string=>typeof v==="string" && v.trim().length>=min && v.length<=max;
const normalized=(s:string)=>s.replace(/[\s\p{P}]/gu,"").toLowerCase();
export function verifyDesk(review:Review, articles:Copy["articles"], publish:boolean) {
  const desk=review?.desk;
  if(!desk || !Array.isArray(desk.searches) || !desk.searches.some(s=>present(s,12)))
    throw Error("Record market and coverage checks, including quiet days");
  if(!publish && !review.events.length)return;
  const refs=new Set(review.events.flatMap(e=>[e.ref,...e.also??[]]));
  const byKey=new Map(articles.map(a=>[a.key,a]));
  for(const e of review.events){
    if(!e.news || !beats.includes(e.news.beat) || !present(e.news.status,2,12))throw Error("Missing beat or availability: "+e.ref);
  }
  const groups=new Map<string,number>();
  const urls=new Map<string,string>();
  for(const key of new Set([...refs,...Object.keys(desk.proof??{})])){
    const p=desk.proof?.[key],a=byKey.get(key);
    if(!p || !a || !roles.includes(p.role) || !present(p.group,2,60) || !present(p.note,8,108))
      throw Error("Missing evidence role, group or scope: "+key);
    if(a.originUrl && !["媒体报道","媒体实测","原始采访"].includes(p.role))
      throw Error("Credit the reporting source: "+key);
    const origin=canonicalUrl(a.originUrl??a.url);
    if(urls.has(origin)&&urls.get(origin)!==p.group)throw Error("One origin cannot supply two evidence groups");
    urls.set(origin,p.group);
    groups.set(p.group,(groups.get(p.group)??0)+1);
  }
  for(const [k,p] of Object.entries(desk.proof??{})){
    if(p.role==="独立复测" && groups.get(p.group)!>1)throw Error("Independent runs need separate evidence groups: "+k);
    if(p.role==="第三方验证" && ![...refs].some(id=>id!==k && desk.proof[id].group===p.group && desk.proof[id].role!=="第三方验证"))
      throw Error("Name the experiment verified by the third party: "+k);
  }
  const market=desk.market;
  if(!market || ("gap" in market ? !present(market.gap,15) :
    !refs.has(market.ref)||!present(market.fact,15,128)||!present(market.limit,10,92)))
    throw Error("Cite market evidence and its limits or record a gap");
}
export function verifyIssue(copy:Copy) {
  const review=copy.agenda?.review;
  if(!review || !copy.publication)throw Error("Missing release review");
  verifyDesk(review,copy.articles,true);
  const all=new Set(review.events.flatMap(e=>[e.ref,...e.also??[]]));
  const proof=review.desk!.proof;
  const ids=[...copy.core.points.flatMap(p=>p.sourceIds),...copy.topics.flatMap(t=>t.sections.flatMap(s=>s.sourceIds))];
  const voice=copy.publication.voice;
  if(voice)ids.push(voice.source);
  if(ids.some(k=>!proof[k]) || copy.articles.some(a=>!proof[a.key]))throw Error("Attribute every published source");
  const event=review.events[0];
  if(!event || !copy.core.points.some(p=>p.sourceIds.includes(event.ref)))throw Error("Connect lead and insight");
  if(!copy.publication.connections.length)throw Error("Missing knowledge progression");
  const seen=new Set<string>();
  const duplicated=new Set<string>();
  for(const p of copy.core.points){
    const phrase=normalized(p.fact);
    if(!phrase || duplicated.has(phrase))throw Error("Repeating findings");
    duplicated.add(phrase);
  }
  for(const c of copy.publication.connections) {
    if(!c.ref || !review.events.some(e=>e.ref===c.ref) || !all.has(c.ref) || !present(c.change,10,100) || !present(c.question,8,85) ||
      !/[?？]$/.test(c.question) || seen.has(normalized(c.question)) || normalized(c.change)===normalized(c.lesson))
      throw Error("Each thread requires evidence, a change and its own question");
    seen.add(normalized(c.question));
  }
  if(!copy.reading && (!present(copy.publication.comment,16,145)||!copy.topics[0].sections.some(s=>s.kind==="uncertainty")))
    throw Error("Separate the editorial inference and uncertainty");
}

// Count only explicitly tagged events in the seven previous calendar days.
// Extra signals use cached titles only. Zero coverage never forces publication.
const patterns=[/模型|reasoning|training|pretrain|benchmark/i,/agent|智能体|编排|harness/i,
 /推理|算力|GPU|芯片|inference/i,/用户|活跃|留存|使用量|adoption|daily active|retention|customer/i,
 /付费|订单|定价|收入|企业采购|客户|revenue|contract|pricing|steps|business/i,
 /机器人|制造|量产|器件|自动驾驶|robot|silicon|factory/i];
export function weekly(date:string,cutoff:string,past:Copy[],items:FeedItem[],previous:Set<string>){
  const week=past.filter(p=>{const age=Date.parse(date)-Date.parse(p.date);return age>0&&age<=7*86400000;});
  const tagged=week.filter(p=>p.agenda?.review?.desk);
  const older=week.filter(p=>!p.agenda?.review?.desk).map(p=>(legacy as Record<string,string>)[p.date]);
  const events=tagged.flatMap(p=>p.agenda!.review!.events);
  const used=new Set(previous);
  const coverage=beats.map((beat,i)=>({beat,i,legacyLeads:older.filter(b=>b===beat).length,count:events.filter(e=>e.news?.beat===beat).length})).sort((a,b)=>a.count-b.count||a.legacyLeads-b.legacyLeads);
  const candidates=items.filter(t=>{const age=Date.parse(cutoff)-Date.parse(t.pubDate);return age>=0&&age<=7*86400000;})
    .sort((a,b)=>Date.parse(b.pubDate)-Date.parse(a.pubDate));
  const rows=coverage.map(({beat,i,count,legacyLeads})=>{
    const leads=[];
    for(const t of candidates){
      const url=canonicalUrl(t.link);
      if(!url||used.has(url)||!patterns[i].test(t.title))continue;
      leads.push({title:t.title.slice(0,75),url});used.add(url);
      if(leads.length===(count===0?2:1))break;
    }
    return {beat,count,legacyLeads,leads};
  });
  return {date,cutoff,priorIssues:week.length,taggedIssues:tagged.length,rows};
}
