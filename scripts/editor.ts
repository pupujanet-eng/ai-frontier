import {verifyDesk,verifyIssue} from "./desk";
import { verifyReview, type Review } from "./coverage";
import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { evidenceEnd, eveningIssue } from "../src/lib/issue-time";
import { canonicalUrl } from "./content-utils";
import type { Copy } from "./codex-edition";
import type { ReadingDraft } from "../src/lib/reading";

const axes = [
  ["impact", "决策影响", 3], ["structure", "结构变化", 3],
  ["learning", "认知增量", 3], ["timing", "当期时机", 1],
] as const;
const newAxes = [
  ["advance","可核实的技术变化",3],["impact","影响范围",2],["structure","结构变化",2],
  ["learning","认知增量",1],["timing","当期时机",2],
] as const;
type Axis = typeof axes[number][0];
type Pitch = {
  id:string; title:string; refs:string[];
  anchor?: { kind:"model"|"framework"|"engineering"|"research"; ref:string; change:string };
  judgments:Record<Axis,[number,string]> & {advance?:[number,string]};
  counter:string;
  // Editors nominate a lasting explanation and the implementations to compare.
  depth?: { takeaway:string; comparisons:string[] };
};
export type Agenda = { review?:Review; candidates:Pitch[]; selected:string; rationale:string };
type Evidence = Pick<Copy["articles"][number],"key"|"url"|"originUrl"|"publishedAt"|"kind"|"source">;

// For a syndicated claim, the editor records the underlying document.
// Keep the actual article URL for attribution and follow-up reading.
function originOf(source:Evidence) {
  const origin=canonicalUrl(source.originUrl ?? source.url);
  if (!origin) throw Error("Invalid source origin: "+source.key);
  return origin;
}

function substantive(text:string) {
  if (typeof text !== "string" || text.trim().length < 12) throw Error("Explain each editorial judgment");
}

// Scores express the editor's reasons, not a statistical measure of news value.
// Evidence is checked before ranking. A headline cannot buy its way past the gate.
export function evidenceHistory(copies:Copy[]) {
  const history=new Set<string>();
  for (const past of copies.slice(-7)) {
    for (const s of past.articles) {
      history.add(canonicalUrl(s.url));
      history.add(originOf(s));
    }
    for (const s of past.reading?.extra ?? []) history.add(canonicalUrl(s.url));
    const lead=past.agenda?.candidates.find(p=>p.id===past.agenda?.selected);
    if (lead) history.add(learningKey(lead));
  }
  return history;
}

function learningKey(p:Pitch) {
  return "learning:"+p.judgments.learning[1].toLowerCase().replace(/[\s\p{P}]/gu,"");
}

