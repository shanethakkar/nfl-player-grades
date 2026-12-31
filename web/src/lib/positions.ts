/**
 * Everything the site knows about each graded position: names, the familiar
 * stats shown by default, and plain descriptions of the stats in the grade.
 * Weights are not here; they are generated into `weights.ts`.
 */

import { signed } from "./signed";

export type PositionKey =
  | "QB" | "RB" | "WR" | "TE" | "OL"
  | "EDGE" | "iDL" | "LB" | "CB" | "S"
  | "K" | "P";

type Format = (v: number) => string;

const int: Format = (v) => Math.round(v).toLocaleString("en-US").replace("-", "−");
const one: Format = (v) => v.toFixed(1);
const two: Format = (v) => v.toFixed(2).replace("-", "−");
const half: Format = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
const pct = (d: number): Format => (v) => `${(v * 100).toFixed(d)}%`;
const plusMinus = (d: number): Format => (v) => signed(v, d);

/** A familiar box-score stat. */
export type BoxStat = {
  key: string;
  label: string;
  /** For phones, where the full label is wider than its numbers. */
  short?: string;
  format: Format;
};

const PASSING: BoxStat[] = [
  { key: "yards", label: "Yards", format: int },
  { key: "tds", label: "TD", format: int },
  { key: "ints", label: "INT", format: int },
  { key: "comp", label: "Comp.", format: pct(0) },
];
const RUSHING: BoxStat[] = [
  { key: "rush_yards", label: "Rush yds", format: int },
  { key: "ypc", label: "Per carry", format: one },
  { key: "rec_yards", label: "Rec. yds", format: int },
  { key: "tds", label: "TD", format: int },
];
const RECEIVING: BoxStat[] = [
  { key: "receptions", label: "Catches", format: int },
  { key: "rec_yards", label: "Yards", format: int },
  { key: "tds", label: "TD", format: int },
];
const FRONT: BoxStat[] = [
  { key: "sacks", label: "Sacks", format: half },
  { key: "qb_hits", label: "QB hits", format: int },
  { key: "tfl", label: "TFL", format: half },
  { key: "tackles", label: "Tackles", short: "Tkl", format: int },
];
const SECONDARY: BoxStat[] = [
  { key: "interceptions", label: "INT", format: int },
  { key: "pass_defended", label: "Passes def.", short: "PD", format: int },
  { key: "tackles", label: "Tackles", short: "Tkl", format: int },
];

const GAMES: BoxStat = { key: "games", label: "Games", format: int };
const FORCED: BoxStat = { key: "forced_fumbles", label: "Forced fumbles", format: int };
const SOLO: BoxStat = { key: "solo", label: "Solo tackles", format: int };
const MORE_RECEIVING: BoxStat[] = [
  GAMES,
  { key: "targets", label: "Targets", format: int },
  { key: "per_catch", label: "Per catch", format: one },
  { key: "per_game", label: "Per game", format: one },
];

/** The numbers in a game log, in order. Defenders have no public game-by-game data. */
export const GAME_COLUMNS: Partial<Record<string, string[]>> = {
  QB: ["Comp./att.", "Yards", "TD", "INT", "Sacked", "Rush yds", "Rush TD", "EPA / play", "Success"],
  RB: ["Carries", "Rush yds", "Targets", "Catches", "Rec. yds", "TD", "EPA / run", "Success"],
  WR: ["Targets", "Catches", "Yards", "TD", "Avg. depth", "EPA / target", "Success"],
  TE: ["Targets", "Catches", "Yards", "TD", "Avg. depth", "EPA / target", "Success"],
};

export type PositionInfo = {
  key: PositionKey;
  /** URL segment and tab label. */
  tab: string;
  one: string;
  many: string;
  side: "Offense" | "Defense" | "Special teams";
  box: BoxStat[];
  /** More of the same, for the advanced view of a player. */
  more: BoxStat[];
  /** What a player needs this season to be ranked. */
  minimum: string;
};

