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

export function useChartExport(filename:string) {
  const [message,setMessage] = useState("");
  const chart = useRef<SVGSVGElement>(null);
  async function exportChart(copy:boolean) {
    try {
      if (copy) {
        await navigator.clipboard.write([new ClipboardItem({"image/png":renderPng(chart.current!)})]);
        setMessage("已复制");
      } else {
        const url=URL.createObjectURL(await renderPng(chart.current!));
        const link=document.createElement("a");
        link.href=url;
        link.download="ai-frontier-"+filename+".png";
        link.click();
        setTimeout(()=>URL.revokeObjectURL(url),30000);
        setMessage("");
      }
    } catch {
      setMessage(copy?"请下载图片":"导出失败");
    }
  }
  return {message,setMessage,chart,exportChart};
}