function assess(agenda:Agenda, articles:Evidence[], end:number, used=new Set<string>()) {
  if (!Array.isArray(agenda?.candidates) || !Array.isArray(articles)) throw Error("Invalid pitches");
  const sources = new Map(articles.map(s=>[s.key,s]));
  if (sources.size!==articles.length) throw Error("Duplicate evidence key");
  const seen = new Set<string>();
  const ranked = agenda.candidates.map(p=>{
    if (!p.id || !p.title?.trim() || seen.has(p.id) || seen.has(p.title.trim())) throw Error("Duplicate or missing editorial question");
    seen.add(p.id); seen.add(p.title.trim());
    substantive(p.counter);
    const refs = [...new Set(p.refs)].map(key=>{
      const s = sources.get(key);
      if (!s || !canonicalUrl(s.url)) throw Error("Unknown desk citation: "+key);
      const age = end-Date.parse(s.publishedAt);
      if (!(age>=0 && age<=7*86400000)) throw Error("Out-of-window desk source: "+key);
      const origin=originOf(s);
      const relay=origin!==canonicalUrl(s.url);
      return {...s,origin,relay,fresh:!relay && age<=72*3600000 && !used.has(origin)};
    });
    let score=0;
    for (const [axis,,weight] of (agenda.review ? newAxes : axes)) {
      const pair = p.judgments[axis];
      if (!pair) throw Error("Invalid editorial score: "+axis);
      const [value,reason] = pair;
      if (!Number.isInteger(value) || value<0 || value>3) throw Error("Invalid editorial score: "+axis);
      substantive(reason);
      score+=value*weight;
    }
    const limits:string[]=[];
    const anchor=p.anchor;
    if (!anchor || !["model","framework","engineering","research"].includes(anchor.kind) ||
        !refs.some(s=>s.key===anchor.ref && s.kind==="primary" && !s.relay)) {
      limits.push("缺技术发布或研究原文");
    } else {
      substantive(anchor.change);
    }
    if (new Set(refs.map(s=>new URL(s.url).hostname.replace(/^www\./,""))).size<2) limits.push("来源不足两家");
    if (new Set(refs.map(s=>s.origin)).size<2) limits.push("材料同源，需补独立证据");
    if (!refs.some(s=>s.kind==="primary" && !s.relay)) limits.push("缺一手材料");
    if (!refs.some(s=>s.fresh)) limits.push("缺近 72 小时新增证据");
    if (p.judgments.learning[0]<(agenda.review?1:2) || p.judgments.impact[0]<2 || (agenda.review && p.judgments.advance![0]<2)) limits.push("认知增量或决策价值不足");
    if (used.has(learningKey(p))) limits.push("与近期主线判断相同");
    if (score<18 || !p.judgments.timing[0]) limits.push("影响或时机不足");
    if (p.depth) {
      substantive(p.depth.takeaway);
      if (new Set(p.depth.comparisons).size<2 || p.depth.comparisons.some(k=>!k.trim()))
        throw Error("Identify two primary implementation references");
    }
    const feature=!!p.depth && score>=25 && p.judgments.structure[0]>=2 && p.judgments.learning[0]===3;
    return {...p,refs,score,limits,feature};
  }).sort((a,b)=>Number(!b.limits.length)-Number(!a.limits.length) || b.score-a.score ||
     b.judgments.learning[0]-a.judgments.learning[0] || a.id.localeCompare(b.id));
  return ranked;
}

// The planning pass never creates a dated publication. Bad input is an error,
// whereas a completed scan with no strong idea is a normal editorial outcome.
export function decide(agenda:Agenda, articles:Evidence[], end:number, used=new Set<string>()) {
  const ranked=assess(agenda,articles,end,used);
  const best=ranked[0];
  if (!best || best.limits.length)
    return {action:"hold" as const, ranked, reason:best?.limits.join("、") || "未发现值得单独成刊的新进展"};
  const lead=ranked.find(p=>p.id===agenda.selected && !p.limits.length && p.score===best.score) ?? best;
  return {action:lead.feature?"feature" as const:"brief" as const, ranked, lead,
    reason:lead.feature ? lead.depth!.takeaway : lead.judgments.learning[1]};
}

export function rankAgenda(agenda:Agenda, articles:Evidence[], end:number, used=new Set<string>()) {
  const {ranked,action}=decide(agenda,articles,end,used);
  if (action==="hold") throw Error("No defensible lead. Review the evidence.");
  return ranked;
}

