import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {weekly,verifyDesk,verifyIssue} from "../scripts/desk";
import {compileCopy,type Copy} from "../scripts/codex-edition";
import {buildLibrary,threads} from "../src/lib/library";
const sample=():Copy=>JSON.parse(readFileSync("data/codex/2026-12-23.json","utf8"));
const compile=(d:Copy)=>compileCopy(d,d.date,new Date(d.cutoff!));
test("six event rows resolve their own source and allow separate market analysis",()=>{
  const d=compile(sample()), pub=d.publication!;
  assert.equal(pub.front!.length,6);
  assert.ok(pub.front!.every(row=>row.news?.status&&row.ids.every(id=>pub.evidence?.[id])));
  assert.equal(pub.market!.ref,pub.front![3].ids[0]);
  assert.match(pub.evidence![pub.front![4].ids[0]].origin!,/physis/);
  assert.ok(pub.connections.every(c=>pub.front!.some(e=>e.ids[0]===c.ref)));
});
test("source labels cannot convert a shared benchmark to an independent replication",()=>{
  const d=sample(),p=d.agenda!.review!.desk!.proof;
  p.bench.role="独立复测";
  assert.throws(()=>compile(d),/Independent/);
  p.ada.role="独立复测";
  assert.throws(()=>verifyIssue(d),/Independent/);
  p.ada.role="官方发布";
  p.bench.role="第三方验证";p.bench.group="other";
  assert.throws(()=>verifyIssue(d),/experiment/);
  p.bench.group=p.ada.group;p.physis.role="官方发布";
  assert.throws(()=>verifyIssue(d),/reporting/);
});
test("unavailable market evidence may be omitted, invented citations block publication",()=>{
  const d=sample(),desk=d.agenda!.review!.desk!;
  desk.market={ref:"missing",fact:"业务团队在这个场景中使用了特定的产品。",limit:"缺乏证据判断市场的真实规模。"};
  assert.throws(()=>compile(d),/market/);
  desk.market={gap:"只有厂商发布，没有关于客户实际使用与付费的可核查资料。"};
  assert.equal(compile(d).publication?.market,undefined);
});
test("near-identical questions and unrelated links fail even in static compilation",()=>{
  const d=sample(),[a,b]=d.publication!.connections;
  b.question=a.question!.replace("？"," ?");
  assert.throws(()=>compile(d),/thread/);
  b.question="后续还能复现这个结果吗？";b.ref="su";
  assert.throws(()=>compile(d),/thread/);
});
test("the same contract works on a later date and hides future threads on a historical page",()=>{
  const next=sample();next.date="2026-12-24";next.cutoff="2026-12-23T19:00:00+08:00";
  const now=compile(sample()),later=compile(next);
  const library=buildLibrary([now,later],{});
  assert.ok(threads(library,library[1]).every(([,steps])=>steps.every(s=>s.issue.date===now.date)));
  delete next.agenda!.review!.desk;
  assert.throws(()=>compile(next),/market and coverage/);
});
test("coverage spans calendar days and separates legacy headlines from tagged events",()=>{
  const d=sample(),past=[d,{...d,date:"2026-12-15"},{date:"2026-12-20"} as Copy];
  const item={title:"客户付费",contentSnippet:"",source:"lab",link:"https://lab.example/sales",kind:"primary" as const,category:"industry" as const,pubDate:d.cutoff!};
  const result=weekly("2026-12-24","2026-12-23T19:00:00+08:00",past,[item,item,{...item,link:item.link+"future",pubDate:"2026-12-24"}],new Set());
  assert.equal(result.priorIssues,2);assert.equal(result.taggedIssues,1);
  assert.equal(result.rows.find(r=>r.beat==="智能体")!.legacyLeads,1);
  assert.equal(result.rows.reduce((n,r)=>n+r.count,0),6);
  assert.equal(result.rows.flatMap(r=>r.leads).length,1);
});
test("a hold still requires coverage checks, while a published release needs visible status and evidence",()=>{
  const d=sample(),r=d.agenda!.review!;
  const hold={...r,events:[]};
  verifyDesk(hold,[],false);
  assert.throws(()=>verifyDesk({...hold,desk:undefined},[],false),/coverage/);
  delete r.desk!.proof.ada;assert.throws(()=>compile(d),/evidence/);
  delete r.events[0].news;assert.throws(()=>compile(d),/availability/);
});
