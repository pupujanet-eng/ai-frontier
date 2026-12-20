import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import type { Copy } from "../scripts/codex-edition";
import { rankAgenda, checkLead } from "../scripts/editor";
import type { ReadingDraft } from "../src/lib/reading";
import { canonicalUrl } from "../scripts/content-utils";

const copy:Copy=JSON.parse(readFileSync("data/codex/2026-12-20.json","utf8"));
const reading:ReadingDraft=JSON.parse(readFileSync("data/reading/2026-12-20.json","utf8"));
const end=Date.parse(copy.cutoff!);
const pitches=()=>structuredClone(copy.agenda!);

test("the lead must survive reordering, score changes and editorial review",()=>{
  const agenda=pitches();
  agenda.candidates.reverse();
  const lead=checkLead({...copy,agenda},reading)[0];
  assert.equal(lead.id,agenda.selected);
  assert.ok(lead.score<=30);
  assert.equal(lead.limits.length,0);
  const first=agenda.candidates.find(p=>p.id===lead.id)!;
  first.judgments.impact[0]=1;
  assert.notEqual(rankAgenda(agenda,copy.articles,end)[0].id,lead.id);
  assert.throws(()=>checkLead({...copy,agenda},reading),/failed editorial/);
});

test("fresh evidence, primary material and source diversity outweigh a perfect score",()=>{
  for(const refs of [["zs","fle"],["sky","enterprise"],["ds","atlas"]]) {
    const agenda=pitches();
    agenda.candidates[0].refs=refs;
    assert.notEqual(rankAgenda(agenda,copy.articles,end)[0].id,agenda.selected);
  }
  const seen=new Set(copy.articles.map(s=>canonicalUrl(s.url)));
  assert.throws(()=>rankAgenda(pitches(),copy.articles,end,seen),/No defensible/);
  seen.delete(canonicalUrl(copy.articles.find(s=>s.key==="adapter")!.url));
  assert.equal(checkLead(copy,reading,seen)[0].id,copy.agenda!.selected);
});

test("allow one worthy pitch but reject unverified claims, unexplained ratings and stale renderings",()=>{
  const a=pitches();
  assert.equal(rankAgenda({...a,candidates:a.candidates.slice(0,1)},copy.articles,end)[0].id,a.selected);
  const p=a.candidates[0];
  p.refs.push("invented");
  assert.throws(()=>rankAgenda(a,copy.articles,end),/citation/);
  p.refs.pop();
  p.counter="";
  assert.throws(()=>rankAgenda(a,copy.articles,end),/Explain/);
  assert.throws(()=>checkLead(copy,{...reading,cover:{...reading.cover,lead:"old"}}),/diverges/);
  assert.throws(()=>checkLead(copy,{...reading,feature:{...reading.feature,related:[]}}),/evidence/);
  assert.throws(()=>checkLead({...copy,agenda:undefined},reading),/Missing/);
});

test("a newsworthy opinion needs a primary technical anchor to lead",()=>{
  const a=pitches();
  delete a.candidates[0].anchor;
  const ranked=rankAgenda(a,copy.articles,end);
  assert.notEqual(ranked[0].id,a.selected);
  assert.match(ranked.find(p=>p.id===a.selected)!.limits.join(" "),/技术发布/);
  assert.throws(()=>checkLead(copy,{...reading,cover:{...reading.cover,ref:"zs"}}),/release/);
  assert.throws(()=>checkLead(copy,{...reading,technology:undefined}),/release/);
});
