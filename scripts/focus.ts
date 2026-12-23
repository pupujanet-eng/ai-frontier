import {weekly} from "./desk";
import type {Copy} from "./codex-edition";
import { releaseQueue } from "./coverage";
import type { FeedHealth } from "../src/types";
import { promises as fs } from "node:fs";
import { eveningIssue } from "../src/lib/issue-time";
import { canonicalUrl } from "./content-utils";
import { selectEvidence, type Angle, type Context } from "./selection";
import type { FeedItem } from "./fetch-feeds";

export async function writeBrief(cache: {date:string; cutoff:string; items:FeedItem[]; health?:FeedHealth[]; desk?: {models:{leads:{url:string}[]}[]}}, angle?: Angle) {
  const {date, cutoff, items} = cache;
  const history:Copy[]=[];
  const previous = new Set<string>();
  const openQuestions: Context["openQuestions"] = [];
  const files = (await fs.readdir("data/codex")).filter(f=>f.endsWith(".json") && f.slice(0,10)<date).sort().slice(-7).reverse();
  for (const file of files) {
    const past = JSON.parse(await fs.readFile("data/codex/"+file,"utf8"));
    history.push(past);
    const overlay = await fs.readFile("data/reading/"+file,"utf8")
      .catch(error=>{ if(error.code!=="ENOENT") throw error; });
    const reading = overlay ? JSON.parse(overlay) : past.reading;
    for (const article of [...past.articles,...(reading?.extra ?? [])]) {
      previous.add(canonicalUrl(article.url));
      if (article.originUrl) previous.add(canonicalUrl(article.originUrl));
    }
    openQuestions.push({date:past.date, takeaway:reading?.cover.lead ?? past.core.takeaway,
      watch:past.publication?.question ?? reading?.market.test ?? past.topics[0].watchNext[0]});
  }
  const modelChanges = cache.desk?.models.flatMap(m=>m.leads.slice(0,1).map(l=>l.url)) ?? [];
  const brief = selectEvidence(items,cutoff,{previous,openQuestions,modelChanges},angle);
  const output = ".digest-cache/"+(angle ? "focus-" : "scan-")+date+".json";
  if (!angle && cache.health) {
    const missing=cache.health.filter(s=>s.status==="error").map(s=>s.source);
    const empty=cache.health.filter(s=>s.status==="empty").map(s=>s.source);
    console.log("订阅失败，优先补查一手发布",missing.join("、") || "无");
    console.log("无近期条目，按选题检查缺口",empty.join("、") || "无");
  }
  if (angle && !brief.selected.length) console.log("缓存无命中，请定向核对原始发布。");
  if(!angle) {
    const yesterday=new Date(Date.parse(date)-86400000).toISOString().slice(0,10);
    if(!files.includes(yesterday+".json")) {
      const prior=await fs.readFile(".digest-cache/decision-"+yesterday+".json","utf8").catch(()=>"");
      if(!prior || JSON.parse(prior).action!=="hold")
        console.warn("前一刊期缺少成稿或保留上期记录，请核对运行状态",yesterday);
    }
    const report=weekly(date,cutoff,history,items,previous);
    await fs.writeFile(".digest-cache/weekly-"+date+".json",JSON.stringify(report,null,2));
    const assignment=["# "+date+" · 值班清单","", "截稿 "+cutoff,
      "先读 docs/daily-desk.md。按 releases、weekly、scan 的顺序阅读，标题只用于发现线索。",
      "最近七个日历日，完整标注 "+report.taggedIssues+" / "+report.priorIssues+" 期。旧刊只统计人工核对的头条。",
      ...report.rows.map(r=>"- "+r.beat+"　新刊事件 "+r.count+"　旧刊头条 "+r.legacyLeads+"　待查标题 "+r.leads.length),
      "","优先核对商业、使用和实体证据，缺口写入 desk.searches。没有充分证据时可保留上期。",
      "上期未解问题",...history.slice(0,2).flatMap(p=>{
        const questions=p.publication?.connections.flatMap(c=>c.question?[c.concept+" · "+c.question]:[]);
        return questions?.length ? questions : [p.publication?.question??p.topics[0].watchNext[0]];
      }),
      "","用 data/codex/2026-12-23.json 对照字段。编辑前后分别运行 npm run editor -- "+date];
    await fs.writeFile(".digest-cache/assignment-"+date+".md",assignment.join("\n")+"\n");
    console.log("先读 docs/daily-desk.md 与 weekly-"+date+".json。近七天已标注刊期",report.taggedIssues+"/"+report.priorIssues,"优先补查",report.rows.filter(r=>!r.count&&!r.legacyLeads).map(r=>r.beat).join("、"));
    const queue=releaseQueue(items,cutoff,previous);
    const gaps=(cache.health??[]).filter(h=>h.status==="error" || !h.items ||
      (items.some(i=>i.source===h.source && i.kind==="primary") &&
       !items.some(i=>i.source===h.source && Date.parse(cutoff)-Date.parse(i.pubDate)<=48*3600000)))
      .map(h=>h.source);
    await fs.writeFile(".digest-cache/releases-"+date+".json",JSON.stringify({date,cutoff,inputs:items.length,gaps,queue},null,2));
    console.log("48 小时独立核对",queue.length,"条。异常、空白或两天无一手更新",gaps.join("、"));
  }
  const payload = JSON.stringify(brief);
  const stats={
    inputs:items.length, candidates:brief.selected.length,
    publishers:new Set(brief.selected.map(s=>new URL(s.url).hostname)).size,
    inputBytes:Buffer.byteLength(JSON.stringify(items)), outputBytes:Buffer.byteLength(payload),
  };
  console.log("本地筛选统计（字节，非 token）",JSON.stringify(stats));
  await fs.writeFile(output,payload);
  console.log(output, brief.selected.length+"/"+items.length,"条",Buffer.byteLength(payload),"bytes");
}

async function main() {
  const {date,cutoff} = eveningIssue();
  const [question,...args] = process.argv.slice(2);
  const anchors=args.filter(t=>t.startsWith("+")).map(t=>t.slice(1));
  const terms=args.filter(t=>!t.startsWith("+"));
  const cache = JSON.parse(await fs.readFile(".digest-cache/sources-"+date+".json","utf8"));
  if (cache.date!==date || cache.cutoff!==cutoff) throw Error("Unexpected cache date");
  await writeBrief(cache,question ? {question,terms,anchors} : undefined);
}
if (process.argv[1]?.endsWith("focus.ts")) main().catch(error=>{console.error(error);process.exitCode=1;});
