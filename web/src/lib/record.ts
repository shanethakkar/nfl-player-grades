/** "10-5", or "10-4-1" with a tie. */
export function record(t: { wins: number; losses: number; ties: number }): string {
  return `${t.wins}-${t.losses}${t.ties ? `-${t.ties}` : ""}`;
}