export function checkLead(copy:Copy, reading:ReadingDraft|undefined, used=new Set<string>()) {
  if (!copy.agenda || !copy.publication) throw Error("Missing editor decision or reader edition");
  const ranked=rankAgenda(copy.agenda,copy.articles,evidenceEnd(copy.date,copy.cutoff),used);
  substantive(copy.agenda.rationale);
  const lead=ranked.find(p=>p.id===copy.agenda!.selected);
  if (!lead || lead.limits.length || lead.score<ranked[0].score) throw Error("Selected headline failed editorial review");
  if(copy.date>="2026-12-23" || copy.agenda.review) {
    const review=copy.agenda.review!;
    verifyReview(review,copy.articles,[],true);
    verifyIssue(copy);
    const top=review.events[0];
    if(top.ref!==lead.anchor?.ref || !copy.core.takeaway.includes(top.name) ||
       !(reading?.cover.title ?? copy.publication.coverTitle ?? copy.publication.title).includes(top.name))
      throw Error("Name the lead release in the headline and opening");
    for(const e of review.events) {
      const a=copy.articles.find(s=>s.key===e.ref)!;
      if(!a.titleZh.includes(e.name) || a.summaryZh.length>145 || a.titleZh.length>54)
        throw Error("Check news title or summary: "+e.ref);
    }
    if(copy.topics[0]?.sections[0]?.kind!=="fact") throw Error("Lead with sourced facts");
    if(copy.core.points.some(p=>p.highlights.some(h=>!(p.fact+p.meaning).includes(h))))
      throw Error("Highlight a visible finding");
  }
  const feature=lead.feature;
  if (copy.publication.format!==(feature?"feature":"brief"))
    throw Error("Publication format disagrees with desk decision");
  if (feature && (!reading?.technology || reading.cover.ref!==lead.anchor?.ref))
    throw Error("Lead must explain the selected technical release");
  if (feature && !lead.depth!.comparisons.every(key=>
      reading!.technology!.examples.some(e=>e.ref===key) &&
      (reading!.background?.some(b=>b.key===key) || lead.refs.some(s=>s.key===key && s.kind==="primary" && !s.relay))))
    throw Error("Cover the nominated implementations");
  if (!feature && reading) throw Error("Use a compact brief without a feature overlay");
  const keys=new Set(lead.refs.map(s=>s.key));
  const facts=copy.topics[0]?.sections[0]?.sourceIds ?? [];
  const core=copy.core.points.flatMap(p=>p.sourceIds);
  const visible=reading ? [[reading.cover.ref,reading.feature.ref,...(reading.feature.related ?? [])]] : [];
  for (const ids of [facts,core,...visible]) {
    const cited=lead.refs.filter(s=>ids.includes(s.key));
    if (!ids.includes(lead.anchor!.ref) || new Set(cited.map(s=>new URL(s.url).hostname.replace(/^www\./,""))).size<2 ||
        new Set(cited.map(s=>s.origin)).size<2 || !cited.some(s=>s.fresh) || !cited.some(s=>s.kind==="primary" && !s.relay))
      throw Error("Lead evidence missing from core, feature or visible edition");
  }
  if (reading && (!keys.has(reading.cover.ref) || !keys.has(reading.feature.ref) ||
      reading.cover.lead!==copy.core.takeaway || reading.feature.title!==copy.topics[0].title))
    throw Error("Headline diverges from the reviewed edition");
  return ranked;
}

