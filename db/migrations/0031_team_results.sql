-- Team grades v2 (ADR-0037): snaps by team, and team results in the grade.

CREATE TABLE player_team_snaps (
    player_id      INTEGER  NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
    season         SMALLINT NOT NULL,
    team_id        INTEGER  NOT NULL REFERENCES teams(team_id) ON DELETE CASCADE,
    snaps_offense  INTEGER  NOT NULL,
    snaps_defense  INTEGER  NOT NULL,
    snaps_special  INTEGER  NOT NULL,
    PRIMARY KEY (player_id, season, team_id)
);
CREATE INDEX player_team_snaps_season_idx ON player_team_snaps (season, team_id);

COMMENT ON TABLE player_team_snaps IS
    'Regular-season snaps for each team a player appeared for. player_seasons keeps one row, at his last team.';

ALTER TABLE team_grades
    ADD COLUMN offense_epa       DOUBLE PRECISION,
    ADD COLUMN defense_epa       DOUBLE PRECISION,
    ADD COLUMN offense_players_z DOUBLE PRECISION,
    ADD COLUMN defense_players_z DOUBLE PRECISION;

COMMENT ON COLUMN team_grades.offense_epa IS
    'Expected points added per play above average, adjusted for the defenses faced.';
COMMENT ON COLUMN team_grades.defense_epa IS
    'Expected points saved per play above average, adjusted for the offenses faced.';
COMMENT ON COLUMN team_grades.offense_players_z IS
    'The player-grade half of the offense grade, before results are mixed in.';
COMMENT ON COLUMN team_grades.defense_players_z IS
    'The player-grade half of the defense grade, before results are mixed in.';
