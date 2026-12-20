import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { compileReading, type ReadingDraft } from "../src/lib/reading";
import { compileCopy, type Copy } from "../scripts/codex-edition";
import { modelLeads, researchDesk } from "../scripts/research-desk";
import { KNOWLEDGE_LAYERS } from "../src/lib/knowledge";

const date = "2026-12-20";
const copy: Copy = JSON.parse(readFileSync("tests/fixtures/first-review/copy.json", "utf8"));
const reading: ReadingDraft = JSON.parse(readFileSync("tests/fixtures/first-review/reading.json", "utf8"));
const cutoff = copy.cutoff!;
const compile = (patch: Partial<ReadingDraft>) => compileReading({...reading, ...patch},date,cutoff,copy.articles);

test("the editorial overlay resolves dated evidence without changing the base edition", () => {
  const base = compileCopy(copy,date,new Date(cutoff));
  const draft = compileCopy({...copy, reading},date,new Date(cutoff));
  assert.deepEqual(base.coreInsight, draft.coreInsight);
  assert.deepEqual(base.topics, draft.topics);
  assert.equal(base.reading, undefined);
  assert.equal(draft.reading?.references.twin.url,copy.articles.find(a=>a.key==="twin")?.url);
  assert.equal(draft.reading?.references.xr.source, "自变量机器人 · 发布说明");
  assert.equal(Object.keys(draft.reading!.market.layers).length, KNOWLEDGE_LAYERS.length);
});

test("the reader rejects unsupported claims and invalid comparisons", () => {
  assert.throws(()=>compile({date:"2026-12-19"}),/date mismatch/);
  assert.throws(()=>compile({voices:[]}),/voice/);
  assert.throws(()=>compile({products:[{...reading.products[0],view:" "}]}),/text/);
  assert.throws(()=>compile({cover:{...reading.cover,highlight:"missing"}}),/highlight/);
  assert.throws(()=>compile({voices:[{...reading.voices[0],ref:"unknown"}]}),/citation/);
  const market = structuredClone(reading.market);
  Reflect.deleteProperty(market.layers, "governance");
  assert.throws(()=>compile({market}),/knowledge layer/);
  const feature = structuredClone(reading.feature);
  feature.chart!.rows[0].base = 101;
  assert.throws(()=>compile({feature}),/percentage/);
  for (const patch of [{key:"twin"},{url:"javascript:void(0)"},{publishedAt:"2026-12-19T19:00:01+08:00"},{publishedAt:"2025-02-01"}]) {
    assert.throws(()=>compile({extra:[{...reading.extra![0],...patch}]}),/source/);
  }
});

test("discovery keeps model edits separate from evidence and ignores private or stale records", () => {
  const row = {id:"org/model",private:false,lastModified:cutoff};
  const leads = modelLeads([row,{...row,private:true},{...row,id:"org/../x"},{...row,id:"other/model"},
    {...row,lastModified:"2026-10-10"},{...row,lastModified:"2026-12-20"}],"org",cutoff);
  assert.deepEqual(leads,[{url:"https://huggingface.co/org/model",changedAt:cutoff}]);
  const item = {source:"example",kind:"reporting" as const,category:"chinese" as const,title:"创始人专访，新产品发布与落地部署",link:"https://example.com/",contentSnippet:"",pubDate:cutoff};
  const desk = researchDesk([item,item,{...item,link:"https://example.com/future",pubDate:"2026-12-20"}],cutoff);
  for (const list of [desk.products, desk.voices, desk.market]) assert.deepEqual(list,[item.link]);
  assert.ok(desk.queries.every(q=>q.endsWith("before:2026-12-20")));
});

test("historical explainers may inform comparisons but cannot stand in for current news",()=>{
  const current:Copy=JSON.parse(readFileSync("data/codex/"+date+".json","utf8"));
  const issue:ReadingDraft=JSON.parse(readFileSync("data/reading/"+date+".json","utf8"));
  const build=(r:ReadingDraft)=>compileReading(r,date,cutoff,current.articles);
  assert.equal(build(issue).technology?.examples.length,4);
  assert.equal(build(issue).references.agy,undefined);
  assert.throws(()=>build({...issue,cover:{...issue.cover,ref:"agy"}}),/citation/);
  const invalid=structuredClone(issue);
  invalid.background![0].date="2026-12-21";
  assert.throws(()=>build(invalid),/background/);
  invalid.background![0].date="2026-02-11";
  invalid.background![0].url="javascript:alert(1)";
  assert.throws(()=>build(invalid),/background/);
  const single=structuredClone(issue);
  single.technology!.examples=single.technology!.examples.slice(0,1);
  assert.throws(()=>build(single),/distinct/);
});
