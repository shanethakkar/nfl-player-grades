"""Pixel portraits of the players the site shows.

1. Pick players: everyone ranked this season, plus every current starter. Offensive linemen aren't shown, so they're left out.
2. Look up each player's NFL headshot in the nflverse players file.
3. Draw it with Replicate `fofr/face-to-many`, in his team's colours and with
   the skin tone measured in the photo.
4. Remove the background with `851-labs/background-remover`.
5. Save web/public/portraits/{gsis_id}.webp, and record the team whose jersey
   it shows in web/src/lib/portraits.json. The site only shows a portrait
   while the player is on that team.

A player who already has a portrait in his current jersey is skipped, so a
rerun only draws who is new or has changed teams. A portrait costs about half
a cent.

Check new portraits by eye, above all the ones it warns about, and draw bad
ones again with `--gsis-id ... --force --seed <another number>`.
"""

from __future__ import annotations

import json
import logging
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image
from sqlalchemy import text
from sqlalchemy.engine import Connection

from nfl_grades.config import settings
from nfl_grades.db import get_engine, pipeline_run
from nfl_grades.ingest._cache import cache_or_fetch

logger = logging.getLogger(__name__)

# --- Constants --------------------------------------------------------------

FACE_TO_MANY = (
    "fofr/face-to-many:"
    "35cea9c3164d9fb7fbd48b51503eabdb39c9d04fdaef9a68f368bed8087ec5f9"
)
BG_REMOVER = (
    "851-labs/background-remover:"
    "a029dff38972b5fda4ec5d75d7d1cd25aeff621d2cf4946a41055d7db66b80bc"
)

API = "https://api.replicate.com/v1"

# Replicate allows accounts with less than $5 of credit 6 requests a minute.
REQUESTS_PER_MINUTE = 5
WORKERS = 8

# Portraits are keyed by gsis_id, the league's own player ID, because
# player_id differs between databases.
WEB_DIR = Path(__file__).resolve().parents[4] / "web"
PORTRAITS_DIR = WEB_DIR / "public" / "portraits"
TEAMS_PATH = WEB_DIR / "src" / "lib" / "portraits.json"
PORTRAIT_SIZE = 320


# --- Prompt templating -----------------------------------------------------

# Natural-language team color descriptors. Hand-curated rather than derived
# from teams.primary_color hex codes because SDXL prompts work better with
# color names ("navy blue and red") than RGB triplets. Tuple = (jersey
# primary, accent/stripe descriptor).
TEAM_PROMPT_COLORS: dict[str, tuple[str, str]] = {
    "ARI": ("red and white", "white shoulder accents"),
    "ATL": ("red and black", "white shoulder accents"),
    "BAL": ("purple and black", "gold shoulder accents"),
    "BUF": ("navy blue and red", "white shoulder stripes"),
    "CAR": ("light blue and black", "white shoulder accents"),
    "CHI": ("navy blue and orange", "white shoulder accents"),
    "CIN": ("orange and black", "black tiger stripes"),
    "CLE": ("brown and orange", "white shoulder accents"),
    "DAL": ("navy blue and silver", "white shoulder stripes"),
    "DEN": ("navy blue and orange", "white shoulder accents"),
    "DET": ("light blue and silver", "white shoulder accents"),
    "GB":  ("dark green and gold", "white shoulder accents"),
    "HOU": ("navy blue and red", "white shoulder accents"),
    "IND": ("royal blue and white", "white shoulder accents"),
    "JAX": ("teal and black", "gold shoulder accents"),
    "KC":  ("red and gold", "white shoulder stripes"),
    "LA":  ("royal blue and yellow", "white shoulder accents"),
    "LAC": ("powder blue and yellow", "white shoulder accents"),
    "LV":  ("black and silver", "silver shoulder accents"),
    "MIA": ("aqua teal and orange", "white shoulder accents"),
    "MIN": ("purple and gold", "white shoulder accents"),
    "NE":  ("navy blue and red", "white shoulder stripes"),
    "NO":  ("black and gold", "gold shoulder accents"),
    "NYG": ("royal blue and red", "white shoulder accents"),
    "NYJ": ("dark green and white", "white shoulder accents"),
    "PHI": ("dark green and silver", "white shoulder accents"),
    "PIT": ("black and gold", "yellow shoulder accents"),
    "SEA": ("navy blue and bright green", "white shoulder accents"),
    "SF":  ("red and gold", "white shoulder stripes"),
    "TB":  ("red and pewter", "orange shoulder accents"),
    "TEN": ("navy blue and light blue", "white shoulder accents"),
    "WAS": ("burgundy and gold", "white shoulder accents"),
}

