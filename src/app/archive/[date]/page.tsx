import { readFile } from "node:fs/promises";
import { labels, type Entry } from "@/lib/library";
import { Newspaper, issueDates } from "@/components/Newspaper";

export async function generateStaticParams() {
  return (await issueDates()).map(date => ({ date }));
}

export default async function Archive({ params }: { params: Promise<{ date: string }> }) {
  return <Newspaper date={(await params).date} />;
}

export async function generateMetadata({params}:{params:Promise<{date:string}>}) {
  const {date}=await params;
  const entries:Entry[]=JSON.parse(await readFile("public/editions/library.json","utf8"));
  const entry=entries.find(e=>e.date===date);
  return entry ? {title:entry.title+" · "+labels[entry.format]+" | AI Frontier",description:entry.summary} : {};
}
