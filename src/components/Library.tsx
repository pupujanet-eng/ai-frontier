import { KNOWLEDGE_LAYERS } from "@/lib/knowledge";
import { labels, recommend, threads, type Entry } from "@/lib/library";

type ShelfProps={current:Entry; entries:Entry[]};
export function issueLink(entry:Entry) {
  return (process.env.NEXT_PUBLIC_BASE_PATH ?? "")+"/archive/"+entry.date+"/";
}

export function Picks({current,entries}:ShelfProps) {
  const picks=recommend(entries,current);
  if (!picks.length) return null;
  return <div className="picks">
    <div className="eyebrow">★ 值得一读</div>
    {picks.map(entry=><a href={issueLink(entry)} key={entry.date}>
      <time dateTime={entry.date}>{entry.date.slice(5).replace("-"," / ")}</time>
      <div><b>{entry.title}</b><p>{entry.recommendation ?? entry.summary}</p></div>
    </a>)}
  </div>;
}

export function Shelf({current,entries}:ShelfProps) {
  return <>
    <Picks current={current} entries={entries}/>
    <div className="end"><b>全部期刊</b><span className="medium">{entries.length} 期</span></div>
    <ol className="shelf">{entries.map(e=><li key={e.date}>
      <a href={issueLink(e)} aria-current={e.date===current.date?"page":undefined}>
        <time dateTime={e.date}>{e.date.replaceAll("-",".")}</time>
        <span>{e.title}</span>
        {e.format==="feature" && <b className="star" aria-label="精品专题">★</b>}
      </a>
      {e.originalTitle && <a className="original" href={(process.env.NEXT_PUBLIC_BASE_PATH ?? "")+"/original/"+e.date+"/"}>
        <span>原刊</span><span>{e.originalTitle}</span>
      </a>}
    </li>)}</ol>
  </>;
}

export function DatePicker({current,entries}:ShelfProps) {
  return <>
    <button className="calendar" popoverTarget="issues" aria-label={"选择期刊，当前 "+current.date}>
      <time dateTime={current.date}>{current.date.replaceAll("-", " . ")}</time>
      <span aria-hidden="true">⌄</span>
    </button>
    <div popover="auto" id="issues" aria-label="选择期刊" role="dialog">
      <div className="end"><b>选择期刊</b><button popoverTarget="issues" popoverTargetAction="hide" aria-label="关闭">×</button></div>
      <Shelf current={current} entries={entries}/>
    </div>
  </>;
}

export function Atlas({entries,current}:ShelfProps) {
  const groups=threads(entries,current);
  if (!groups.length) return null;
  return <section id="atlas">
    <div className="eyebrow">AI 知识图谱 <span>·</span> 跨期追踪</div>
    <h2>沿着一个问题，读懂几次变化</h2>
    {groups.map(([concept,steps],i)=>{
      const latest=steps[0];
      const layer=KNOWLEDGE_LAYERS.find(l=>l.id===latest.step.layer);
      return <details className="thread" key={concept} open={i===0}>
        <summary><b>{concept}</b><span>{layer?.label}</span><small>{steps.length} 期</small></summary>
        {latest.step.change && <p className="thread-change">{latest.step.change}</p>}
        <ol>{steps.map(({issue,step})=><li key={issue.date}>
          <time dateTime={issue.date}>{issue.date.slice(5).replace("-"," / ")}</time>
          <div><a href={(issue.date===current.date?"":issueLink(issue))+(step.ref?"#news-"+step.ref:"#trend")}>
            {issue.format==="feature" && <span className="star">★ </span>}{issue.title} {issue.date===current.date?" · 本期":""}
          </a><p>{step.lesson}</p></div>
        </li>)}</ol>
        {latest.step.question && <p className="question"><strong>继续追问</strong>{latest.step.question}</p>}
      </details>;
    })}
  </section>;
}

export function Format({entry}:{entry:Entry}) {
  return <span className="format">{entry.format==="feature"?"★ ":""}{labels[entry.format]}</span>;
}
