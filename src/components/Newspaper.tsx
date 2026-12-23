import {MarketNote,NewsDesk} from "./NewsDesk";
import {FrontPage} from "./FrontPage";
import { readFile } from "node:fs/promises";
import { displayDigest, editionItems } from "@/lib/edition-display";
import { emphasisParts } from "@/lib/core-insight";
import { canonicalUrl } from "@/lib/source-url";
import { KNOWLEDGE_LAYERS } from "@/lib/knowledge";
import type { Reading } from "@/lib/reading";
import type { DailyDigest } from "@/types";
import { PointerArt } from "./PointerArt";
import { DatePicker, Shelf, Format, Atlas, issueLink } from "./Library";
import { PriceExample } from "./PriceExample";
import { BriefArt } from "./BriefArt";
import { recommend, type Entry } from "@/lib/library";
import { CoverArt } from "./CoverArt";

export async function issueDates(): Promise<string[]> {
  return JSON.parse(await readFile("public/editions/index.json", "utf8"));
}

function Highlight({ text, phrases }: { text: string; phrases: string[] }) {
  return emphasisParts(text, phrases).map((part, index) =>
    part.highlighted ? <mark className={part.text.length <= 12 ? "short" : undefined} key={index}>{part.text}</mark> : part.text);
}

function Section({ id, number, name, title, children }: {
  id: string; number: string; name: string; title: string; children: React.ReactNode;
}) {
  return <section id={id}>
    <div className="eyebrow"><span>{number}</span>{name}</div>
    <h2>{title}</h2>{children}
  </section>;
}

function Story({ issue,digest }: { issue: Reading;digest:DailyDigest }) {
  const { cover, feature, products, market, voices, references, technology } = issue;
  const docs = new Map(issue.background?.map(d=>[d.key,d]));
  const chart = feature.chart;
  function source(key: string, label?: string) {
    const item = docs.get(key) ?? references[key];
    return <a className="source" href={item.url} title={item.source} target="_blank" rel="noreferrer">
      {label ?? item.source} ↗</a>;
  }
  return <>
    {digest.publication?.front && <NewsDesk digest={digest}/>}
    <header className="cover" id="insight">
      <div>
        <div className="eyebrow">★ 精品专题 <span>·</span> {cover.subject}</div>
        <h1>{cover.title}</h1>
        <p className="lead"><Highlight text={cover.lead} phrases={[cover.highlight]}/></p>
        {source(cover.ref)}
      </div>
      {cover.art === "arm" && <CoverArt/>}
      {cover.art === "pointer" && <PointerArt/>}
    </header>
    <MarketNote digest={digest}/>
    <Section id="trend" number="01" name="趋势专题" title={feature.title}>
      <div className={chart || feature.comparison ? "evidence" : ""}>
        <div>
          <p>{feature.intro}</p>
          <p>{feature.mechanism}</p>
          {!chart && source(feature.ref)}
          {feature.related?.map(key=><span key={key}>{source(key)}</span>)}
        </div>
        {feature.comparison && <figure className="choices">
          <figcaption>{feature.comparison.label}</figcaption>
          {feature.comparison.items.map(([name,body])=><p key={name}><strong>{name}</strong>{body}</p>)}
        </figure>}
        {chart && <figure>
          <figcaption>{chart.caption}</figcaption>
          <div className="legend"><span>{chart.base}</span><span>{chart.variant}</span></div>
          {chart.rows.map(row => <div className="comparison" key={row.label}>
            <span>{row.label}</span>
            {[row.base, row.variant].map((value,i) => <div className="bar" key={i}>
              <i style={{width: value+"%"}}/><b>{value}%</b>
            </div>)}
          </div>)}
          {source(feature.ref, chart.note)}
        </figure>}
      </div>
      <p className="note"><strong>证据边界</strong>{feature.limit}</p>
      {technology && <article className="technology">
        <h2>{technology.question}</h2>
        <p className="lead">{technology.definition}</p>
        {technology.problem.split("\n\n").map((text,i)=><p key={i}>{text}</p>)}
        <h3>{technology.comparisonTitle}</h3>
        <table>
          <thead><tr><th>产品与资料</th><th>公开的实现方式</th><th>产品团队还要决定什么</th></tr></thead>
          <tbody>{technology.examples.map(e=><tr key={e.product}>
            <th scope="row">{e.product}{source(e.ref,docs.get(e.ref)?.date ?? "技术文档")}</th>
            <td>{e.mechanism}</td><td>{e.consequence}</td>
          </tr>)}</tbody>
        </table>
        <p><strong>研究对照</strong>{technology.evidence.text} {source(technology.evidence.ref)}</p>
        <p><strong>趋势判断</strong>{technology.forecast}</p>
      </article>}
    </Section>
    <Section id="products" number="02" name="国内产品" title={issue.productTitle}>
      {products.map(item => <article key={item.ref} className="spread">
        <div className="identity">
          <h3>{item.team}</h3><div>{item.product}</div>{source(item.ref, references[item.ref].source.split(" · ").at(-1))}
        </div>
        <div>
          <h3>{item.title}</h3><p>{item.fact}</p>
          <p><strong>我们的点评</strong>{item.view}</p>
          <p className="question"><strong>值得想想</strong>{item.question}</p>
        </div>
      </article>)}
    </Section>
    <Section id="market" number="03" name="AI 知识图谱  /  市场与现场" title={market.title}>
      <p><strong>市场假设</strong>{market.hypothesis}</p>
      <ol className="layers">
        {KNOWLEDGE_LAYERS.map(layer => {
          const step = market.layers[layer.id];
          return <li key={layer.id}>
            <b>{layer.label}</b><span>{step.text}</span>
            {source(step.ref, "背景")}
          </li>;
        })}
      </ol>
      <p className="note"><strong>现场验证</strong>{market.test}</p>
    </Section>
    <Section id="voices" number="04" name="人物观点" title={issue.voiceTitle}>
      {voices.map(voice => <article className="spread" key={voice.name}>
        <div className="identity">
          <h3>{voice.name}</h3><div>{voice.role}</div>{source(voice.ref)}
        </div>
        <div>
          <div className="medium">{voice.medium} · 观点转述</div>
          <h3>{voice.topic}</h3>
          <p>{voice.answer}</p>
          <p className="question"><strong>给从业者</strong>{voice.prompt}</p>
        </div>
      </article>)}
      <aside><div className="eyebrow">继续追问</div>{issue.closing}</aside>
    </Section>
  </>;
}

