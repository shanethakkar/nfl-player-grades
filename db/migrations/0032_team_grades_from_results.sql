-- Team grades v3 (ADR-0038): offense, defense and special teams are graded on
-- team results alone. Position grades stay as the breakdown and carry no weight.

ALTER TABLE team_grades
    DROP COLUMN offense_players_z,
    DROP COLUMN defense_players_z,
    ADD COLUMN offense_success DOUBLE PRECISION,
    ADD COLUMN defense_success DOUBLE PRECISION,
    ADD COLUMN st_epa          DOUBLE PRECISION;

COMMENT ON COLUMN team_grades.offense_success IS
    'Share of plays that gained expected points, above average and adjusted for the defenses faced.';
COMMENT ON COLUMN team_grades.defense_success IS
    'Share of plays stopped from gaining expected points, above average and adjusted for the offenses faced.';
COMMENT ON COLUMN team_grades.st_epa IS
    'Expected points per game from kicks, punts and returns, for minus against.';

ALTER TABLE team_grade_components DROP COLUMN weight;