export const POSITIONS: PositionInfo[] = [
  { key: "QB", tab: "QB", one: "quarterback", many: "Quarterbacks", side: "Offense", box: PASSING, more: [GAMES, { key: "attempts", label: "Attempts", format: int }, { key: "per_attempt", label: "Per attempt", format: one }, { key: "sacked", label: "Sacked", format: int }, { key: "rush_yards", label: "Rush yds", format: int }, { key: "rush_tds", label: "Rush TD", format: int }], minimum: "200 dropbacks" },
  { key: "RB", tab: "RB", one: "running back", many: "Running backs", side: "Offense", box: RUSHING, more: [GAMES, { key: "carries", label: "Carries", format: int }, { key: "targets", label: "Targets", format: int }, { key: "receptions", label: "Catches", format: int }], minimum: "120 touches" },
  { key: "WR", tab: "WR", one: "wide receiver", many: "Wide receivers", side: "Offense", box: RECEIVING, more: MORE_RECEIVING, minimum: "50 targets" },
  { key: "TE", tab: "TE", one: "tight end", many: "Tight ends", side: "Offense", box: RECEIVING, more: MORE_RECEIVING, minimum: "40 targets" },
  {
    key: "OL", tab: "OL", one: "offensive line", many: "Offensive lines", side: "Offense", more: [], minimum: "a full team season",
    box: [
      { key: "sacks_allowed", label: "Sacks allowed", format: int },
      { key: "ypc", label: "Team per carry", short: "Per carry", format: one },
    ],
  },
  { key: "EDGE", tab: "EDGE", one: "edge rusher", many: "Edge rushers", side: "Defense", box: FRONT, more: [GAMES, SOLO, FORCED], minimum: "400 snaps" },
  { key: "iDL", tab: "IDL", one: "interior lineman", many: "Interior linemen", side: "Defense", box: FRONT, more: [GAMES, SOLO, FORCED], minimum: "400 snaps" },
  {
    key: "LB", tab: "LB", one: "linebacker", many: "Linebackers", side: "Defense", more: [GAMES, SOLO, { key: "interceptions", label: "INT", format: int }, FORCED], minimum: "600 snaps",
    box: [
      { key: "tackles", label: "Tackles", short: "Tkl", format: int },
      { key: "tfl", label: "TFL", format: half },
      { key: "sacks", label: "Sacks", format: half },
      { key: "pass_defended", label: "Passes def.", short: "PD", format: int },
    ],
  },
  { key: "CB", tab: "CB", one: "cornerback", many: "Cornerbacks", side: "Defense", box: SECONDARY, more: [GAMES, SOLO, FORCED], minimum: "30 targets" },
  { key: "S", tab: "S", one: "safety", many: "Safeties", side: "Defense", box: SECONDARY, more: [GAMES, SOLO, FORCED], minimum: "400 snaps" },
  {
    key: "K", tab: "K", one: "kicker", many: "Kickers", side: "Special teams", more: [GAMES, { key: "fg_made_50", label: "Made from 50+", format: int }, { key: "extra_points", label: "Extra points", format: pct(0) }], minimum: "20 field goal tries",
    box: [
      { key: "fg_made", label: "FG made", format: int },
      { key: "fg_att", label: "Tried", format: int },
      { key: "fg_long", label: "Long", format: int },
    ],
  },
  {
    key: "P", tab: "P", one: "punter", many: "Punters", side: "Special teams", more: [{ key: "gross", label: "Gross avg.", format: one }, { key: "touchbacks", label: "Touchbacks", format: int }], minimum: "40 punts",
    box: [
      { key: "punts", label: "Punts", format: int },
      { key: "net", label: "Net avg.", format: one },
      { key: "inside_20", label: "Inside 20", format: int },
    ],
  },
];

const BY_KEY = new Map(POSITIONS.map((p) => [p.key.toLowerCase(), p]));

/** Case-insensitive, so `/position/idl` works. */
export function findPosition(key: string): PositionInfo | undefined {
  return BY_KEY.get(key.toLowerCase());
}

export function position(key: string): PositionInfo {
  const p = findPosition(key);
  if (!p) throw new Error(`unknown position ${key}`);
  return p;
}

/** A stat that goes into the grade. `short` is its table heading. */
export type Component = { label: string; short: string; phone?: string; about: string; format: Format };

const RUSH_VALUE = "How much his team's expected points rose or fell on each run, adjusted for the defense.";
const MISSED = "Share of tackle tries he missed. Lower is better.";
const PLAYING_TIME = "Share of his defense's snaps he played, counting only games he appeared in.";
const COVERAGE =
  "Yards given up in coverage per snap, with 20 added for a touchdown and 45 taken off for an interception. Lower is better.";