POSITION_NAMES: dict[str, str] = {
    "QB":   "quarterback",
    "RB":   "running back",
    "WR":   "wide receiver",
    "TE":   "tight end",
    "OL":   "offensive lineman",
    "CB":   "cornerback",
    "S":    "safety",
    "EDGE": "edge rusher",
    "iDL":  "interior defensive lineman",
    "LB":   "linebacker",
    "K":    "kicker",
    "P":    "punter",
}

PROMPT_VERSION = "H"

NEGATIVE_PROMPT = (
    "collared shirt, dress shirt, photograph, photorealistic, blurry, "
    "deformed teeth, weird smile, thin neck, extra fingers, low quality, "
    "dyed hair, colored hair, tinted skin, painted face, face paint, "
    "body paint, color bleed, color tint, color spill, gradient face"
)


# Left to itself the model lightens dark skin, so the prompt names the tone
# measured in the photo: (CIELAB lightness below, words). From 49
# up, dimly lit photos of white players overlap, so those get no hint.
SKIN_TONES = (
    (32, "very dark brown skin"),
    (41, "dark brown skin"),
    (48, "brown skin"),
)


def _skin_lightness(photo: Image.Image) -> float:
    """Median CIELAB lightness of the cheeks and nose in an NFL headshot."""
    w, h = photo.size
    left = (w - min(w, h)) / 2
    side = min(w, h)
    box = (left + 0.42 * side, 0.36 * side, left + 0.58 * side, 0.46 * side)
    rgb = np.asarray(photo.convert("RGB").crop(tuple(map(round, box)))) / 255
    linear = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    y = float(np.median(linear @ [0.2126, 0.7152, 0.0722]))
    return 116 * y ** (1 / 3) - 16 if y > 0.008856 else 903.3 * y


def _build_prompt(
    position_label: str, team_abbr: str, skin_lightness: float
) -> tuple[str, str]:
    """The prompt and negative prompt for one player."""
    position_name = POSITION_NAMES.get(position_label, position_label.lower())
    colors, accent = TEAM_PROMPT_COLORS.get(
        team_abbr, ("team colors", "team-color shoulder accents")
    )
    skin = next((words for top, words in SKIN_TONES if skin_lightness < top), None)
    prompt = (
        f"16-bit pixel art portrait of an NFL {position_name}, head and "
        "shoulders, retro video game character art, "
        f"({skin or 'natural skin tone'}:1.3), "
        f"(natural hair color:1.3). Football jersey colored {colors} with "
        f"{accent}. Plain background."
    )
    negative = NEGATIVE_PROMPT
    if skin:
        negative += ", (pale skin, light skin, orange skin:1.2), overexposed face"
    return prompt, negative


# --- Player resolution -----------------------------------------------------


@dataclass(frozen=True)
class HeadshotTarget:
    full_name: str
    position: str
    team_abbr: str
    gsis_id: str
    source_url: str


