import Link from "next/link";

import { Grade } from "@/components/Grade";
import { MoreLink } from "@/components/MoreLink";
import { Portrait } from "@/components/Portrait";
import { SearchBox } from "@/components/SearchBox";
import { TeamLogo } from "@/components/TeamLogo";
import { getLeaders, getMovers, type Mover } from "@/lib/data/home";
import { getDefaultView, getSeasons } from "@/lib/data/seasons";
import { getTeamBoard } from "@/lib/data/team";
import { fmtGrade } from "@/lib/grade";
import { boardHref, teamHref } from "@/lib/paths";
import { position } from "@/lib/positions";
import { record } from "@/lib/record";
import { initial, lastName } from "@/lib/names";
import { nickname } from "@/lib/teams";

export default async function HomePage() {
  const [[season], view] = await Promise.all([getSeasons(), getDefaultView()]);
  const by = view === "overall" ? "rating" : "grade";
  const [leaders, movers, teams] = await Promise.all([
    getLeaders(season, 5, by),
    getMovers(season, 5),
    getTeamBoard(season).then((rows) => rows.toSorted((a, b) => b[by] - a[by])),
  ]);
  const cast = leaders.filter((l) => !["OL", "K", "P"].includes(l.position));

  return (
    <main className="shell">
      <section className="grid items-center gap-10 pt-6 sm:pt-10 lg:grid-cols-[minmax(0,9fr)_minmax(0,11fr)] lg:gap-14 lg:pt-6">
        <div>
          <h1 className="display text-[clamp(42px,6.2vw,80px)]">How good is every NFL player?</h1>
          <div className="mt-9 max-w-[480px]">
            <SearchBox />
          </div>
        </div>
        <ul className="grid grid-cols-3 gap-2 sm:gap-3">
          {cast.map(({ position: key, players: [p] }, i) => (
            <li key={key} className="arrive" style={{ "--i": i } as React.CSSProperties}>
              <Link
                href={p.href as never}
                className="group block overflow-hidden rounded-2xl bg-surface transition-colors hover:bg-raised"
              >
                <Portrait
                  portrait={p.portrait}
                  team={p.team}
                  eager
                  logoSize={72}
                  className="aspect-[5/4] w-full"
                />
                <span className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 p-2.5 sm:p-3.5">
                  <span className="text-[13px] leading-tight text-soft">{position(key).tab}</span>
                  <Grade value={p[by]} className="text-[22px] sm:row-span-2 sm:text-[32px]" />
                  <span className="truncate font-medium leading-snug max-sm:col-span-2 max-sm:mt-1">
                    <span className="max-sm:hidden lg:max-xl:hidden">{p.name.length > 14 ? initial(p.name) : p.name}</span>
                    <span className="text-[14px] sm:max-lg:hidden xl:hidden">{lastName(p.name)}</span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-24 sm:mt-32">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <h2 className="h2">{view === "overall" ? "Best overall at each position" : `Best at each position in ${season}`}</h2>
          <MoreLink href="/players">Top 100 players</MoreLink>
        </div>
        <ul className="mt-10 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {leaders.map(({ position: key, players }) => (
            <li key={key}>
              <Link
                href={boardHref(key)}
                className="group flex items-center justify-between border-b border-line pb-3"
              >
                <h3 className="text-[18px] font-semibold">
                  {position(key).many}
                  {key === "OL" && view === "overall" && <span className="font-normal text-soft"> {season}</span>}
                </h3>
                <span className="text-[15px] text-soft underline decoration-white/25 underline-offset-4 group-hover:text-ink">
                  All
                </span>
              </Link>
              <ol>
                {players.map((p, i) => (
                  <li key={p.id} className={i > 2 ? "max-sm:hidden" : ""}>
                    <Link
                      href={p.href as never}
                      className="row-link -mx-2 flex items-center gap-2.5 rounded-xl px-2 py-1.5"
                    >
                      <span className="min-w-0 grow truncate">
                        {key === "OL" && p.team ? nickname(p.team) : p.name}
                        {key !== "OL" && p.team && (
                          <span className="ml-2 text-[14px] text-dim">{p.team}</span>
                        )}
                      </span>
                      <Grade value={p[by] ?? p.grade} className="text-[19px]" />
                    </Link>
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-24 sm:mt-32">
        <h2 className="h2">Biggest changes in overall</h2>
        <div className="mt-8 grid gap-x-14 gap-y-10 lg:grid-cols-2">
          <Movers title="Up" movers={movers.up} season={season} />
          <Movers title="Down" movers={movers.down} season={season} />
        </div>
      </section>

      {teams.length > 0 && (
        <section className="mt-24 sm:mt-32">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <h2 className="h2">Top teams</h2>
            <MoreLink href="/teams">All 32 teams</MoreLink>
          </div>
          <ol className="mt-8 grid gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
            {teams.slice(0, 8).map((t) => (
              <li key={t.id}>
                <Link
                  href={teamHref(t.abbr)}
                  className="flex items-center gap-3 rounded-2xl bg-surface p-3 transition-colors hover:bg-raised sm:gap-4 sm:p-4"
                >
                  <TeamLogo abbr={t.abbr} size={44} />
                  <span className="min-w-0 grow">
                    <span className="block truncate font-medium">{nickname(t.abbr)}</span>
                    <span className="block text-[14px] text-soft">
                      {record(t)}
                    </span>
                  </span>
                  <Grade value={t[by]} className="text-[24px] sm:text-[28px]" />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}

function Movers({ title, movers, season }: { title: string; movers: Mover[]; season: number }) {
  return (
    <div>
      <h3 className="flex items-baseline justify-between border-b border-line pb-3 text-[18px] font-semibold">
        {title}
        <span className="text-[14px] font-normal text-soft">
          {season - 1} to {season}
        </span>
      </h3>
      <ul>
        {movers.map((m) => (
          <li key={m.id}>
            <Link
              href={m.href as never}
              className="row-link -mx-3 flex items-center gap-3 rounded-2xl px-3 py-2"
            >
              <Portrait portrait={m.portrait} team={m.team} className="h-11 w-11 rounded-xl" logoSize={26} />
              <span className="min-w-0 grow">
                <span className="block truncate font-medium">{m.name}</span>
                <span className="block text-[14px] leading-tight text-soft">
                  {position(m.position).tab}
                  {m.team && `, ${nickname(m.team)}`}
                </span>
              </span>
              <span className="grade text-[17px] text-dim">{fmtGrade(m.before)}</span>
              <span className="sr-only">to</span>
              <Grade value={m.now} className="w-9 text-right text-[24px]" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
