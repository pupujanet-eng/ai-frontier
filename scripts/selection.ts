import type { FeedItem } from "./fetch-feeds";
import { canonicalUrl } from "./content-utils";

// Exact UTF-8 limits for material passed to the editor, not a billing estimate.
export const LIMITS = { scan: 6000, focus: 12000, candidates: 12, sources: 6 };
export type Context = {
  previous: Set<string>;
  openQuestions: {date:string; takeaway:string; watch:string}[];
  modelChanges: string[];
};
export type Angle = { question: string; terms: string[]; anchors?: string[] };
// A generic price, percentage or delivery announcement is weak evidence on its own.
const domain = /人工智能|模型|机器人|机械臂|算力|自动驾驶|智驾|智能体|生成式|具身|推理|多模态|深度学习|神经网络|大语言|芯片|英伟达|智能硬件|开源|仿真|\bai\b|openai|anthropic|deepmind|智谱|\bglm\b|\bllms?\b|machine learning|agent|harness|inference|robot|claude|gemini|codex|gpt|qwen|deepseek|seedance|transformer|diffusion|embedding|multimodal|neural|\bgpu/i;
const roundup = /^(早报|晚报|周报|日报|晨报|资讯汇总)|roundup|weekly digest|year in review/i;
const signals = [
  ["技术发布", /intelligent ui|generative ui|生成式界面|技术报告|开源模型|新架构|框架发布|模型发布|模型更新|预训练|后训练|强化学习|推理引擎|训练方法|pre[- ]?training|post[- ]?training|reinforcement learning|technical report|introducing|release notes|model card|inference engine|open weights|framework|how we built/i, 4],
  ["机制", /harness|scaffold|agent|推理|多模态|工具调用|长任务|编排|新架构|适配器|具身|端侧|workflow/i, 3],
  ["决策", /部署|接管|定价|成本|耗时|时延|权限|验收|失败|回滚|上线|交付|pricing|cost|latency|permission|reliability|deploy|tokens?\b/i, 4],
  ["实证", /ablation|benchmark|experiment|evaluation|对照|消融|评测|实测|实验|数据集|\d+(\.\d+)?%/i, 3],
  ["反证", /limitation|failure|trade.off|regression|失败|局限|代价|退化|反例|争议/i, 2],
  ["产品", /发布|上线|开源|公测|introducing|released?|launch/i, 1],
  ["人物", /问答|演讲|专访|访谈|keynote|interview|Q&A/i, 1],
] as const;