// Previous issues remain readable without manufacturing new analyses or quotes.
function Classic({ digest,entry }: { digest: DailyDigest;entry:Entry }) {
  const core = digest.coreInsight!;
  const brief=entry.format==="brief";
  const rows=brief ? entry.approaches : undefined;
  const illustrated=rows && entry.illustration==="order-pricing";
  const comparisonSection=rows && digest.topics?.[0]?.sections.find(s=>s.kind==="analysis");
  const inTable=(url:string)=>rows?.some(row=>canonicalUrl(row.url)===canonicalUrl(url));
  const points=<div id={brief?"points":"insight"} className={brief?"signals"+(core.points.length===2?" pair":""):"classic"}>
      {brief ? <div className="eyebrow">{rows?"产品判断":"本期要点"}</div> : <>
        <div className="eyebrow">本期洞见</div>
        <h1><Highlight text={core.takeaway} phrases={core.highlights}/></h1>
      </>}
      {core.points.map(p => <article key={p.title}>
        <h3>{p.title}</h3>
        <p><Highlight text={p.fact+p.meaning} phrases={p.highlights}/></p>
        <p className="question"><strong>验证</strong><Highlight text={p.watch} phrases={p.highlights}/></p>
        <div>{core.sources.filter(s => p.sourceIds.includes(s.id)).map(s =>
          <a className="source" key={s.id} href={s.url}>{s.source} ↗</a>)}</div>
      </article>)}
      <p className="note">{core.boundary}</p>
    </div>;
  return <>
    {brief && <header id="insight" className="cover">
      <div><div className="eyebrow"><Format entry={entry}/><span>·</span> {entry.subject ?? "本期洞见"}</div>
        <h1>{entry.coverTitle ?? entry.title}</h1>
        <p className="lead"><Highlight text={core.takeaway} phrases={core.highlights}/></p>
        {!rows && <div>{core.sources.slice(0,2).map(s=><a className="source" href={s.url} key={s.id}>{s.source} ↗</a>)}</div>}
      </div><BriefArt/>
    </header>}
    {rows ? <div className={"signals approaches"+(rows.length===2?" pair":"")}>
      <div className="eyebrow">设计视角</div>
      {rows.map(row=>{
        const doc=entry.background?.find(b=>canonicalUrl(b.url)===canonicalUrl(row.url));
        return <article key={row.product}>
          <div className="medium">{row.product}</div>
          <h3>{row.perspective}</h3><p>{row.goal}</p>
          <a className="source" href={row.url}>{doc?"背景资料 · "+doc.date:"本期技术原文"} ↗</a>
        </article>;
      })}
    </div> : points}
    <section id="trend"><div className="eyebrow">{brief?"趋势观察":"趋势专题"}</div>
      {digest.topics?.map((t,i) => {
        const content=<>
          <p>{t.whyNow}</p>
          {t.sections.map(s => <div key={s.heading}>
            <h3>{s.heading}</h3><p>{s.body}</p>
            {rows && s===comparisonSection && <div className="technology routes">
              <table aria-label="技术实现与产品取舍">
                <thead><tr><th>产品与协议</th><th>技术实现</th><th>产品取舍</th></tr></thead>
                <tbody>{rows.map(row=><tr key={row.product}>
                  <th scope="row">{row.product}<a className="source" href={row.url}>技术原文 ↗</a></th>
                  <td>{row.mechanism}</td><td>{row.tradeoff}</td>
                </tr>)}</tbody>
              </table>
            </div>}
            {t===digest.topics?.[0] && entry.background?.filter(doc=>doc.heading===s.heading && !inTable(doc.url)).map(doc=>
              <a className="source" key={doc.url} href={doc.url}>{doc.source} · 背景资料 {doc.date} ↗</a>)}
            {t.sources.filter(r => s.sourceIds.includes(r.id) && !(s===comparisonSection && inTable(r.url))).map(r =>
              <a key={r.id} className="source" href={r.url}>{r.source} ↗</a>)}
          </div>)}
          <p className="note"><strong>后续观察</strong>{t.watchNext.join(" / ")}</p>
        </>;
        return <article key={t.id}>
          <h2>{t.title}</h2><p className="lead">{t.thesis}</p>
          {illustrated && i===0 ? <>
            <div className="worked-example">
              <PriceExample/>
              <ol>{rows.map(row=><li key={row.product}>
                <h3>{row.example!.action}<span>{row.product}</span></h3>
                <p>{row.example!.explanation}</p>
              </li>)}</ol>
            </div>
            <details className="technical-notes">
              <summary>技术实现、产品取舍与资料来源</summary>
              {content}
            </details>
          </> : content}
        </article>;
      })}
    </section>
    {rows && points}
  </>;
}