export const COMPONENTS: Record<string, Component> = {
  qb_epa_per_play: { label: "Value per play", short: "EPA / play", format: plusMinus(2), about: "Expected points added per play, counting passes, sacks, scrambles and designed runs. Adjusted for the defenses he faced." },
  qb_cpoe: { label: "Accuracy", short: "CPOE", format: plusMinus(1), about: "Completion percentage compared with what's expected from the same throws." },
  qb_success_rate: { label: "Consistency", short: "Success", format: pct(1), about: "Share of dropbacks that left his team better off than before the snap." },

  rb_ryoe_per_attempt: { label: "Yards over expected", short: "RYOE", format: plusMinus(2), about: "Rushing yards per carry beyond what the blocking and defenders in front of him allowed." },
  rb_rush_epa_per_attempt: { label: "Value per run", short: "EPA / run", format: plusMinus(2), about: RUSH_VALUE },
  rb_rush_success_rate: { label: "Consistency", short: "Success", format: pct(1), about: "Share of runs that left his team better off than before the snap." },
  rb_yac_over_expected_per_rec: { label: "Yards after the catch", short: "YAC +/−", format: plusMinus(1), about: "Yards gained after each catch compared with what's expected." },
  rb_yards_after_contact_per_carry: { label: "Yards after contact", short: "After contact", format: one, about: "Yards gained per carry once a defender got to him." },
  rb_rec_epa_per_target: { label: "Value per target", short: "EPA / target", format: plusMinus(2), about: "Expected points added when he's thrown to." },
  rb_fumble_rate: { label: "Fumbles", short: "Fumbles", format: pct(1), about: "Fumbles per touch. Lower is better." },

  wr_target_earn_rate: { label: "Earning targets", short: "Target share", format: pct(1), about: "Share of his team's passes thrown his way in games he played." },
  wr_success_rate_per_target: { label: "Consistency", short: "Success", format: pct(1), about: "Share of his targets that left the offense better off, adjusted for the defense." },
  wr_rec_epa_per_target: { label: "Value per target", short: "EPA / target", format: plusMinus(2), about: "Expected points added when he's thrown to, adjusted for the defense." },
  wr_yac_over_expected_per_rec: { label: "Yards after the catch", short: "YAC +/−", format: plusMinus(1), about: "Yards gained after each catch compared with what's expected." },
  wr_separation: { label: "Getting open", short: "Separation", phone: "Sep.", format: one, about: "Average yards to the nearest defender when the ball arrives." },

  te_target_earn_rate: { label: "Earning targets", short: "Target share", format: pct(1), about: "Share of his team's passes thrown his way in games he played." },
  te_rec_epa_per_target: { label: "Value per target", short: "EPA / target", format: plusMinus(2), about: "Expected points added when he's thrown to, adjusted for the defense." },
  te_yac_over_expected_per_rec: { label: "Yards after the catch", short: "YAC +/−", format: plusMinus(1), about: "Yards gained after each catch compared with what's expected." },
  te_success_rate_per_target: { label: "Consistency", short: "Success", format: pct(1), about: "Share of his targets that left the offense better off, adjusted for the defense." },
  te_separation: { label: "Getting open", short: "Separation", phone: "Sep.", format: one, about: "Average yards to the nearest defender when the ball arrives." },
  te_drop_rate: { label: "Drops", short: "Drops", format: pct(1), about: "Share of catchable passes he dropped. Lower is better." },

  ol_yards_before_contact_per_carry: { label: "Run blocking", short: "Before contact", format: two, about: "Yards their runners get per carry before anyone touches them." },
  ol_pressure_proxy_per_dropback: { label: "Pass protection", short: "QB hit rate", format: pct(1), about: "Share of dropbacks where the quarterback was sacked or hit. Lower is better." },

  cb_adj_yards_allowed_per_snap: { label: "Coverage", short: "Yds allowed", format: two, about: COVERAGE },
  cb_passes_defended_per_snap: { label: "Plays on the ball", short: "PD rate", format: pct(1), about: "Passes broken up or intercepted per snap." },
  cb_target_rate: { label: "Being avoided", short: "Targeted", format: pct(1), about: "How often quarterbacks throw at him. Lower is better." },
  cb_missed_tackle_rate: { label: "Missed tackles", short: "Missed", format: pct(1), about: MISSED },
  cb_snap_share: { label: "Playing time", short: "Snap share", format: pct(0), about: PLAYING_TIME },

  s_adj_yards_allowed_per_snap: { label: "Coverage", short: "Yds allowed", format: two, about: COVERAGE },
  s_passes_defended_per_snap: { label: "Plays on the ball", short: "PD rate", format: pct(1), about: "Passes broken up or intercepted per snap." },
  s_missed_tackle_rate: { label: "Missed tackles", short: "Missed", format: pct(1), about: MISSED },
  s_pressure_rate: { label: "Pass rush", short: "Pressure", format: pct(1), about: "Pressures on the quarterback per snap." },
  s_stop_rate: { label: "Stops", short: "Stop rate", format: pct(1), about: "Tackles per snap that set the offense back. A shared tackle counts half." },
  s_snap_share: { label: "Playing time", short: "Snap share", format: pct(0), about: PLAYING_TIME },

  edge_pressure_rate: { label: "Pressure", short: "Pressure", format: pct(1), about: "Sacks, hits and hurries per snap." },
  edge_sack_rate: { label: "Sacks", short: "Sack rate", format: pct(1), about: "Sacks per snap." },
  edge_tfl_rate: { label: "Stops behind the line", short: "TFL rate", format: pct(1), about: "Tackles for loss per snap." },
  edge_tackles_per_snap: { label: "Tackling", short: "Tackle rate", format: pct(1), about: "Tackles per snap." },
  edge_missed_tackle_rate: { label: "Missed tackles", short: "Missed", format: pct(1), about: MISSED },

  idl_pressure_rate: { label: "Pressure", short: "Pressure", format: pct(1), about: "Sacks, hits and hurries per snap." },
  idl_tfl_rate: { label: "Stops behind the line", short: "TFL rate", format: pct(1), about: "Tackles for loss per snap." },
  idl_sack_rate: { label: "Sacks", short: "Sack rate", format: pct(1), about: "Sacks per snap." },
  idl_tackles_per_snap: { label: "Tackling", short: "Tackle rate", format: pct(1), about: "Tackles per snap." },
  idl_missed_tackle_rate: { label: "Missed tackles", short: "Missed", format: pct(1), about: MISSED },

  lb_tackle_rate: { label: "Tackling", short: "Tackle rate", format: pct(1), about: "Tackles per snap." },
  lb_run_stop_rate: { label: "Run stops", short: "Run stops", format: pct(1), about: "Tackles on runs, per snap, that set the offense back. A shared tackle counts half." },
  lb_pass_stop_rate: { label: "Pass stops", short: "Pass stops", format: pct(1), about: "Tackles on pass plays, per snap, that set the offense back. A shared tackle counts half." },
  lb_snap_share: { label: "Playing time", short: "Snap share", format: pct(0), about: PLAYING_TIME },
  lb_adj_yards_allowed_per_snap: { label: "Coverage", short: "Yds allowed", format: two, about: COVERAGE },
  lb_missed_tackle_rate: { label: "Missed tackles", short: "Missed", format: pct(1), about: MISSED },
  lb_pressure_rate: { label: "Pass rush", short: "Pressure", format: pct(1), about: "Pressures on the quarterback per snap." },
  lb_passes_defended_per_snap: { label: "Plays on the ball", short: "PD rate", format: pct(1), about: "Passes broken up or intercepted per snap." },

  k_fg_over_expected_per_att: { label: "Kicks made over expected", short: "Over expected", format: plusMinus(2), about: "Kicks made compared with what an average kicker makes from the same distances, per kick." },

  p_net_avg: { label: "Net yards", short: "Net avg.", format: one, about: "Yards per punt after subtracting the return, and 20 for a touchback." },
  p_inside_20_rate: { label: "Pinning opponents", short: "Inside 20", format: pct(1), about: "Share of punts that left the other team inside its own 20." },
};

/** A stat's technical name as it reads after a number: "RYOE", "success". Empty when the label already says it. */
export function termOf(component: string): string {
  const { label, short } = COMPONENTS[component];
  const term = short.replace(" +/−", "");
  if (label.toLowerCase().startsWith(term.toLowerCase())) return "";
  return /^[A-Z][a-z]/.test(term) ? term[0].toLowerCase() + term.slice(1) : term;
}
