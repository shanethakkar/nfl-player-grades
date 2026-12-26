import type { Metadata } from "next";

import { GradeSpread } from "@/components/GradeSpread";
import { StatStrips } from "@/components/StatStrips";
import { TwoGrades } from "@/components/TwoGrades";
import { getNextSeasons, getSpread, getStrips, getTwoGrades, TESTED } from "@/lib/data/how";
import { getSeasons } from "@/lib/data/seasons";
import { gradeHex, scalePercent } from "@/lib/grade";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How NFL Player Grades rates players: the scale, what counts at each position, how well it holds up, and what it can't see.",
};

const LINK = "underline decoration-white/30 underline-offset-4 hover:decoration-white";

const TEAM_PARTS = [
  { label: "Offense", share: 55, stats: ["EPA per play", "Success rate"] },
  { label: "Defense", share: 35, stats: ["EPA per play", "Success rate"] },
  { label: "Special teams", share: 10, stats: ["EPA per game"] },
];

/** Games from 2023 to 2026, each picked with only what was known before it (ADR-0039). */
const WINNERS = [
  { label: "Coin flip", share: 50 },
  { label: "NFL Player Grades", share: 66, ours: true },
  { label: "Betting line", share: 68 },
];

const BLIND_SPOTS = [
  {
    title: "Who made the block",
    text: "Offensive lines are graded as a unit. Tight ends, backs and receivers get no credit for blocking.",
  },
  { title: "Whose fault it was", text: "If a corner is beaten because a safety was late, the corner is charged with the yards." },
  { title: "Good teammates", text: "A great line and great receivers make a quarterback look better than he would elsewhere." },
  { title: "Leadership and playing hurt", text: "Neither one is in the data." },
];

