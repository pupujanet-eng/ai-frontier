"use client";
import type { Publication } from "@/lib/library";
import { useChartExport } from "./useChartExport";

export function MetricFigure({data}:{data:NonNullable<Publication["chart"]>}) {
  const {chart,message,exportChart}=useChartExport("comparison");
  const max=Math.max(...data.rows.map(r=>r.value));
  const h=121+data.rows.length*52;
  return <figure className="metric">
    <svg ref={chart} role="img" width="420" height={h} viewBox={`0 0 420 ${h}`}
      aria-label={[data.title,data.unit,...data.rows.map(r=>r.label+" "+r.value),data.condition,data.credit].join("。")}
      fontFamily="'PingFang SC','Microsoft YaHei',sans-serif" fill="#142e29">
      <rect width="420" height={h} fill="#f0eee3"/>
      <text x="20" y="32" fontWeight="700" fontSize="20">{data.title}</text>
      <text x="20" y="55" fontSize="15" fill="#586a62">{data.unit}</text>
      {data.rows.map(({value,label},i)=><g key={label} transform={`translate(20,${79+52*i})`}>
        <text y="5" fontSize="16">{label}</text>
        <text x="380" y="5" fontSize="20" fontWeight="700" textAnchor="end" fill={i?"#bd4427":"#142e29"}>{value.toFixed(2)}</text>
        <rect y="14" width="380" height="10" fill="#dedfd3"/>
        <rect y="14" width={380*value/max} height="10" fill={i?"#bd4427":"#142e29"}/>
      </g>)}
      <text x="20" y={h-31} fontSize="15">{data.condition}</text>
      <text x="20" y={h-10} fontSize="13" fill="#586a62">{data.credit}</text>
    </svg>
    <figcaption><span role="status">{message}</span><button onClick={()=>exportChart(true)}>复制图片</button>
      <button onClick={()=>exportChart(false)}>下载图片</button></figcaption>
  </figure>;
}
