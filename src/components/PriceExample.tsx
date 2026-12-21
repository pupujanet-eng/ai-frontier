"use client";

import { useRef, useState } from "react";

async function renderPng(chart: SVGSVGElement) {
  const image = new Image();
  const svg = new XMLSerializer().serializeToString(chart);
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = chart.viewBox.baseVal.width * 3;
  canvas.height = chart.viewBox.baseVal.height * 3;
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG export failed"))));
}

export function PriceExample() {
  const [quantity,setQuantity] = useState(550);
  const [message,setMessage] = useState("");
  const chart = useRef<SVGSVGElement>(null);
  const a = quantity * 10 + 500, b = quantity * 11;
  const saving = Math.abs(a-b);
  const outcome = saving ? (a<b?"甲":"乙")+"厂便宜 "+saving+" 元" : "两家同价";
  const ink="#142e29", red="#bd4427", paper="#faf8f1";
  const x = 200 + (quantity-500)*1.8;
  async function exportChart(copy:boolean) {
    try {
      if (copy) {
        await navigator.clipboard.write([new ClipboardItem({"image/png":renderPng(chart.current!)})]);
        setMessage("已复制");
      } else {
        const url=URL.createObjectURL(await renderPng(chart.current!));
        const link=document.createElement("a");
        link.href=url;
        link.download="ai-frontier-"+quantity+".png";
        link.click();
        setTimeout(()=>URL.revokeObjectURL(url),30000);
        setMessage("");
      }
    } catch {
      setMessage(copy?"请下载图片":"导出失败");
    }
  }
  return <figure className="price-example">
    <svg viewBox="0 0 400 226" width="400" height="226" ref={chart} role="img"
      aria-label={`比价示例，${quantity} 件，甲厂 ${a} 元，乙厂 ${b} 元，${outcome}。少于 500 件选乙厂，多于 500 件选甲厂。`}
      fontFamily="'PingFang SC','Microsoft YaHei',sans-serif" fill={ink} fontSize="15">
      <rect width="400" height="226" fill={paper}/>
      <path d="M0 0H400V45H0Z" fill={ink}/>
      <g fill={paper} fontWeight="bold" fontSize="17">
        <text x="18" y="29">示例 · {quantity} 件</text>
        <text x="382" y="29" textAnchor="end">{outcome}</text>
      </g>
      <path d="M20 185H380M200 152V185" stroke="#d5d8cc"/>
      <g fontSize="15">
        <text x="20" y="76">乙厂 · 11 元/件，包邮</text>
        <text x="380" y="76" textAnchor="end">甲厂 · 10 元/件，运费 500 元</text>
      </g>
      <g fontFamily="monospace" fontSize="24" fontWeight="bold">
        <text x="20" y="107">¥{b}</text>
        <text x="380" y="107" textAnchor="end" fill={red}>¥{a}</text>
      </g>
      <text x="200" y="142" textAnchor="middle" fontWeight="600">价差（元）</text>
      <path d="M20 125L200 185H20Z" fill={ink} fillOpacity=".12"/>
      <path d="M380 125L200 185H380Z" fill={red} fillOpacity=".14"/>
      <path d="M20 125L200 185" stroke={ink} strokeWidth="3"/>
      <path d="M380 125L200 185" stroke={red} strokeWidth="3"/>
      <path d={`M${x} ${185-saving*.6}V189`} stroke={ink} strokeDasharray="3 3"/>
      <circle cx={x} cy={185-saving*.6} r="7" fill={a<b?red:ink} stroke={paper} strokeWidth="2.5"/>
      <text x="20" y="211">400 件</text>
      <text x="200" y="211" textAnchor="middle">500 件同价</text>
      <text x="380" y="211" textAnchor="end">600 件</text>
    </svg>
    <input type="range" aria-label="采购订货量" min="400" max="600" value={quantity}
      aria-valuetext={`${quantity} 件，${outcome}`}
      onChange={event=>{setQuantity(event.target.valueAsNumber);setMessage("");}}/>
    <figcaption>
      <span>拖动试算</span><span role="status">{message}</span>
      <button type="button" onClick={()=>exportChart(true)}>复制图片</button>
      <button type="button" onClick={()=>exportChart(false)}>下载图片</button>
    </figcaption>
  </figure>;
}
