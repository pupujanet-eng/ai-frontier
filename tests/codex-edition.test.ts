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
