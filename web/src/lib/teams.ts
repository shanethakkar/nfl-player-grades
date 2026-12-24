/**
 * Team names and tile colours. Black or near-black primaries use another of
 * the club's own colours, so a tile stands out from the page.
 */
export const TEAMS: Record<string, { name: string; color: string }> = {
  ARI: { name: "Arizona Cardinals", color: "#97233F" },
  ATL: { name: "Atlanta Falcons", color: "#A71930" },
  BAL: { name: "Baltimore Ravens", color: "#241773" },
  BUF: { name: "Buffalo Bills", color: "#00338D" },
  CAR: { name: "Carolina Panthers", color: "#0085CA" },
  CHI: { name: "Chicago Bears", color: "#0B162A" },
  CIN: { name: "Cincinnati Bengals", color: "#FB4F14" },
  CLE: { name: "Cleveland Browns", color: "#E03A00" },
  DAL: { name: "Dallas Cowboys", color: "#003594" },
  DEN: { name: "Denver Broncos", color: "#FB4F14" },
  DET: { name: "Detroit Lions", color: "#0076B6" },
  GB: { name: "Green Bay Packers", color: "#203731" },
  HOU: { name: "Houston Texans", color: "#03202F" },
  IND: { name: "Indianapolis Colts", color: "#002C5F" },
  JAX: { name: "Jacksonville Jaguars", color: "#006778" },
  KC: { name: "Kansas City Chiefs", color: "#E31837" },
  LA: { name: "Los Angeles Rams", color: "#003594" },
  LAC: { name: "Los Angeles Chargers", color: "#0080C6" },
  LV: { name: "Las Vegas Raiders", color: "#4A4F52" },
  MIA: { name: "Miami Dolphins", color: "#008E97" },
  MIN: { name: "Minnesota Vikings", color: "#4F2683" },
  NE: { name: "New England Patriots", color: "#002244" },
  NO: { name: "New Orleans Saints", color: "#D3BC8D" },
  NYG: { name: "New York Giants", color: "#0B2265" },
  NYJ: { name: "New York Jets", color: "#125740" },
  PHI: { name: "Philadelphia Eagles", color: "#004C54" },
  PIT: { name: "Pittsburgh Steelers", color: "#FFB612" },
  SEA: { name: "Seattle Seahawks", color: "#002244" },
  SF: { name: "San Francisco 49ers", color: "#AA0000" },
  TB: { name: "Tampa Bay Buccaneers", color: "#D50A0A" },
  TEN: { name: "Tennessee Titans", color: "#0C2340" },
  WAS: { name: "Washington Commanders", color: "#5A1414" },
};

/** "49ers", "Commanders". */
export function nickname(abbr: string): string {
  return TEAMS[abbr]?.name.split(" ").pop() ?? abbr;
}

/** The colour behind a portrait: the team's, with 12% white mixed in (in OKLab). */
export function tileColor(team: string | null): string {
  const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const gamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
  const hex = TEAMS[team ?? ""]?.color ?? "#333333";
  const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
  // White is (1, 1, 1) in the cone space OKLab is built on, so mix there.
  const [l, m, s] = [
    0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
    0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
    0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b,
  ].map((v) => (0.88 * Math.cbrt(v) + 0.12) ** 3);
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return `rgb(${rgb.map((v) => Math.round(255 * gamma(Math.min(1, Math.max(0, v))))).join(", ")})`;
}
