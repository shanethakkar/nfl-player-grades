import type { Metadata } from "next";
import Link from "next/link";

import { PositionWeights } from "@/components/PositionWeights";
import { BANDS, SCALE_MAX, SCALE_MIN } from "@/lib/grade";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How NFL Player Grades rates players: the scale, what counts at each position, how well it holds up, and what it can't see.",
};

const LINK = "underline decoration-white/30 underline-offset-4 hover:decoration-white";

export default function MethodologyPage() {
  return (
    <main className="shell pt-6 sm:pt-10">
      <h1 className="h1 max-w-[16ch]">How the grades work</h1>

      <Section title="The scale">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {BANDS.map((b, i) => (
            <li key={b.min} className="rounded-2xl bg-surface p-4">
              <span className="block h-1.5 rounded-full" style={{ backgroundColor: b.hex }} />
              <span className="grade mt-4 block text-[24px]" style={{ color: b.hex }}>
                {i === 0
                  ? `${b.min}+`
                  : i === BANDS.length - 1
                    ? `Under ${BANDS[i - 1].min}`
                    : `${b.min}–${BANDS[i - 1].min - 1}`}
              </span>
              <span className="mt-1.5 block text-[15px] leading-snug text-soft">{b.label}</span>
            </li>
          ))}
        </ul>
        <Text>
          <p>
            Grades run from {SCALE_MIN} to {SCALE_MAX}, and an average starter is a 75. They compare players
            at the same position in the same season, so a 90 at safety and a 90 at quarterback mean the same
            distance from the pack. They don&rsquo;t mean the two are worth the same to a team.
          </p>
        </Text>
      </Section>

      <Section title="Overall and season grades">
        <Text>
          <p>
            A season grade says how a player played that year. It ignores everything before it.
          </p>
          <p>
            Overall is the best estimate of how good he is right now. It uses up to four seasons, counts
            recent ones more, and trusts a full season more than a partial one. A player with little on record
            starts near 75 and moves as the evidence builds. A regular keeps his overall through a season he mostly
            misses.
          </p>
          <p>
            Each overall comes with a likely range. About two times in three, his true level should fall inside it. A
            wide range means the data can&rsquo;t say much yet.
          </p>
        </Text>
      </Section>

      <Section title="What counts at each position">
        <PositionWeights />
        <Text>
          <p>
            These weights are my judgment. I compared a short list of options on the 2016 to 2022 seasons,
            kept the ones that held up best from one half of a season to the other, and checked them on 2023
            to 2025. Read them as roughly how important each stat is.
          </p>
        </Text>
      </Section>

      <Section title="Team grades">
        <Text>
          <p>
            A season grade says what a team did that year. It isn&rsquo;t built from its players&rsquo; grades. Offense and defense each
            average two numbers, both adjusted for opponents: expected points per play, and success rate, the
            share of plays that improved a team&rsquo;s chance to score.
          </p>
          <p>
            I tested 29 stats and several machine learning models on how well one half of a team&rsquo;s games
            predicted the other half. These two together came within a hair of the best model and are much
            easier to follow.
          </p>
          <p>
            Special teams counts every kick, punt and return. The season grade is 55% offense, 35% defense
            and 10% special teams. The grades by position on each team page come from its players and don&rsquo;t feed
            into the team grade.
          </p>
          <p>
            A team&rsquo;s overall says how good it is right now. It starts from last season, leans on this season
            more as games are played, and adjusts for the current quarterback when he isn&rsquo;t the one who
            played those games. It comes with a likely range, like a player&rsquo;s. Tested on games from 2023 to
            2026, it picked 66% of winners. The betting line picked 68%.
          </p>
          <p>
            Each team page splits the overall into points against an average team. A quarterback change gets its own
            bar when it&rsquo;s worth a point or more. The stats underneath are there for context and don&rsquo;t
            feed the grade.
          </p>
        </Text>
      </Section>

      <Section title="From a stat to a grade">
        <Text>
          <ol className="list-decimal space-y-4 pl-5 marker:text-dim">
            <li>
              Stats are measured per play or per snap. Playing time itself counts only for linebackers,
              cornerbacks and safeties, because it shows trust the other stats miss.
            </li>
            <li>
              Passing, rushing and receiving results are adjusted for the defenses faced. Defensive stats
              aren&rsquo;t adjusted for the offense, because the public data only comes as season totals.
            </li>
            <li>
              Small samples are pulled toward the average. How hard depends on how steady the stat has proven
              to be.
            </li>
            <li>Each stat is compared with everyone who played enough at the position.</li>
            <li>The stats are combined using the weights above and placed on the scale.</li>
          </ol>
        </Text>
      </Section>

      <Section title="How well it holds up">
        <Text>
          <p>
            I tested the overall grades by asking them to predict the next season&rsquo;s grade for 2023 to 2025. The
            correlation was 0.47, where 1 is perfect and 0 is no better than guessing. Using only the previous
            season&rsquo;s grade gives 0.42.
          </p>
          <p>
            Players change teams, get hurt and age, so nothing predicts the next season closely. Some positions
            are also harder to judge than others. Kickers, running backs and linebackers swing from year to
            year, so their overall grades stay closer to 75. Interior linemen and tight ends are the steadiest.
          </p>
        </Text>
      </Section>

      <Section title="What it can&rsquo;t see">
        <Text>
          <ul className="list-disc space-y-4 pl-5 marker:text-dim">
            <li>
              Blocking by one player. Offensive lines are graded as a unit, and tight ends, backs and
              receivers get no credit for blocking.
            </li>
            <li>
              Assignments. If a corner is beaten because a safety was late, the corner is charged with the
              yards.
            </li>
            <li>
              Teammates. A quarterback with a great line and great receivers looks better than he would
              elsewhere.
            </li>
            <li>Leadership, injuries played through, or anything else that isn&rsquo;t in the data.</li>
          </ul>
        </Text>
      </Section>

      <Section title="Data and updates">
        <Text>
          <p>
            Play-by-play, rosters and snap counts come from{" "}
            <a href="https://github.com/nflverse" className={LINK}>
              nflverse
            </a>
            . Tracking stats come from Next Gen Stats, and pressure, coverage and tackling stats from Pro
            Football Reference. Quarterbacks, backs, receivers, tight ends, kickers and punters go back to
            2016. Defenders and offensive lines start in 2018.
          </p>
          <p>
            Grades update every Wednesday during the season. All of the{" "}
            <a href="https://github.com/shanethakkar/nfl-player-grades" className={LINK}>
              code
            </a>{" "}
            is public. See the{" "}
            <Link href="/players" className={LINK}>
              current top 100
            </Link>
            .
          </p>
        </Text>
      </Section>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-16 grid gap-x-12 gap-y-6 border-t border-line pt-8 sm:mt-20 lg:grid-cols-[minmax(0,3fr)_minmax(0,9fr)]">
      <h2 className="text-[24px] font-semibold leading-tight tracking-[-0.015em]">{title}</h2>
      <div className="min-w-0 space-y-7">{children}</div>
    </section>
  );
}

function Text({ children }: { children: React.ReactNode }) {
  return <div className="max-w-[66ch] space-y-4 text-[17px] leading-relaxed text-ink/90">{children}</div>;
}
