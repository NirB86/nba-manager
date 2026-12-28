// Which NBA season to import, by today's date. Basketball-Reference names a
// season by the year it ends (2027 = 2026-27). The new league year starts
// on July 1 (after the draft), so from July on we import the next season.

export function currentSeasonEndYear(now = new Date()): number {
  return now.getUTCMonth() >= 6 ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
}
