import Link from "next/link";

import { BestByPosition } from "@/components/BestByPosition";
import { Grade } from "@/components/Grade";
import { MoreLink } from "@/components/MoreLink";
import { Portrait } from "@/components/Portrait";
import { SearchBox } from "@/components/SearchBox";
import { TeamLogo } from "@/components/TeamLogo";
import { getLeaders, getMovers, type Mover } from "@/lib/data/home";
import { getProBowl, topSnubs } from "@/lib/data/pro-bowl";
import { getDefaultView, getSeasons } from "@/lib/data/seasons";
import { getTeamBoard } from "@/lib/data/team";
import { fmtGrade } from "@/lib/grade";
import { teamHref } from "@/lib/paths";
import { position } from "@/lib/positions";
import { record } from "@/lib/record";
import { initial, lastName } from "@/lib/names";
import { nickname } from "@/lib/teams";

export default async function HomePage() {
  const [[season], view] = await Promise.all([getSeasons(), getDefaultView()]);
  const by = view === "overall" ? "rating" : "grade";
  const [leaders, movers, teams, snubs] = await Promise.all([
    getLeaders(season, 10, by),
    getMovers(season, 5),
    getTeamBoard(season).then((rows) => rows.toSorted((a, b) => b[by] - a[by])),
    getProBowl().then((positions) => topSnubs(positions).slice(0, 3)),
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
          <Link href="/pro-bowl" className="control mt-4 pl-2">
            <span aria-hidden className="flex">
              {snubs.map((p) => (
                <Portrait key={p.id} portrait={p.portrait} team={p.team} eager className="-mr-1.5 h-7 w-7 rounded-full ring-2 ring-raised" logoSize={16} />
              ))}
            </span>
            <span className="ml-1.5">Pro Bowl snubs</span>
          </Link>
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
        <BestByPosition
          title={view === "overall" ? "Best overall at each position" : `Best at each position in ${season}`}
          lists={leaders.map(({ position: key, players }) => ({
            position: key,
            players: players.map(({ id, name, href, team, portrait, ...p }) => ({
              id,
              name,
              href,
              team,
              portrait,
              grade: p[by] ?? p.grade,
            })),
          }))}
        />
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
