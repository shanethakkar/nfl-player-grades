-- Grading v2 (ADR-0032 to ADR-0035).
--
-- players.pff_position: PFF's career position code. Tells a stand-up edge
--   rusher listed at LB ('ED') from an off-ball linebacker ('LB').
-- pfr_def_coverage / pfr_def_coverage_s: tackling and pressure counts the
--   CB and S Formulas now use.
-- player_ratings: the multi-season Rating, one row per player per season.

ALTER TABLE players ADD COLUMN pff_position TEXT;

ALTER TABLE pfr_def_coverage
    ADD COLUMN comb_tackles   INTEGER,
    ADD COLUMN missed_tackles INTEGER;

ALTER TABLE pfr_def_coverage_s
    ADD COLUMN pressures INTEGER;

CREATE TABLE player_ratings (
    player_id    INTEGER NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
    season       INTEGER NOT NULL,
    position     TEXT    NOT NULL,
    rating       DOUBLE PRECISION NOT NULL,
    rating_low   DOUBLE PRECISION NOT NULL,
    rating_high  DOUBLE PRECISION NOT NULL,
    rating_z     DOUBLE PRECISION NOT NULL,
    percentile   DOUBLE PRECISION NOT NULL,
    n_seasons    SMALLINT NOT NULL,
    ranked       BOOLEAN  NOT NULL,
    through_week SMALLINT,
    PRIMARY KEY (player_id, season, position)
);
CREATE INDEX player_ratings_season_position_idx
    ON player_ratings (season, position, rating DESC);

COMMENT ON TABLE player_ratings IS
    'How good a player is as of a season: up to four seasons of grades, recent ones counting more (ADR-0034).';
COMMENT ON COLUMN player_ratings.rating_low IS
    'Bottom of the likely range (one posterior SD below).';
