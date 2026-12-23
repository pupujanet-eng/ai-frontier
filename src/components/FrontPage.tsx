import type {DailyDigest, DigestItem} from "@/types";
import {editionItems} from "@/lib/edition-display";
import {emphasisParts} from "@/lib/core-insight";
import {MetricFigure} from "./MetricFigure";

function Link({item}:{item:DigestItem}) {
  return <a className="source" href={item.url}>{item.source} ↗</a>;
}

export function Headlines({digest}:{digest:DailyDigest}) {
  const news=digest.publication?.front?.slice(1);
  if (!news?.length) return null;
  const items=new Map(editionItems(digest).map(a=>[a.id,a]));
  return <section id="headlines" aria-label="同期进展">
    <div className="eyebrow">同期进展</div>
    <div className="bulletins">{news.map(e=>{
      const a=items.get(e.ids[0])!;
      return <article key={a.id}>
        <div className="dateline">{e.label}<time>{a.publishedAt?.slice(5,10).replace("-"," / ")}</time></div>
        <h3>{a.titleZh}</h3><p>{a.summaryZh}</p>
        <div>{e.ids.map(id=><Link key={id} item={items.get(id)!}/>)}</div>
      </article>;
    })}</div>
  </section>;
}

export function FrontPage({digest}:{digest:DailyDigest}){
  const pub=digest.publication!, lead=pub.front![0], voice=pub.voice;
  const core=digest.coreInsight!, topic=digest.topics![0];
  const items=new Map(editionItems(digest).map(a=>[a.id,a]));
  const links=(ids:string[])=>ids.map(id=><Link key={id} item={items.get(id)!}/>);
  const linked=new Set([...topic.sections.flatMap(s=>s.sourceIds),...core.points.flatMap(p=>p.sourceIds)]);
  const context=lead.ids.filter(id=>!linked.has(id));
  return <>
    <header id="insight" className={"dispatch"+(pub.chart?" has-chart":"")}>
      <div><div className="eyebrow">前沿速报 <span>·</span> {pub.subject ?? lead.label}</div>
        <h1>{pub.coverTitle??pub.title}</h1>
        <p className="lead">{emphasisParts(core.takeaway,core.highlights).map((p,i)=>p.highlighted?<mark key={i}>{p.text}</mark>:p.text)}</p>
        <div>{links([...new Set([lead.ids[0],...core.points.flatMap(p=>p.sourceIds),...(pub.chart?[pub.chart.source]:[])])])}</div>
      </div>
      {pub.chart && <MetricFigure data={pub.chart}/>}
    </header>
    <Headlines digest={digest}/>
    <section id="trend" className="report">
      <div className="eyebrow">本期深读</div>
      <h2>{topic.title}</h2><p className="lead">{topic.thesis}</p>
      <div className="findings">{core.points.map(p=><article key={p.title}>
        <h3>{p.title}</h3><p>{emphasisParts(p.fact+p.meaning,p.highlights).map((s,i)=>s.highlighted?<mark key={i}>{s.text}</mark>:s.text)}</p>
        {links(p.sourceIds)}</article>)}</div>
      <p className="note">{core.boundary}</p>
      <details className="technical-notes">
        <summary>技术细节、实验条件与来源</summary>
        <p>{topic.whyNow}</p>
        {pub.approaches && <div className="technology routes"><table aria-label="技术实现与产品取舍">
          <thead><tr><th>设计视角</th><th>技术实现</th><th>产品取舍</th></tr></thead>
          <tbody>{pub.approaches.map(r=><tr key={r.product}>
            <th scope="row">{r.product}<a href={r.url}>{r.perspective} ↗</a></th>
            <td>{r.mechanism}</td><td>{r.tradeoff}</td></tr>)}</tbody>
        </table></div>}
        {topic.sections.map(s=><article key={s.heading}>
          <h3>{s.heading}</h3><p>{s.body}</p>{links(s.sourceIds)}
          {pub.background?.filter(b=>b.heading===s.heading).map(b=><a className="source" key={b.url} href={b.url}>{b.source} · {b.date} ↗</a>)}
        </article>)}
      </details>
      {context.map(id=><article className="context" key={id}>
        <h3>{items.get(id)!.titleZh}</h3><p>{items.get(id)!.summaryZh}</p>{links([id])}
      </article>)}
    </section>
    {voice && <section id="voices" className="dispatch-voice">
      <div><div className="eyebrow">前沿人物 · 观点转述</div><h3>{voice.name}</h3><div className="medium">{voice.role}</div></div>
      <div><p>{voice.summary}</p>{links([voice.source])}</div>
    </section>}
    <section className="desk-note"><div className="eyebrow">我们的判断</div>
      <p>{pub.comment}</p><p className="medium">继续追踪　{topic.watchNext.join(" ")}</p>
    </section>
  </>;
}
