import { readFile } from "node:fs/promises";
import type { Entry } from "@/lib/library";
import { Newspaper } from "@/components/Newspaper";

export async function generateStaticParams() {
  const library:Entry[]=JSON.parse(await readFile("public/editions/library.json","utf8"));
  return library.filter(e=>e.originalTitle).map(({date})=>({date}));
}

export default async function Original({params}:{params:Promise<{date:string}>}) {
  return <Newspaper date={(await params).date} original/>;
}
