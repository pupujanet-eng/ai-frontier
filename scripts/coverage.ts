import type {Desk,News} from "./desk";
import type { FeedItem } from "./fetch-feeds";
import { canonicalUrl, sourceId } from "./content-utils";

// A review queue of titles. Never use the relevance score or per-host cap here.
const release=/introducing |new model|model card|release[sd]? |launch(es|ed)? |unveil|发布|开源|首款|首发|上线|公测|新一代|全新|新模型|升级|实测/i;
const tech=/模型|芯片|机器人|推理|具身|智能体|算力|自动驾驶|框架|端侧|robotaxi|video model|agent|inference|gpu|chip|benchmark|LLM|model|ai\b|AI|transformer|physics/i;
const named=/\b(?:GPT|Opus|Sonnet|Gemini|Kimi|LFM|DeepSeek|GLM|Qwen|MiniMax|Llama)[\s‑–-]*(?:[A-Z]?\d|[A-Z][a-z]{2,})/;
export function releaseQueue(items:FeedItem[], cutoff:string, previous:Set<string>) {
  const seen=new Set<string>();
  return items.flatMap(item=>{
    const age=Date.parse(cutoff)-Date.parse(item.pubDate);
    const url=canonicalUrl(item.link);
    if (!(age>=0 && age<=48*3600000) || !url || seen.has(url) || previous.has(url)) return [];
    const text=item.title+" "+item.contentSnippet.slice(0,180);
    if (!(item.kind==="primary" && (release.test(item.title)||named.test(text)) ||
      release.test(item.title) && tech.test(text) || named.test(item.title))) return [];
    seen.add(url);
    return [{id:sourceId(url),source:item.source,title:item.title.slice(0,88),url}];
  }).sort((a,b)=>a.url.localeCompare(b.url));
}
export type Review = {
  events:{name:string; label:string; ref:string; also?:string[]; news?:News}[];
  desk?:Desk;
  skipped:Record<string,string>;
  checks:string[];
  shortfall?:string;
};
export function verifyReview(review:Review, articles:{key:string;url:string;originUrl?:string}[],
  queue:{id:string;url:string}[], publish:boolean) {
  if (!review || !Array.isArray(review.events) || !Array.isArray(review.checks) || !review.skipped)
    throw Error("Missing release review");
  if(new Set(review.events.map(e=>e.name.trim().toLowerCase())).size!==review.events.length ||
     review.events.some(e=>!e.name.trim()||!e.label.trim()))throw Error("Group duplicate release names");
  const byKey=new Map(articles.map(a=>[a.key,a]));
  const used=new Set<string>(), origins=new Set<string>();
  for(const event of review.events) {
    const first=byKey.get(event.ref);
    const origin=first && canonicalUrl(first.originUrl??first.url);
    if(!origin || origins.has(origin)) throw Error("Duplicate or missing event");
    origins.add(origin);
    for (const ref of [event.ref,...event.also??[]]){
      const article=byKey.get(ref);
      const url=article && canonicalUrl(article.url);
      if(!url || used.has(url)) throw Error("Unmatched or repeated review source: "+ref);
      used.add(url);
    }
  }
  if (review.events.length>6 || (publish && (!review.events.length ||
      (review.events.length<3 && (review.shortfall?.trim().length??0)<12))))
    throw Error("Explain a sparse front page or group related releases");
  for(const row of queue) if(!used.has(canonicalUrl(row.url)) && !(review.skipped[row.id]?.trim().length>=8))
    throw Error("Unreviewed release: "+row.id+" "+row.url);
}
