import type { FeedItem } from "./fetch-feeds";

// Repository changes are research leads. Neither creation nor modification
// timestamps prove when a model was announced or became publicly available.
const teams = [
  ["deepseek-ai", "深度求索"], ["moonshotai", "月之暗面"],
  ["MiniMaxAI", "MiniMax"], ["stepfun-ai", "阶跃星辰"], ["zai-org", "智谱 GLM"], ["Qwen", "通义千问"],
] as const;

export function modelLeads(data: unknown, owner: string, cutoff: string) {
  if (!Array.isArray(data)) throw Error("Invalid model index");
  const end = Date.parse(cutoff);
  return data.flatMap(row => {
    if (row?.private !== false || typeof row.id !== "string" ||
        !row.id.startsWith(owner + "/") || !/^[\w.-]+\/[\w-][\w.-]*$/.test(row.id)) return [];
    const changed = Date.parse(row.lastModified);
    if (!Number.isFinite(changed) || changed > end || changed < end - 7 * 86400000) return [];
    return [{ url: "https://huggingface.co/" + row.id, changedAt: row.lastModified }];
  });
}

export async function scanModels(cutoff: string) {
  return Promise.all(teams.map(async ([owner, team]) => {
    const url = new URL("https://huggingface.co/api/models");
    url.search = new URLSearchParams({ author: owner, sort: "lastModified", direction: "-1", limit: "12" }).toString();
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: "error" });
      if (!response.ok) throw Error("Model index unavailable");
      const leads = modelLeads(await response.json(), owner, cutoff);
      return { team, status: leads.length ? "ok" : "empty", leads };
    } catch {
      return { team, status: "error", leads: [] };
    }
  }));
}

export function researchDesk(items: FeedItem[], cutoff: string) {
  const end = Date.parse(cutoff);
  const start = new Date(end - 7 * 86400000).toISOString().slice(0,10);
  const next = new Date(end + 86400000).toISOString().slice(0,10);
  const candidates = items.filter(item => Date.parse(item.pubDate) <= end && Date.parse(item.pubDate) >= end - 7 * 86400000);
  function shortlist(pattern: RegExp, domestic = false) {
    const matches = candidates.filter(item =>
      (!domestic || item.category === "chinese") && pattern.test(item.title+" "+item.contentSnippet.slice(0,350)));
    return [...new Set(matches.map(item => item.link))];
  }
  return {
    cutoff,
    products: shortlist(/上线|发布|开源|内测|新功能|首发|公测|升级|模型卡/, true),
    voices: shortlist(/专访|问答|对话|演讲|访谈|大会|圆桌|AMA\b|interview|keynote|Q&A|podcast/i),
    market: shortlist(/交付|量产|付费|收入|接管|部署|采购|试点|事故|pilot|rollout|pricing|deployment/i),
    // Executed by the editor via web search, not automatically treated as sources.
    queries: [
      "(site:openai.com OR site:anthropic.com OR site:deepmind.google) model training framework engineering",
      "(DeepSeek OR 智谱 OR GLM OR Qwen) 训练 推理 模型发布 技术报告",
      "国内 AI 创业公司 新产品 发布 公测 API 更新日志",
      "月之暗面 OR 阶跃星辰 OR 深度求索 OR MiniMax 模型 技术报告",
      "自变量机器人 OR 星海图 OR 千寻智能 OR 灵心巧手 发布 模型 数据",
      "AI 医疗 OR 工业 OR 零售 OR 物流 客户 部署 成本 实测",
      "人工智能 创始人 研究员 圆桌 提问 演讲 现场实录",
      "site:x.com (from:karpathy OR from:drfeifei OR from:ylecun) AI",
      "AI research founder interview keynote Q&A transcript robotics agents",
    ].map(q => q + " after:" + start + " before:" + next),
  };
}
