import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { releaseQueue,verifyReview } from "../scripts/coverage";
import { compileCopy,type Copy } from "../scripts/codex-edition";
import { checkLead,decide } from "../scripts/editor";

const sample=():Copy=>JSON.parse(readFileSync("data/codex/2026-12-23.json","utf8"));
const cutoff=sample().cutoff!;
const compile=(d:Copy)=>compileCopy(d,d.date,new Date(cutoff));

test("same publisher cannot crowd a research release off the review queue",()=>{
  const events=["Introducing Voyager","Introducing A","GPT‑Ada helps physicists","Introducing B"].map((title,i)=>({
    title,link:"https://studio.example/"+i,source:"lab",contentSnippet:"",pubDate:cutoff,kind:"primary" as const,category:"industry" as const
  }));
  const queue=releaseQueue([...events,events[1],{...events[1],link:"https://later.example",pubDate:"2026-12-22T19:00:01+08:00"},
    {...events[1],link:"https://old.example",pubDate:"2026-12-20T18:59:59+08:00"}],cutoff,new Set());
  assert.deepEqual(queue.map(q=>q.title),events.map(e=>e.title));
});
test("every flagged lead must be accounted for even on quiet days",()=>{
  const d=sample(), r=d.agenda!.review!;
  const queue=[{id:"ada",url:d.articles[0].url},{id:"other",url:"https://missing.example/launch"}];
  for (const publish of [true,false])assert.throws(()=>verifyReview(r,d.articles,queue,publish),/Unreviewed/);
  r.skipped.other="原厂澄清是去年的功能回顾";
  verifyReview(r,d.articles,queue,true);
  r.events.push({...r.events[0]});
  assert.throws(()=>verifyReview(r,d.articles,queue,true),/duplicate/i);
});
test("a lead needs a named release and a material technical change",()=>{
  const d=sample();
  checkLead(d,undefined);
  d.publication!.coverTitle="谁应该替你做决定？";
  assert.throws(()=>checkLead(d,undefined),/Name the lead/);
  d.agenda!.candidates[0].judgments.advance![0]=1;
  assert.equal(decide(d.agenda!,d.articles,Date.parse(cutoff)).lead?.id,"kimi");
});
test("the issue opens six distinct stories, a source-bound chart and a first-hand voice",()=>{
  const d=sample();
  d.articles.reverse();
  d.core.points[0].watch="";
  assert.equal(compile(d).publication?.chart,undefined);
  d.publication!.chart={credit:"InferenceX",title:"单位成本产出",condition:"同款 GPU",unit:"相对公开基线",source:"bench",
    rows:[{label:"公开基线",value:1},{label:"优化",value:1.99}]};
  const issue=compile(d);
  assert.equal(issue.publication!.front?.length,6);
  assert.equal(issue.publication!.front![0].ids.length,3);
  assert.ok(issue.thoughtLeaders.some(i=>i.id===issue.publication!.voice?.source));
  d.publication!.chart!.rows[1].value=1.9;
  assert.throws(()=>compile(d),/chart/);
  d.publication!.chart=undefined;
  d.publication!.voice!.source="trial";
  assert.throws(()=>compile(d),/primary voice/);
});
test("a previous format remains valid while missing release review blocks a new issue",()=>{
  const d=sample();
  delete d.agenda!.review;
  assert.throws(()=>checkLead(d,undefined),/release review/);
  const old=JSON.parse(readFileSync("data/codex/2026-12-22.json","utf8"));
  assert.doesNotThrow(()=>checkLead(old,undefined));
});