def _load_targets(
    conn: Connection,
    *,
    season: int,
    position: str | None,
    gsis_ids: tuple[str, ...],
) -> list[HeadshotTarget]:
    """Players to draw. Naming `gsis_ids` overrides the other filters."""
    rows = conn.execute(
        text(
            """
            WITH chart AS (
                SELECT DISTINCT ON (dc.player_id)
                       dc.player_id, t.abbr,
                       dc.depth_order <= CASE WHEN dc.position = 'WR' THEN 3 ELSE 1 END
                           AS starts
                FROM depth_charts dc
                JOIN teams t USING (team_id)
                WHERE dc.season = :season AND dc.week = 99
                  AND dc.position NOT IN
                      ('LT', 'LG', 'C', 'RG', 'RT', 'LS', 'H', 'KR', 'PR', 'FB')
                ORDER BY dc.player_id, dc.depth_order
            )
            SELECT p.gsis_id, p.full_name,
                   COALESCE(r.position, p.position) AS position,
                   COALESCE(chart.abbr, sg.team_abbr) AS team_abbr,
                   COALESCE(r.ranked, FALSE)
                       OR COALESCE(chart.starts, FALSE) AS shown
            FROM players p
            LEFT JOIN chart USING (player_id)
            LEFT JOIN LATERAL (
                SELECT position, ranked FROM player_ratings pr
                WHERE pr.player_id = p.player_id AND pr.season = :season
                ORDER BY pr.ranked DESC, pr.rating DESC LIMIT 1
            ) r ON TRUE
            LEFT JOIN LATERAL (
                SELECT team_abbr FROM season_grades g
                WHERE g.player_id = p.player_id AND g.season = :season LIMIT 1
            ) sg ON TRUE
            WHERE p.gsis_id IS NOT NULL
            ORDER BY p.full_name
            """
        ),
        {"season": season},
    ).mappings()

    players = cache_or_fetch("players")
    if hasattr(players, "to_pandas"):
        players = players.to_pandas()
    with_url = players[["gsis_id", "headshot"]].dropna()
    urls = dict(zip(with_url["gsis_id"], with_url["headshot"], strict=True))

    targets = []
    for r in rows:
        if gsis_ids:
            if r["gsis_id"] not in gsis_ids:
                continue
        elif not r["shown"] or (position and r["position"] != position):
            continue
        url = urls.get(r["gsis_id"])
        if not url or not r["team_abbr"]:
            logger.warning("no headshot or team for %s", r["full_name"])
            continue
        targets.append(
            HeadshotTarget(r["full_name"], r["position"], r["team_abbr"], r["gsis_id"], url)
        )
    return targets


# --- Image processing ------------------------------------------------------


def _square_crop(img: Image.Image, top_bias: float = 0.10) -> Image.Image:
    """Crop to a square with a slight upward bias (face occupies the
    upper-third of NFL headshots; pure-center crop wastes pixels on chest)."""
    w, h = img.size
    side = min(w, h)
    left = (w - side) // 2
    top = max(0, int((h - side) * (0.5 - top_bias)))
    return img.crop((left, top, left + side, top + side))


