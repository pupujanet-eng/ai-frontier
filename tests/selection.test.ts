import test from "node:test";
import assert from "node:assert/strict";
import { LIMITS, selectEvidence } from "../scripts/selection";
import type { FeedItem } from "../scripts/fetch-feeds";

const cutoff = "2026-12-19T19:00:00+08:00";
const item = (n:number, title:string): FeedItem => ({
  title, kind:"reporting", source:"测试", pubDate:cutoff,
  link:"https://source"+n+".example/story",category:"chinese",contentSnippet:""
});
const previous=item(1,"机器人抓取对照实验");
const context={previous:new Set([previous.link]),openQuestions:[{date:"2026-12-19",takeaway:"换灯可能影响机器人",watch:"接管次数"}],modelChanges:[]};
const angle={question:"哪些条件改变机器人的部署成本？",terms:["机器人"]};

test("a topic may continue with new evidence, while prior citations keep their status",()=>{
  const update=item(2,"机器人实际部署成本对照实验");
  const counter=item(3,"机器人试点失败的局限");
  const items=[previous,update,counter,item(4,"新车量产交付成本降了 30%")];
  const scan=selectEvidence(items,cutoff,context);
  assert.deepEqual(scan.followUp,context.openQuestions);
  assert.deepEqual(scan.selected.map(i=>i.url),[update.link,counter.link]);
  const focus=selectEvidence(items,cutoff,context,angle);
  assert.ok(focus.selected.some(i=>i.url===previous.link && i.signals.includes("往期已引")));
  assert.ok(focus.selected.some(i=>i.url===counter.link && i.signals.includes("反证")));
  assert.equal(focus.selected.length,3);
  assert.equal(selectEvidence([previous],cutoff,context).selected.length,0);
});

test("discovery and focused evidence are byte bounded, canonical and cutoff aware",()=>{
  const items=Array.from({length:80},(_,n)=>({...item(10+n,"机器人测试 "+n),contentSnippet:"部署对照实验".repeat(1000)}));
  const first=items[0];
  const duplicate={...first,link:first.link+"?utm_source=again"};
  const future={...item(99,"机器人新模型发布失败"),pubDate:"2026-12-19T19:00:01+08:00"};
  for (const pass of [undefined,angle]) {
    const brief=selectEvidence([first,duplicate,future,...items],cutoff,context,pass);
    assert.ok(Buffer.byteLength(JSON.stringify(brief)) <= (pass ? LIMITS.focus : LIMITS.scan));
    assert.ok(brief.selected.length>1 && brief.selected.length<=(pass?LIMITS.sources:LIMITS.candidates));
    assert.equal(new Set(brief.selected.map(i=>i.url)).size,brief.selected.length);
    assert.ok(!brief.selected.some(i=>i.url===future.link));
  }
});

test("focus can require a named topic while keeping independent implementations",()=>{
  const items=[item(10,"生成式界面与交互"),item(11,"MiniMax 新评测"),item(12,"泛谈交互"),
    {...item(13,"用户体验周报"),contentSnippet:"普通内容".repeat(150)+"MiniMax"}];
  const result=selectEvidence(items,cutoff,context,{question:"谁提供了实测？",terms:["交互"],anchors:["minimax","生成式界面"]});
  assert.deepEqual(result.selected.map(s=>s.url).sort(),[items[0].link,items[1].link]);
  assert.equal(selectEvidence(items,cutoff,context,{...angle,anchors:["Skydive"]}).selected.length,0);
});