export function selectEvidence(items: FeedItem[], cutoff: string, context: Context, angle?: Angle) {
  const end = Date.parse(cutoff);
  const terms = [...new Set(angle?.terms.map(t => t.trim().toLowerCase()).filter(Boolean))];
  const anchors = [...new Set(angle?.anchors?.map(t=>t.trim().toLowerCase()).filter(Boolean))];
  if (!Number.isFinite(end) || (angle && (!angle.question.trim() || angle.question.length > 180 || (!terms.length && !anchors.length))))
    throw Error("Provide a decision question and specific search terms");
  const ranked = items.flatMap(item => {
    const age = end - Date.parse(item.pubDate);
    const url = canonicalUrl(item.link);
    if (!url || !(age >= 0 && age <= 7 * 86400000)) return [];
    const covered = context.previous.has(url);
    const title = item.title.replace(/\s+/g," ").trim();
    const body = item.contentSnippet.replace(/\s+/g," ").trim();
    const haystack = (title + " " + body).toLowerCase();
    const evidence = title + " " + body.slice(0,500);
    if (!angle && !domain.test(evidence) && item.category !== "research") return [];
    // An explicit topic anchor must occur in the title or opening, not a
    // passing reference in a long roundup. Extra terms refine the ranking.
    const relevant=anchors.filter(term=>evidence.toLowerCase().includes(term));
    if (anchors.length && !relevant.length) return [];
    const hits = [...new Set([...relevant,...terms.filter(term=>haystack.includes(term))])];
    if (angle && (!hits.length || (covered && !hits.some(t=>evidence.toLowerCase().includes(t))))) return [];
    const matches = signals.filter(([,test]) => test.test(evidence));
    const reasons: string[] = matches.map(([name])=>name);
    const primary = item.kind === "primary";
    if (primary) reasons.push("一手");
    if (covered) reasons.push("往期已引");
    const inTitle = hits.some(t=>title.toLowerCase().includes(t));
    const relevance = (domain.test(title) ? 2 : 0) - (roundup.test(title) ? 6 : 0);
    // Prefer a primary engineering write-up over a launch headline that
    // happens to match many general keywords.
    const methods = primary && /how we built|technical report|post[- ]?training|pre[- ]?training|技术报告|训练方案|消融实验/i.test(title);
    const score = relevance + (methods ? 4 : 0) + matches.reduce((s,[,,weight]) => s+weight,0) + (primary ? 3 : 0) +
      (age <= 72*3600000 ? 2 : 0) + (inTitle ? 8 : 0) + hits.length * 3 - (covered ? 4 : 0);
    const offset = angle ? Math.max(0,body.toLowerCase().indexOf(hits[0])-100) : 0;
    return [{title, url, reasons, score, item, covered, preview:body.slice(offset,offset+(angle ? 620 : 74))}];
  }).sort((a,b)=>b.score-a.score || b.item.pubDate.localeCompare(a.item.pubDate) || a.url.localeCompare(b.url));
  const seen = new Set<string>();
  const perHost = new Map<string,number>();
  const selected: {title:string;source:string;url:string;date:string;signals:string[];excerpt:string}[] = [];
  const result = {
    anchors: anchors.length ? anchors : undefined,
    question: angle?.question,
    followUp: angle ? undefined : context.openQuestions.slice(0,3).map(q=>({
      date:q.date, takeaway:q.takeaway.slice(0,70), watch:q.watch.slice(0,44)
    })),
    modelChanges: angle ? undefined : context.modelChanges.slice(0,6).map(s=>s.slice(0,110)),
    selected
  };
  const max = angle ? LIMITS.sources : LIMITS.candidates;
  const bytes = angle ? LIMITS.focus : LIMITS.scan;
  if (Buffer.byteLength(JSON.stringify(result)) > bytes) throw Error("Oversized research context");
  function add(entry: typeof ranked[number]) {
    const {title, url, item, reasons, preview} = entry;
    const key = title.toLowerCase().replace(/[\s\p{P}]/gu,"");
    const host = new URL(url).hostname.replace(/^www\./,"");
    if (seen.has(key) || seen.has(url) || (perHost.get(host) ?? 0) >= 2 || selected.length>=max) return;
    selected.push({ title:title.slice(0,145), source:item.source,url,date:item.pubDate.slice(0,10),signals:reasons,excerpt:preview });
    if (Buffer.byteLength(JSON.stringify(result)) > bytes) { selected.pop(); return; }
    seen.add(key); seen.add(url);
    perHost.set(host,1+(perHost.get(host) ?? 0));
  }
  // One exploration slot per beat. The focused pass keeps only relevant sources.
  if (!angle) {
    // Reserve discovery space for technical originals regardless of lab size.
    ranked.filter(e=>!e.covered && e.item.kind==="primary" && e.reasons.includes("技术发布"))
      .slice(0,2).forEach(add);
    for (const category of ["chinese","research","thought-leader","industry"]) {
      const before=selected.length;
      for (const entry of ranked) {
        if (entry.item.category!==category || entry.covered || entry.score<6 || !entry.reasons.length) continue;
        add(entry);
        if (selected.length>before) break;
      }
    }
  } else {
    const bestNew = ranked.find(e=>!e.covered);
    if (bestNew) add(bestNew);
    const prior = ranked.find(e=>e.covered);
    if (prior) add(prior);
    const counter = ranked.find(e=>!e.covered && e.reasons.includes("反证"));
    if (counter) add(counter);
  }
  // Past citations may explain a new finding, but must not crowd out new candidates.
  ranked.filter(e=>!e.covered && (angle || e.score>=5)).forEach(add);
  selected.sort((a,b)=>ranked.findIndex(e=>e.url===a.url)-ranked.findIndex(e=>e.url===b.url));
  return result;
}
