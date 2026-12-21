import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { checkLead, decide, evidenceHistory } from "../scripts/editor";
import { compileCopy, type Copy } from "../scripts/codex-edition";
import { buildLibrary, recommend, threads, verifyPublication } from "../src/lib/library";
import { selectEvidence } from "../scripts/selection";

function draft(date:string):Copy {
  const copy:Copy=JSON.parse(readFileSync("data/codex/"+date+".json","utf8"));
  if (date==="2026-12-20") copy.reading=JSON.parse(readFileSync("data/reading/"+date+".json","utf8"));
  return copy;
}
const feature=draft("2026-12-20"), brief=draft("2026-12-21");
function plan(d:Copy,previous:Copy[]=[]) {
  return decide(d.agenda!,d.articles,Date.parse(d.cutoff!),evidenceHistory(previous));
}
test("a quiet day is a normal hold, distinct from invalid evidence",()=>{
  const d=structuredClone(brief);
  d.agenda!.candidates=[];
  assert.equal(plan(d).action,"hold");
  assert.equal(plan(brief,[brief]).action,"hold");
  assert.throws(()=>checkLead(brief,undefined,evidenceHistory([brief])),/No defensible/);
  const stale=structuredClone(brief);
  stale.articles[0].publishedAt="2020-01-01";
  assert.throws(()=>plan(stale),/Out-of-window/);
});
test("changing the title or adding a fresh URL cannot recycle the same editorial finding",()=>{
  const d=structuredClone(brief);
  d.agenda!.candidates.length=1;
  d.agenda!.candidates[0].title="新标题";
  d.articles[0].url="https://example.org/new-release";
  assert.equal(plan(d,[brief]).action,"hold");
  d.agenda!.candidates[0].judgments.learning[1]="新测试发现重算总价时，优惠券失效会改变供应商排名。";
  assert.equal(plan(d,[brief]).action,"brief");
});
test("a high score alone cannot designate a feature",()=>{
  assert.equal(plan(feature).action,"feature");
  assert.equal(plan(brief,[feature]).action,"brief");
  const d=structuredClone(feature);
  delete d.agenda!.candidates[0].depth;
  assert.equal(plan(d).action,"brief");
  assert.throws(()=>checkLead(d,d.reading),/format/);
  const bad=structuredClone(feature);
  bad.reading!.technology!.examples.pop();
  assert.throws(()=>checkLead(bad,bad.reading),/implementations/);
});
test("a brief can use two cited sources and three sections, with the same core checks",()=>{
  const d=structuredClone(brief);
  delete d.publication!.illustration;
  delete d.publication!.approaches;
  delete d.publication!.background;
  d.articles=d.articles.slice(0,2);
  d.agenda!.candidates.length=1;
  d.agenda!.candidates[0].refs=["ui","sheet"];
  d.core.points=d.core.points.slice(0,2);
  d.core.points[1].sourceIds=["sheet"];
  const section=d.topics[0].sections;
  section.splice(2,1);
  for (const s of section) s.sourceIds=["ui","sheet"];
  checkLead(d,undefined);
  const compile=()=>compileCopy(d,d.date,new Date(d.cutoff!));
  assert.equal(compile().coverage!.published,2);
  d.core.highlights=["正文里没有这个高亮"];
  assert.throws(compile,/Highlights/);
  d.core.highlights=brief.core.highlights;
  section[2].body="";
  assert.throws(compile);
});
test("comparison briefs match each approach to a primary source or dated background",()=>{
  const issue=compileCopy(brief,brief.date,new Date(brief.cutoff!));
  const rows=issue.publication!.approaches!;
  assert.equal(rows.length,3);
  assert.deepEqual(buildLibrary([issue],{})[0].approaches,rows);
  const tampered=structuredClone(issue);
  tampered.publication!.approaches![1].url="https://example.com/not-cited";
  assert.throws(()=>buildLibrary([tampered],{}),/comparison evidence/);
  assert.throws(()=>verifyPublication({...issue.publication!,approaches:rows.slice(0,1)}),/comparison rows/);
  const older=structuredClone(issue);
  older.publication!.approaches!.shift();
  assert.throws(()=>buildLibrary([older],{}),/comparison evidence/);
});
test("illustrated briefs require a short explanation for every row and allow a text-only fallback",()=>{
  const meta=structuredClone(brief.publication!);
  delete meta.approaches![0].example;
  assert.throws(()=>verifyPublication(meta),/comparison illustration/);
  delete meta.illustration;
  assert.doesNotThrow(()=>verifyPublication(meta));
});
test("catalogue preserves shared threads and never promotes an issue based on recency",()=>{
  const issues=[feature,brief].map(d=>compileCopy(d,d.date,new Date(d.cutoff!)));
  const lib=buildLibrary(issues,{});
  assert.equal(lib[0].format,"brief");
  assert.deepEqual(recommend(lib,lib[0]),[lib[1]]);
  assert.deepEqual(recommend(lib,lib[1]),[]);
  const track=threads(lib,lib[0]).find(([key])=>key==="人机协作")!;
  assert.deepEqual(track[1].map(t=>t.issue.date),[brief.date,feature.date]);
  assert.throws(()=>verifyPublication({...lib[0],format:"brief",connections:[]}));
});
test("technical originals get discovery room without a company priority bonus",()=>{
  const cutoff=brief.cutoff!;
  const items=["GLM 后训练技术报告","小团队开源模型的训练方法","AI 模型发布"].map((title,i)=>({
    title,link:"https://lab"+i+".example/report",source:"研究团队",contentSnippet:"",
    pubDate:cutoff,kind:"primary" as const,category:"industry" as const
  }));
  const scan=selectEvidence(items,cutoff,{previous:new Set(),openQuestions:[],modelChanges:[]});
  assert.ok(scan.selected.some(s=>s.title.startsWith("GLM")));
  assert.ok(scan.selected.some(s=>s.title.startsWith("小团队")));
});

