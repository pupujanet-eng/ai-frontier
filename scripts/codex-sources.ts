import { writeBrief } from "./focus";
import { researchDesk, scanModels } from "./research-desk";
import { fetchAllFeeds } from "./fetch-feeds";
import { eveningIssue } from "../src/lib/issue-time";
import { promises as fs } from "node:fs";

async function collect() {
  const {date,cutoff} = eveningIssue();
  const file = ".digest-cache/sources-" + date + ".json";
  if (!process.argv.includes("--refresh")) {
    const raw = await fs.readFile(file,"utf8").catch(e => { if (e.code !== "ENOENT") throw e; });
    const cached = raw ? JSON.parse(raw) : null;
    if (cached?.date === date && cached.cutoff === cutoff && cached.items?.length) return writeBrief(cached);
  }
  const now = new Date(cutoff);
  const [{items,health}, models] = await Promise.all([fetchAllFeeds(now),scanModels(cutoff)]);
  const recent = items.filter(i=>Date.parse(i.pubDate)<=now.getTime());
  const desk = { ...researchDesk(recent,cutoff), models };

  await fs.mkdir(".digest-cache",{recursive:true});
  await fs.writeFile(file,JSON.stringify({date,cutoff,fetchedAt:new Date().toISOString(),health,desk,items:recent},null,2));
  await writeBrief({date,cutoff,items:recent,desk,health});
  if (!recent.length) throw Error("No current feed items. Check original sources on the web.");
}
collect().catch(e=>{console.error(e);process.exitCode=1;});
