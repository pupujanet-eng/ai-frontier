import { eveningIssue } from "../src/lib/issue-time";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compileCopy, checkNewEvidence, type Copy } from "../scripts/codex-edition";
const day = "2026-12-17";
const copy = (): Copy => JSON.parse(readFileSync("data/codex/"+day+".json","utf8"));
const compile = (draft:Copy) => compileCopy(draft,day,new Date(day+"T22:00:00+08:00"));

test("source keys survive ranking and resolve to the original evidence",()=>{
  const draft=copy();
  draft.articles.reverse();
  const edition=compile(draft);
  const firstKey=draft.core.points[0].sourceIds[0];
  const id=edition.coreInsight!.points[0].sourceIds[0];
  assert.equal(edition.coreInsight!.sources.find(s=>s.id===id)?.url,draft.articles.find(s=>s.key===firstKey)?.url);
  assert.equal(edition.topics?.length,draft.topics.length);
});
test("rejects future, duplicated and misattributed articles",()=>{
  const draft=copy();
  draft.articles[0].publishedAt=day+"T23:00:00+08:00";
  assert.throws(()=>compile(draft),/stale source/);
  const duplicate=copy();
  duplicate.articles[1].url=duplicate.articles[0].url+"?utm_source=copy";
  assert.throws(()=>compile(duplicate),/Duplicate source/);
  const broken=copy();
  broken.topics[0].sections[0].sourceIds.push("unknown");
  assert.throws(()=>compile(broken),/Unknown citation/);
});
test("changing a headline cannot recycle the previous issue's evidence",()=>{
  const edition=compile(copy());
  const old=structuredClone(edition);
  old.date="2026-12-16";
  old.topics![0].title="另一篇标题";
  assert.throws(()=>checkNewEvidence(edition,[old]),/new evidence/);
  checkNewEvidence(edition,[]);
});

test("Beijing cutoff rolls over at 19:00 and remains stable after midnight",()=>{
  assert.equal(eveningIssue(new Date("2026-12-31T10:59:59Z")).date,"2026-12-31");
  const target = {date:"2027-01-01",cutoff:"2026-12-31T19:00:00+08:00"};
  assert.deepEqual(eveningIssue(new Date("2026-12-31T11:00:00Z")),target);
  assert.deepEqual(eveningIssue(new Date("2026-12-31T17:00:00Z")),target);
  assert.equal(eveningIssue(new Date("2028-02-28T11:00:00Z")).date,"2028-02-29");
});

test("a next-day edition accepts only evidence available by the previous 19:00",()=>{
  const draft=copy();
  draft.date="2026-12-18";
  draft.cutoff="2026-12-17T19:00:00+08:00";
  const now=new Date(draft.cutoff);
  assert.throws(()=>compileCopy(draft,draft.date,new Date(+now-1)),/future/);
  draft.articles[0].publishedAt=draft.cutoff;
  const result=compileCopy(draft,draft.date,now);
  assert.match(result.dateZh,/12月18日/);
  assert.equal(result.coreInsight?.date,draft.date);
  draft.articles[0].publishedAt="2026-12-17T19:00:01+08:00";
  assert.throws(()=>compileCopy(draft,draft.date,new Date("2026-12-21")),/stale source/);
  draft.cutoff="2026-12-18T19:00:00+08:00";
  assert.throws(()=>compileCopy(draft,draft.date,now),/previous evening/);
});