test("different publishers relaying the same release do not independently confirm it",()=>{
  const d=structuredClone(brief);
  d.agenda!.candidates.length=1;
  d.agenda!.candidates[0].refs=["ui","sheet"];
  const [original,report]=d.articles;
  report.originUrl=original.url+"?utm_source=media";
  const result=plan(d);
  assert.equal(result.action,"hold");
  assert.match(result.reason,/同源/);
  assert.equal(result.ranked[0].refs[1].fresh,false);
  delete report.originUrl;
  assert.equal(plan(d).action,"brief");
  report.originUrl="javascript:alert(1)";
  assert.throws(()=>plan(d),/Invalid source origin/);
});

test("a new relay cannot make old originals fresh or be the technical anchor",()=>{
  const d=structuredClone(brief);
  d.agenda!.candidates.length=1;
  d.agenda!.candidates[0].refs=["ui","sheet"];
  const [original,report]=d.articles;
  original.publishedAt="2026-12-16";
  report.originUrl="https://research.example/old-report";
  assert.match(plan(d).reason,/72/);
  assert.ok(evidenceHistory([d]).has(report.originUrl));
  original.originUrl="https://another.example/press";
  assert.match(plan(d).reason,/缺一手材料/);
});

test("reading shortcuts prefer features and explain curated backlist choices",()=>{
  const entries=buildLibrary([feature,brief].map(d=>compileCopy(d,d.date,new Date(d.cutoff!))),{});
  const [current,star]=entries;
  const related={...current,date:"2026-12-17",recommendation:"用一段实例讲清用户确认的时机。"};
  const other={...related,date:"2026-12-18",connections:[]};
  const unmarked={...related,date:"2026-12-19",recommendation:undefined};
  assert.deepEqual(recommend([unmarked,other,star,related,current],current),[star,related,other]);
});
test("technical background cannot provide current evidence or attach to the wrong section",()=>{
  const d=compileCopy(brief,brief.date,new Date(brief.cutoff!));
  const doc=d.publication!.background![0];
  assert.ok(!d.topics![0].sources.some(s=>s.url===doc.url));
  assert.equal(buildLibrary([d],{})[0].background![0].source,doc.source);
  for (const patch of [{heading:"不存在的段落"},{date:brief.date},{url:"javascript:alert(1)"}]){
    const invalid=structuredClone(d);
    Object.assign(invalid.publication!.background![0],patch);
    assert.throws(()=>buildLibrary([invalid],{}),/background/);
  }
});
