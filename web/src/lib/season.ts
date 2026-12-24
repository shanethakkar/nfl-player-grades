/** "Through week 15" for a season in progress, "Final" once it is over. */
export function progress(throughWeek: number | null): string {
  return throughWeek == null ? "Final" : `Through week ${throughWeek}`;
}
