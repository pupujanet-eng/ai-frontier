// Beijing has a fixed UTC+8 offset. Anchor the window to the editorial
// deadline, even when the build runs later or the issue rolls into a new year.
const dayMs = 86_400_000;

export function eveningIssue(now = new Date()) {
  const deadlineDay = new Date(now.getTime() - 11 * 3_600_000);
  const cutoff = deadlineDay.toISOString().slice(0,10) + "T19:00:00+08:00";
  const date = new Date(deadlineDay.getTime()+dayMs).toISOString().slice(0,10);
  return {date,cutoff};
}

export function evidenceEnd(date:string, cutoff?:string) {
  if (cutoff === undefined) return Date.parse(date+"T23:59:59+08:00");
  const release = Date.parse(date+"T00:00:00+08:00");
  const expected = eveningIssue(new Date(release));
  if (date!==expected.date || cutoff!==expected.cutoff) throw Error("Expected previous evening at 19:00 Beijing time");
  return Date.parse(cutoff);
}
