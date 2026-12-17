import { fetchAllFeeds } from "./fetch-feeds";
import { eveningIssue } from "../src/lib/issue-time";
import { promises as fs } from "node:fs";

async function collect() {
  const {date,cutoff} = eveningIssue();
  const now = new Date(cutoff);
  const {items,health} = await fetchAllFeeds(now);
  const recent = items.filter(i=>Date.parse(i.pubDate)<=now.getTime());
  const file = ".digest-cache/sources-" + date + ".json";
  await fs.mkdir(".digest-cache",{recursive:true});
  await fs.writeFile(file,JSON.stringify({date,cutoff,fetchedAt:new Date().toISOString(),health,items:recent},null,2));
  console.log(recent.length+" candidates saved to "+file);
  if (!recent.length) throw Error("No current feed items. Check original sources on the web.");
}
collect().catch(e=>{console.error(e);process.exitCode=1;});