async function main() {
  const date=process.argv[2] || eveningIssue().date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error("Expected YYYY-MM-DD");
  const file="data/codex/"+date+".json";
  const draft=await readFile(file,"utf8").catch(error=>{
    if (error.code!=="ENOENT") throw error;
    return readFile(".digest-cache/pitches-"+date+".json","utf8");
  });
  const copy:Copy=JSON.parse(draft);
  if (!copy.cutoff || evidenceEnd(date,copy.cutoff)>Date.now()) throw Error("Invalid or future cutoff");
  if (!copy.agenda || copy.date!==date) throw Error("Missing dated pitches");
  const past:Copy[]=[];
  const earlier=(await readdir("data/codex")).filter(f=>f.endsWith(".json") && f.slice(0,10)<date).sort().slice(-7);
  for (const file of earlier) {
    const prior:Copy=JSON.parse(await readFile("data/codex/"+file,"utf8"));
    if (!prior.reading) {
      const extra=await readFile("data/reading/"+file,"utf8").catch(e=>{if(e.code!=="ENOENT") throw e;});
      if (extra) prior.reading=JSON.parse(extra);
    }
    past.push(prior);
  }
  const used=evidenceHistory(past);
  const result=decide(copy.agenda,copy.articles,evidenceEnd(date,copy.cutoff),used);
  const {ranked,action,reason}=result;
  const weights=copy.agenda.review ? newAxes : axes;
  if(date>="2026-12-23"){
    const snapshot=JSON.parse(await readFile(".digest-cache/releases-"+date+".json","utf8"));
    const week=JSON.parse(await readFile(".digest-cache/weekly-"+date+".json","utf8"));
    if(week.date!==date || week.cutoff!==copy.cutoff || week.rows?.length!==6)throw Error("Rebuild weekly coverage");
    if(snapshot.cutoff!==copy.cutoff || snapshot.date!==date || !snapshot.inputs)throw Error("Run sources for this cutoff");
    verifyReview(copy.agenda.review!,copy.articles,snapshot.queue,action!=="hold");
    verifyDesk(copy.agenda.review!,copy.articles,action!=="hold");
    if(action!=="hold" && !copy.agenda.review!.events.some(e=>e.ref===result.lead?.anchor?.ref))
      throw Error("Include the selected event in the front page plan");
    if(snapshot.gaps.length && !copy.agenda.review!.checks.some(c=>c.length>=12))
      throw Error("Document the missing feed checks");
    if(copy.publication)checkLead(copy,copy.reading,used);
  }
  const audit=copy.agenda.review?.desk;
  const plan={date,action,reason,coverage:audit?.searches,lead:result.lead?.id,previous:earlier.at(-1)?.slice(0,10)};
  const choice = ranked.find(p=>p.id===copy.agenda!.selected);
  if (action!=="hold" && copy.agenda.selected && (!choice || choice.limits.length || choice.score<ranked[0].score))
    throw Error("Selected headline failed editorial review");
  const label={hold:"保留上期",brief:"前沿速报",feature:"精品专题"}[action];
  const lines=["# AI Frontier · "+date+" 选题记录","",label+"　"+reason,"","北京时间 "+copy.cutoff?.slice(0,10)+" 19:00 截稿。各项 0 至 3 分。"+weights.map(([,label,w])=>label+" "+w*10+"%").join("、")+"。分数记录编辑判断，满分 30 分。","",
    "| 候选议题 | "+weights.map(([,label])=>label).join(" | ")+" | 合计 | 处理 |","|---|"+"---:|".repeat(weights.length+1)+"---|"];
  for (const p of ranked) {
    const status=p.limits.join("、") || (p.id===copy.agenda.selected ? "头条" : !choice && p===ranked[0] ? "推荐" : "备选");
    lines.push("| "+[p.title,...weights.map(([key])=>p.judgments[key]![0]),p.score,status].join(" | ")+" |");
  }
  lines.push("",copy.agenda.rationale ?? "");
  if(audit){
    lines.push("","## 领域查漏与市场证据","",...audit.searches,
      ...(audit.market && "gap" in audit.market ? ["市场留白　"+audit.market.gap] : []));
    for(const [key,p] of Object.entries(audit.proof??{}))
      lines.push("- "+key+" · "+p.role+" · "+p.group+"　"+p.note);
  }
  for (const p of ranked) {
    lines.push("","## "+p.title,"");
    lines.push("- **信源核验**　核对关键结论的原始出处和独立依据。厂商自测注明测试条件，采访观点归于发言人。");
    for (const ref of p.refs) {
      if (ref.relay) lines.push("  - "+ref.source+" 转述自 "+ref.origin+"，不单独计作新增证据。");
      else if (ref.kind!=="primary") lines.push("  - "+ref.source+"　确认是否提供独立采访、实测或数据，同源转述请补 originUrl。");
    }
    if (p.anchor) lines.push("- **技术变化**　"+p.anchor.change);
    for (const [axis,label] of weights) lines.push("- **"+label+"**　"+p.judgments[axis]![1]);
    lines.push("- **反向检验**　"+p.counter,"",p.refs.map(s=>"["+s.source+" · "+s.publishedAt.slice(5,10)+"]("+s.url+")").join("　"));
  }
  await mkdir(".digest-cache",{recursive:true});
  await writeFile(".digest-cache/desk-"+date+".md",lines.join("\n")+"\n");
  await writeFile(".digest-cache/decision-"+date+".json",JSON.stringify(plan,null,2)+"\n");
  console.log(JSON.stringify(plan));
}
if(process.argv[1]?.endsWith("editor.ts")) main().catch(e=>{console.error(e);process.exitCode=1;});
