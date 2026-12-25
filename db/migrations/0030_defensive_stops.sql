-- Stops and playing time for the LB, CB and S Formulas (ADR-0036).

CREATE TABLE defensive_stops (
    player_id   INTEGER  NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
    season      SMALLINT NOT NULL,
    run_stops   REAL     NOT NULL,
    pass_stops  REAL     NOT NULL,
    team_snaps  INTEGER  NOT NULL,
    PRIMARY KEY (player_id, season)
);
CREATE INDEX defensive_stops_season_idx ON defensive_stops (season);

COMMENT ON COLUMN defensive_stops.run_stops IS
    'Tackles on runs that lost the offense expected points; an assist counts half.';
COMMENT ON COLUMN defensive_stops.pass_stops IS
    'The same on dropbacks, sacks excluded.';
COMMENT ON COLUMN defensive_stops.team_snaps IS
    'His defense''s snaps in the games he played on defense.';
