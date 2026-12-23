import type {DailyDigest} from "@/types";
import {NewsDesk,References,MarketNote} from "./NewsDesk";
import {editionItems} from "@/lib/edition-display";
import {emphasisParts} from "@/lib/core-insight";
import {MetricFigure} from "./MetricFigure";

export function FrontPage({digest}:{digest:DailyDigest}){
  const pub=digest.publication!, lead=pub.front![0], voice=pub.voice;
  const core=digest.coreInsight!, topic=digest.topics![0];
  const items=new Map(editionItems(digest).map(a=>[a.id,a]));
  const links=(ids:string[]) => <References digest={digest} ids={ids}/>;
  const linked=new Set([...topic.sections.flatMap(s=>s.sourceIds),...core.points.flatMap(p=>p.sourceIds)]);
  const context=lead.ids.filter(id=>!linked.has(id));
  return <>
    <NewsDesk digest={digest}/>
    <header id="insight" className="dispatch briefing">
      <div><div className="eyebrow">本期洞见 <span>·</span> {pub.subject ?? lead.label}</div>
        <h1>{pub.coverTitle??pub.title}</h1>
        <p className="lead">{emphasisParts(core.takeaway,core.highlights).map((p,i)=>p.highlighted?<mark key={i}>{p.text}</mark>:p.text)}</p>

      </div>

      <div className="findings">{core.points.map(p=><article key={p.title}>
        <h3>{p.title}</h3><p>{emphasisParts(p.fact+p.meaning,p.highlights).map((s,i)=>s.highlighted?<mark key={i}>{s.text}</mark>:s.text)}</p>
        {links(p.sourceIds)}</article>)}</div>
      <p className="note"><strong>我们的判断</strong>{pub.comment}</p>
    </header>
    <MarketNote digest={digest}/>
    <section id="trend" className="report">
      <div className="eyebrow">技术深读</div>
      <h2>{topic.title}</h2><p className="lead">{topic.thesis}</p>
      {pub.chart && <MetricFigure data={pub.chart}/>}
      <div className="case-list">{topic.sections.map((s,i)=><article key={s.heading}>
        <h3><span>{String(i+1).padStart(2,"0")}</span>{s.heading}</h3>
        <div><p>{s.body}</p>{links(s.sourceIds)}
          {pub.background?.filter(b=>b.heading===s.heading).map(b=><a className="source" key={b.url} href={b.url}>{b.source} · {b.date} ↗</a>)}</div>
      </article>)}</div>
      <p className="note">{core.boundary}</p>
      {pub.approaches && <details className="technical-notes">
        <summary>设计视角、技术实现与产品取舍</summary>
        <p>{topic.whyNow}</p>
        <div className="technology routes"><table aria-label="技术实现与产品取舍">
          <thead><tr><th>设计视角</th><th>技术实现</th><th>产品取舍</th></tr></thead>
          <tbody>{pub.approaches.map(r=><tr key={r.product}>
            <th scope="row">{r.product}<a href={r.url}>{r.perspective} ↗</a></th>
            <td>{r.mechanism}</td><td>{r.tradeoff}</td></tr>)}</tbody>
        </table></div>
      </details>}
      <p className="follow-up"><strong>继续追踪</strong>{topic.watchNext.join(" ")}</p>
      {context.map(id=><article className="context" key={id}>
        <h3>{items.get(id)!.titleZh}</h3><p>{items.get(id)!.summaryZh}</p>{links([id])}
      </article>)}
    </section>
    {voice && <section id="voices" className="dispatch-voice">
      <div><div className="eyebrow">前沿人物 · 观点转述</div><h3>{voice.name}</h3><div className="medium">{voice.role}</div></div>
      <div><p>{voice.summary}</p>{links([voice.source])}</div>
    </section>}

  </>;
}
