import type { Metadata } from "next";
import "./editorial.css";

export const metadata: Metadata = {
  title: "AI Frontier · 前沿速报",
  description: "从技术原理到产品现场，读懂国内创业团队、AI 市场与前沿人物的判断。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