export async function Newspaper({date,original=false}: {date?: string;original?:boolean}) {
  const dates = await issueDates();
  const selected = date ?? dates[0];
  if (!dates.includes(selected)) throw Error("Unknown issue");
  const digest = displayDigest(JSON.parse(await readFile("public/editions/"+(original?"original-":"")+selected+".json","utf8")),selected);
  const story = digest.reading;
  // Links in the analytical layers give context only. Keep their news briefs
  // unless the article has already been covered in the main text.
  const covered = story ? [story.cover.ref, story.feature.ref, ...(story.feature.related ?? []),
    ...story.products.map(p=>p.ref), ...story.voices.map(v=>v.ref)] : [];
  const used = new Set(covered.flatMap(key=>story?.references[key] ? [canonicalUrl(story.references[key].url)] : []));
  const front=original ? undefined : digest.publication?.front;
  const visible=new Set(front?.flatMap(e=>e.ids));
  if(front && !story){
    if(digest.publication?.voice) visible.add(digest.publication.voice.source);
    for(const s of digest.topics![0].sources)visible.add(s.id);
  }
  const briefs = editionItems(digest).filter(item => !visible.has(item.id) && !used.has(canonicalUrl(item.url)));
  const entries:Entry[]=JSON.parse(await readFile("public/editions/library.json","utf8"));
  const active=entries.find(e=>e.date===selected);
  if (!active || (original && !active.originalTitle)) throw Error("Missing library entry");
  const current:Entry=original ? {...active,format:"archive",connections:[]} : active;
  const props={current,entries};
  const latest=entries[0];
  const pick=recommend(entries,current)[0];
  return <main id="top">
    <div className="mast">
      <a className="brand" href={issueLink(latest)} aria-label="AI Frontier 最新一期"><i/>AI Frontier<small>前沿速报</small></a>
      <DatePicker {...props}/>
    </div>
    <nav aria-label="刊内目录">
      {front && <a href="#headlines">速览</a>}
      <a href="#insight"><span>本期</span>洞见</a>
      {front && digest.publication?.market && <a href="#market-note">市场</a>}
      <a href="#trend">{front?"深读":<><span>趋势</span>{current.format==="brief"?"观察":"专题"}</>}</a>
      {front && (story || digest.publication?.voice) && <a href="#voices">人物</a>}
      {story && !front && <><a href="#products"><span>国内</span>产品</a><a href="#market">市场<span>现场</span></a><a href="#voices">人物<span>观点</span></a></>}
      {!original && <a href="#atlas"><span>知识</span>图谱</a>}
      <button className="past" popoverTarget="issues" aria-label="值得一读，查看推荐和全部往期">
        <span aria-hidden="true">★</span> 值得一读 <span aria-hidden="true">⌄</span>
      </button>
    </nav>
    {original && current.originalTitle && <div className="version-link">
      <a href={issueLink(active)}>原刊存档 · 返回当前版本 →</a>
    </div>}
    {digest.editionNote && <p className="note">{digest.editionNote}</p>}
    {story ? <Story issue={story} digest={digest}/> : front ? <FrontPage digest={digest}/> : <Classic digest={digest} entry={current}/>}
    {pick && <a className="related" href={issueLink(pick)}>
      <span className="eyebrow">★ 推荐阅读</span><b>{pick.title}</b><span>→</span>
    </a>}
    {!original && <Atlas {...props}/>}
    {briefs.length > 0 && <section id="briefs">
      <details open={current.format!=="brief"}><summary className="eyebrow">延伸阅读 · {briefs.length} 篇</summary>
      {briefs.map(item => <article className="brief" key={item.id}>
        <a className="source" href={item.url}>{item.source} ↗</a>
        <div><h3>{item.titleZh}</h3><p>{item.summaryZh}</p></div>
      </article>)}</details>
    </section>}
    <footer id="archive">
      <div className="end"><b>期刊目录</b><a href="#top">回到开头 ↑</a></div>
      <Shelf {...props}/>
      <div className="medium">AI Frontier · 前沿速报 {digest.cutoff && " / 截稿于 "+digest.cutoff.slice(0,10)+" 19:00 北京时间"}</div>
    </footer>
  </main>;
}