def _download(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read()


class _Pace:
    """Spaces new requests out evenly across threads."""

    def __init__(self, per_minute: int) -> None:
        self._gap = 60 / per_minute
        self._lock = threading.Lock()
        self._next = 0.0

    def wait(self) -> None:
        with self._lock:
            at = max(time.monotonic(), self._next)
            self._next = at + self._gap
        time.sleep(max(0.0, at - time.monotonic()))

    def slow_down(self) -> None:
        """Drop to the pace Replicate allows every account."""
        with self._lock:
            self._gap = max(self._gap, 60 / REQUESTS_PER_MINUTE)
            self._next = max(self._next, time.monotonic() + self._gap)


def _run_model(pace: _Pace, model: str, inputs: dict[str, object]) -> str:
    """Run a Replicate model and return the URL of its image."""

    def call(url: str, body: dict[str, object] | None = None) -> dict:
        req = urllib.request.Request(
            url,
            data=json.dumps(body).encode() if body else None,
            headers={
                "Authorization": f"Bearer {settings.replicate_api_token}",
                "Content-Type": "application/json",
                "User-Agent": "nflgrades",
            },
        )
        with urllib.request.urlopen(req, timeout=60) as resp:
            return json.load(resp)

    body = {"version": model.split(":")[1], "input": inputs}
    for attempt in range(8):
        pace.wait()
        try:
            job = call(f"{API}/predictions", body)
            break
        except urllib.error.HTTPError as exc:
            if exc.code != 429 or attempt == 7:
                raise
            pace.slow_down()
    deadline = time.monotonic() + 600
    while job["status"] in ("starting", "processing"):
        if time.monotonic() > deadline:
            raise TimeoutError(f"prediction {job['id']} is still running")
        time.sleep(3)
        try:
            job = call(f"{API}/predictions/{job['id']}")
        except (urllib.error.URLError, TimeoutError):
            continue  # a dropped check; the prediction is still running
    if job["status"] != "succeeded":
        raise RuntimeError(f"prediction {job['status']}: {job.get('error')}")
    output = job["output"]
    return output[0] if isinstance(output, list) else output


# --- Replicate calls -------------------------------------------------------


DEFAULT_SEED = 99


def _leftover_background(img: Image.Image) -> float:
    """Share of the area beside the head that isn't transparent. Big hair
    counts too."""
    solid = np.asarray(img.getchannel("A").resize((160, 160))) > 128
    return float(np.concatenate([solid[8:80, :34], solid[8:80, 126:]], axis=1).mean())


def _draw(pace: _Pace, target: HeadshotTarget, seed: int) -> Image.Image:
    # The original files hide scraps of the old backdrop behind their
    # transparency, and the model draws them. Resized copies are plain black
    # there.
    photo = target.source_url.replace("f_auto,q_auto", "f_png,w_1024")
    lightness = _skin_lightness(Image.open(BytesIO(_download(photo))))
    prompt, negative = _build_prompt(target.position, target.team_abbr, lightness)
    drawn = _run_model(
        pace,
        FACE_TO_MANY,
        {
            "image": photo,
            "style": "Pixels",
            "prompt": prompt,
            "negative_prompt": negative,
            "prompt_strength": 4.5,
            "denoising_strength": 0.65,
            "instant_id_strength": 0.85,
            "control_depth_strength": 0.6,
            "seed": seed,
        },
    )
    cut_out = _run_model(pace, BG_REMOVER, {"image": drawn})
    img = Image.open(BytesIO(_download(cut_out))).convert("RGBA")
    return _square_crop(img).resize(
        (PORTRAIT_SIZE, PORTRAIT_SIZE), Image.Resampling.LANCZOS
    )


# --- Which jersey each portrait shows --------------------------------------


def _load_teams() -> dict[str, str]:
    if not TEAMS_PATH.exists():
        return {}
    return json.loads(TEAMS_PATH.read_text(encoding="utf-8"))


def _save_teams(teams: dict[str, str]) -> None:
    TEAMS_PATH.write_text(
        json.dumps(teams, indent=0, sort_keys=True) + "\n", encoding="utf-8"
    )


# --- Public entrypoint -----------------------------------------------------


@dataclass(frozen=True)
class RunResult:
    targeted: int
    generated: int
    skipped_existing: int
    failed: int


def run(
    *,
    season: int,
    position: str | None = None,
    gsis_ids: tuple[str, ...] = (),
    limit: int | None = None,
    force: bool = False,
    seed: int = DEFAULT_SEED,
    per_minute: int = REQUESTS_PER_MINUTE,
) -> RunResult:
    """Draw the portraits that are missing. See the module docstring."""
    if not settings.replicate_api_token:
        raise RuntimeError("REPLICATE_API_TOKEN not set in .env")

    if force and not (gsis_ids or position):
        raise ValueError("force needs gsis_ids or a position; it would redraw everyone")

    PORTRAITS_DIR.mkdir(parents=True, exist_ok=True)
    teams = _load_teams()

    with pipeline_run("ingest:pixel_headshots", season=season) as handle:
        with get_engine().connect() as conn:
            targets = _load_targets(
                conn, season=season, position=position, gsis_ids=gsis_ids
            )
        todo = [
            t
            for t in targets
            if force
            or teams.get(t.gsis_id) != t.team_abbr
            or not (PORTRAITS_DIR / f"{t.gsis_id}.webp").exists()
        ]
        skipped = len(targets) - len(todo)
        todo = todo[:limit]
        logger.info("drawing %d of %d players", len(todo), len(targets))

        pace = _Pace(per_minute)
        generated = failed = 0
        with ThreadPoolExecutor(WORKERS) as pool:
            jobs = {pool.submit(_draw, pace, t, seed): t for t in todo}
            for job in as_completed(jobs):
                t = jobs[job]
                try:
                    img = job.result()
                except Exception as exc:  # noqa: BLE001 - log and carry on
                    logger.error("%s failed: %s", t.full_name, exc)
                    failed += 1
                    continue
                if _leftover_background(img) > 0.04:
                    logger.warning("%s: big hair or leftover background?", t.full_name)
                partial = PORTRAITS_DIR / f"{t.gsis_id}.tmp"
                img.save(partial, "WEBP", quality=82, method=6)
                partial.replace(PORTRAITS_DIR / f"{t.gsis_id}.webp")
                teams[t.gsis_id] = t.team_abbr
                _save_teams(teams)
                generated += 1
                logger.info("%d/%d %s", generated + failed, len(todo), t.full_name)

        handle.rows_written = generated
        handle.note(
            f"generated={generated} skipped_existing={skipped} "
            f"failed={failed} prompt_version={PROMPT_VERSION}"
        )
    return RunResult(len(targets), generated, skipped, failed)


__all__ = ["RunResult", "run", "PROMPT_VERSION"]
