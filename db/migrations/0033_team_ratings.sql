-- Team Overall (ADR-0039): how good a team is now, beside team_grades, which
-- says how it did in one season. The team counterpart of player_ratings.

CREATE TABLE team_ratings (
    team_id            INTEGER          NOT NULL REFERENCES teams(team_id),
    season             SMALLINT         NOT NULL,
    rating             DOUBLE PRECISION NOT NULL,
    rating_low         DOUBLE PRECISION NOT NULL,
    rating_high        DOUBLE PRECISION NOT NULL,
    points             DOUBLE PRECISION NOT NULL,
    offense_points     DOUBLE PRECISION NOT NULL,
    defense_points     DOUBLE PRECISION NOT NULL,
    st_points          DOUBLE PRECISION NOT NULL,
    quarterback_points DOUBLE PRECISION NOT NULL,
    quarterback_id     INTEGER          REFERENCES players(player_id) ON DELETE SET NULL,
    through_week       SMALLINT,
    PRIMARY KEY (team_id, season)
);

COMMENT ON COLUMN team_ratings.points IS
    'Points better than an average team on a neutral field. The four *_points columns add up to it.';
COMMENT ON COLUMN team_ratings.quarterback_points IS
    'What the current quarterback adds over the ones who played the games behind the rating.';
COMMENT ON COLUMN team_ratings.rating_low IS
    'One posterior SD below the rating. The true level falls inside the range about two times in three.';
