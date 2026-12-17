import { fetchAllFeeds } from "./fetch-feeds";
import { beijingDay } from "../src/lib/edition-display";
import { promises as fs } from "node:fs";

async function collect() {
  const now = new Date();
  const {items,health} = await fetchAllFeeds(now);
  const recent = items.filter(i=>Date.parse(i.pubDate)<=now.getTime());
  const file = ".digest-cache/sources-" + beijingDay(now) + ".json";
  await fs.mkdir(".digest-cache",{recursive:true});
  await fs.writeFile(file,JSON.stringify({fetchedAt:now.toISOString(),health,items:recent},null,2));
  console.log(recent.length+" candidates saved to "+file);
  if (!recent.length) throw Error("No current feed items. Check original sources on the web.");
}
collect().catch(e=>{console.error(e);process.exitCode=1;});
