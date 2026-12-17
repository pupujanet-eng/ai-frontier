import type { CoreInsight as Insight } from "../types";
import { emphasisParts } from "../lib/core-insight";

function Emphasis({ text, phrases }: { text: string; phrases: string[] }) {
  return emphasisParts(text, phrases).map((part, i) => part.highlighted ? <mark key={i}><strong>{part.text}</strong></mark> : part.text);
}
function Horizon() {
  return <svg className="horizon" viewBox="0 0 400 240" fill="none" aria-hidden="true">
    <circle cx="249" cy="99" r="72" fill="var(--accent)" />
    <g stroke="currentColor" strokeWidth="1.2">
      {Array.from({length:30},(_,i)=><path key={i} fill="var(--sky)"
        d={`M-5 ${134+i*3.7} C86 ${163-i*.2} 141 ${40+i*6.8} 231 ${126+i*3.8} S349 ${156+i*2.2} 410 ${90+i*5} V260 H-5Z`}/>)}
      {Array.from({length:18},(_,i)=><path key={i} fill="var(--sky)"
        d={`M-5 ${180+i*4.3} Q60 ${142+i*4} 135 ${189+i*4} T285 ${172+i*4.5} T410 ${133+i*6} V260 H-5Z`}/>)}
    </g>
  </svg>;
}

export function CoreInsight({ insight }: { insight: Insight }) {
  return <section id="insights" aria-labelledby="core-insight-title" className="digest-editor-note scroll-mt-28">
    <div className="lead-story">
      <div className="lead-copy">
        <h2 id="core-insight-title">本期核心洞见 <span> / {insight.date.replaceAll("-", ".")}</span></h2>
        <p className="core-takeaway"><Emphasis text={insight.takeaway} phrases={insight.highlights} /></p>
      </div>
      <Horizon/>
    </div>
    <ol className="core-priorities">
      {insight.points.map((point, index) => <li key={point.title} data-reader-card tabIndex={-1}>
        <h3 className="digest-subheading"><span className="point-number">0{index + 1}</span>{point.title}</h3>
        <p className="digest-body"><Emphasis text={point.fact} phrases={point.highlights} /></p>
        <p className="digest-body"><strong className="digest-label">影响　</strong><Emphasis text={point.meaning} phrases={point.highlights} /></p>
        <p className="digest-body"><strong className="digest-label">观察　</strong><Emphasis text={point.watch} phrases={point.highlights} /></p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">{point.sourceIds.map((id) => {
          const source = insight.sources.find((s) => s.id === id)!;
          return <a key={id} className="digest-source-link" href={source.url} target="_blank" rel="noopener noreferrer" title={source.title}>{source.source} · {source.publishedAt?.slice(0,10)} ↗</a>;
        })}</div>
      </li>)}
    </ol>
    <p className="digest-caption core-boundary"><strong>判断边界　</strong>{insight.boundary}</p>
  </section>;
}
