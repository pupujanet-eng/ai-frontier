import type {DailyDigest} from "@/types";
import {editionItems} from "@/lib/edition-display";

type Props={digest:DailyDigest};

export function References({digest,ids,notes=false}:Props & {ids:string[];notes?:boolean}) {
  const articles=new Map(editionItems(digest).map(a=>[a.id,a]));
  const evidence=digest.publication!.evidence!;
  return <div className={notes?"source-notes":"inline-sources"}>{[...new Set(ids)].map(id=>{
    const item=articles.get(id)!, proof=evidence[id];
    return <span key={id}>
      <a className="source" href={item.url} target="_blank" rel="noreferrer">{item.source} · {proof.role} ↗</a>
      {proof.origin && <a className="source" href={proof.origin} target="_blank" rel="noreferrer">技术原文 ↗</a>}
      {notes && <small>{proof.note}</small>}
    </span>;
  })}</div>;
}

export function NewsDesk({digest}:Props){
  const pub=digest.publication!, front=pub.front!;
  const articles=new Map(editionItems(digest).map(a=>[a.id,a]));
  return <section id="headlines" className="news-desk" aria-label="今日速览">
    <div className="eyebrow">今日速览 <span> / </span> {front.length} 项进展
      <small>展开看细节与出处</small></div>
    {front.map((e,i)=>{
      const item=articles.get(e.ids[0])!;
      return <details id={"news-"+item.id} className="news-row" key={item.id}>
        <summary><span className="row-index">{String(i+1).padStart(2,"0")}</span>
          <span className="row-label">{e.label}</span>
          <b>{item.titleZh}</b><span className="availability">{e.news!.status}</span></summary>
        <div className="row-detail"><p>{item.summaryZh}</p>
          <time dateTime={item.publishedAt}>{item.publishedAt?.slice(0,10).replaceAll("-"," / ")}</time>
          <References digest={digest} ids={e.ids} notes/>
        </div>
      </details>;
    })}
  </section>;
}

export function MarketNote({digest}:Props){
  const market=digest.publication?.market;
  if(!market)return null;
  return <section className="market-note" id="market-note">
    <div className="eyebrow">市场观察</div>
    <div><p>{market.fact}</p><p className="market-limit"><strong>还需核实</strong>{market.limit}</p>
      <References digest={digest} ids={[market.ref]}/></div>
  </section>;
}
