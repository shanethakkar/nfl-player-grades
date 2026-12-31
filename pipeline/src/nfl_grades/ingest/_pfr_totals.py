"""PFR season totals, which correct the per-game PFR rows (ADR-0040).

nflverse publishes PFR advanced stats twice: one row per player per game,
scraped once after the game, and one row per player per season, scraped
again as the season goes on. The per-game file drops some games outright
(Nohl Williams, 2026 week 12) and never picks up PFR's later corrections,
so sums over it run short. The season file is what PFR's own site shows.

``restate`` replaces the summed columns with the season totals. A player
keeps his per-game sums when the season file can't be matched to him (it has
no PFR id for players who share a name) or hasn't caught up to his games.
"""

from __future__ import annotations

import logging
from collections.abc import Mapping

import pandas as pd

logger = logging.getLogger(__name__)

# Per-game column -> season-total column.
DEF_TOTALS: dict[str, str] = {
    "def_targets": "tgt",
    "def_completions_allowed": "cmp",
    "def_yards_allowed": "yds",
    "def_yards_after_catch": "yac",
    "def_receiving_td_allowed": "td",
    "def_ints": "int",
    "def_missed_tackles": "m_tkl",
    "def_tackles_combined": "comb",
    "def_pressures": "prss",
    "def_sacks": "sk",
    "def_times_hitqb": "qbkd",
    "def_times_hurried": "hrry",
}
RUSH_TOTALS: dict[str, str] = {
    "carries": "att",
    "rushing_yards_after_contact": "yac",
    "rushing_yards_before_contact": "ybc",
    "rushing_broken_tackles": "brk_tkl",
}


def _is_combined(team: pd.Series) -> pd.Series:
    """Rows that add up a traded player's teams ('2TM', '3TM')."""
    return team.astype(str).str.fullmatch(r"\dTM")


def per_player(totals: pd.DataFrame) -> pd.DataFrame:
    """One row per PFR id: the combined row for a player with several teams."""
    known = totals[totals["pfr_id"].notna()]
    order = known.assign(_combined=_is_combined(known["tm"])).sort_values("_combined")
    return order.drop_duplicates("pfr_id", keep="last").set_index("pfr_id")


def restate(
    agg: pd.DataFrame,
    totals: pd.DataFrame,
    columns: Mapping[str, str],
    totals_map: Mapping[str, str],
) -> pd.DataFrame:
    """Replace per-game sums with season totals.

    Args:
        agg: one row per ``pfr_player_id`` with ``games`` and summed columns.
        totals: the season file for the same season.
        columns: per-game column -> its name in ``agg``.
        totals_map: ``DEF_TOTALS`` or ``RUSH_TOTALS``.
    """
    if agg.empty or totals.empty:
        return agg
    season = per_player(totals)
    out = agg.set_index("pfr_player_id")
    known = out.index.intersection(season.index)
    current = known[(season.loc[known, "g"] >= out.loc[known, "games"]).to_numpy()]
    added = season.index.difference(out.index)
    out = out.reindex(out.index.append(added))
    use = current.append(added)
    for source, name in columns.items():
        # PFR leaves a total blank when it is zero.
        value = season.loc[use, totals_map[source]].fillna(0).astype(float)
        out[name] = out[name].astype(float)
        out.loc[use, name] = value
    out.loc[use, "games"] = season.loc[use, "g"]
    out["games"] = out["games"].astype(int)
    logger.info(
        "PFR season totals: %d players restated, %d kept their per-game sums",
        len(use), len(out) - len(use),
    )
    return out.rename_axis("pfr_player_id").reset_index()


def games_ahead(totals: pd.DataFrame, schedule: pd.DataFrame, week: int) -> list[str]:
    """Teams whose season totals already include a game after ``week``.

    Totals have no week to cap, so a refresh between Thursday and Monday
    night would count games the other sources leave out."""
    reg = schedule[(schedule["game_type"] == "REG") & (schedule["week"] <= week)]
    played = pd.concat([reg["home_team"], reg["away_team"]]).value_counts()
    single = totals[~_is_combined(totals["tm"])]
    most = single.groupby("tm")["g"].max()
    return sorted(t for t, g in most.items() if t in played.index and g > played[t])


__all__ = ["DEF_TOTALS", "RUSH_TOTALS", "games_ahead", "per_player", "restate"]