export default async function MethodologyPage() {
  const [season] = await getSeasons();
  const [spread, two, strips, next] = await Promise.all([
    getSpread(season),
    getTwoGrades(season),
    getStrips(season),
    getNextSeasons(),
  ]);
  const players = Object.values(spread.counts).reduce((a, b) => a + b, 0);

  return (
    <main className="shell pt-6 sm:pt-10">
      <h1 className="h1">How the grades work</h1>

      <Section title="The scale" className="!mt-10 sm:!mt-14">
        <GradeSpread {...spread} label={`${players} players by ${season} grade. Most fall between 60 and 90.`} />
        <Text>
          <p>
            Players are only compared with others at their position that season. A 90 at safety and a 90 at
            quarterback aren&rsquo;t worth the same to a team.
          </p>
        </Text>
      </Section>

      <Section title="Season grade and Overall">
        <TwoGrades {...two} />
        <Text>
          <p>About two times in three, a player&rsquo;s true level should fall inside the shaded range.</p>
        </Text>
      </Section>

      <Section title="What counts at each position">
        <StatStrips positions={strips} />
        <Text>
          <p>
            Small samples are pulled toward the average. Passing, rushing and receiving are adjusted for the
            defenses faced. Defensive stats aren&rsquo;t adjusted for the offense, because the public numbers
            are season totals.
          </p>
          <p>
            The weights are my judgment. I kept the ones that held up best from one half of a season to the
            other on 2016 to 2022, then checked them on 2023 to 2025.
          </p>
        </Text>
      </Section>

      <Section title="Team grades">
        <ul className="space-y-3">
          {TEAM_PARTS.map((p) => (
            <li key={p.label} className="grid items-center gap-x-8 gap-y-2 sm:grid-cols-[190px_minmax(0,1fr)]">
              <span className="flex items-baseline justify-between text-[17px] font-medium">
                {p.label}
                <span className="font-semibold tabular-nums">{p.share}%</span>
              </span>
              <span className="flex h-14 items-center gap-3 whitespace-nowrap text-[15px]">
                <span className="flex h-full gap-0.5" style={{ width: `${(p.share / TEAM_PARTS[0].share) * 100}%` }}>
                  {p.stats.map((s, i) => (
                    <span
                      key={s}
                      className={`flex flex-1 items-center bg-raised ${i === 0 ? "rounded-l-xl" : ""} ${i === p.stats.length - 1 ? "rounded-r-xl" : ""}`}
                    >
                      {p.stats.length > 1 && <span className="px-2.5 max-[359px]:text-[13px] sm:px-4">{s}</span>}
                    </span>
                  ))}
                </span>
                {p.stats.length === 1 && p.stats[0]}
              </span>
            </li>
          ))}
        </ul>
        <Text>
          <p>
            EPA is expected points added. Success rate is the share of plays that improved a team&rsquo;s
            chance to score. Offense and defense are adjusted for opponents, and player grades don&rsquo;t
            count.
          </p>
          <p>
            A team&rsquo;s Overall starts from last season, leans on this season more as games are played, and
            adjusts when the quarterback changes.
          </p>
        </Text>
      </Section>

      <Section title="How well it holds up">
        <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2">
          <figure>
            <figcaption className="text-[17px] font-semibold">Winners picked by team Overall, 2023 to 2026</figcaption>
            <ul className="mt-6 space-y-5">
              {WINNERS.map((w) => (
                <li key={w.label}>
                  <span className={`flex justify-between ${w.ours ? "font-semibold" : "text-soft"}`}>
                    {w.label}
                    <span className="tabular-nums">{w.share}%</span>
                  </span>
                  <span className="mt-2 block h-5 rounded-r bg-raised">
                    <span
                      className={`block h-full rounded-r ${w.ours ? "bg-ink" : "bg-white/30"}`}
                      style={{ width: `${w.share}%` }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          </figure>
          <figure>
            <figcaption className="text-[17px] font-semibold">
              Players&rsquo; average grade a season later, {TESTED.from} to {TESTED.to}
            </figcaption>
            <ul className="mt-6 space-y-[13px]">
              {next.map((n) => (
                <li key={n.label} className="grid grid-cols-[132px_minmax(0,1fr)] items-center gap-4">
                  <span className="whitespace-nowrap text-soft">
                    Overall <span className="tabular-nums text-ink">{n.label}</span>
                  </span>
                  <span className="relative block h-7">
                    <span className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
                    <span
                      className="grade absolute top-1/2 grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-[15px] text-page"
                      style={{ left: `${scalePercent(n.grade)}%`, backgroundColor: gradeHex(n.grade) }}
                    >
                      {Math.round(n.grade)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </figure>
        </div>
        <Text>
          <p>
            Overall correlates with the next season&rsquo;s grade at 0.47. Last season&rsquo;s grade alone
            manages 0.42. Kickers, running backs and linebackers swing the most from year to year. Interior
            linemen and tight ends are the steadiest.
          </p>
        </Text>
      </Section>

      <Section title="What it can&rsquo;t see">
        <dl className="grid gap-x-16 gap-y-7 sm:grid-cols-2">
          {BLIND_SPOTS.map((b) => (
            <div key={b.title}>
              <dt className="text-[18px] font-semibold">{b.title}</dt>
              <dd className="mt-1 max-w-[46ch] text-soft">{b.text}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="Data">
        <dl>
          {[
            { name: "Updated", value: "Every Wednesday during the season" },
            { name: "Offense, kickers and punters", value: "2016 on" },
            { name: "Defense and offensive lines", value: "2018 on" },
            {
              name: "Play-by-play, rosters and snaps",
              value: (
                <a href="https://github.com/nflverse" className={LINK}>
                  nflverse
                </a>
              ),
            },
            { name: "Tracking stats", value: "Next Gen Stats" },
            { name: "Pressure, coverage and tackling", value: "Pro Football Reference" },
            {
              name: "Code",
              value: (
                <a href="https://github.com/shanethakkar/nfl-player-grades" className={LINK}>
                  GitHub
                </a>
              ),
            },
          ].map((d) => (
            <div key={d.name} className="grid gap-x-8 border-t border-line py-3.5 sm:grid-cols-[320px_minmax(0,1fr)]">
              <dt className="text-soft">{d.name}</dt>
              <dd>{d.value}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </main>
  );
}

function Section({ title, className = "", children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`mt-20 sm:mt-28 ${className}`}>
      <h2 className="h2 mb-8">{title}</h2>
      {children}
    </section>
  );
}

function Text({ children }: { children: React.ReactNode }) {
  return <div className="mt-8 max-w-[66ch] space-y-3 text-[17px] leading-relaxed text-ink/90">{children}</div>;
}
