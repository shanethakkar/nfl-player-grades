import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Grade, RangeBar } from "@/components/Grade";
import { MoreLink } from "@/components/MoreLink";
import { Portrait } from "@/components/Portrait";
import { SeasonExplorer } from "@/components/SeasonExplorer";
import { getBoard } from "@/lib/data/board";
import { getPlayer, getPlayerSlugs, type PlayerProfile } from "@/lib/data/player";
import { getSeasons } from "@/lib/data/seasons";
import { fmtGrade, ordinal } from "@/lib/grade";
import { boardHref, teamHref } from "@/lib/paths";
import { position } from "@/lib/positions";
import { TEAMS } from "@/lib/teams";

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getPlayerSlugs()).map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPlayer((await params).slug);
  if (!p) return {};
  const now = p.seasons[0];
  const job = position(now.position).one;
  return {
    title: p.name,
    description:
      now.rating != null
        ? `${p.name} is rated ${fmtGrade(now.rating)} among NFL ${position(now.position).many.toLowerCase()} for ${now.season}. See his grade for every season and what's behind it.`
        : `Season grades for ${job} ${p.name}, and what's behind them.`,
  };
}

function facts(p: PlayerProfile): string[] {
  const out: string[] = [];
  if (p.birthDate) {
    const age = Math.floor((Date.now() - Date.parse(p.birthDate)) / (365.25 * 86_400_000));
    if (age < 46) out.push(`Age ${age}`);
  }
  if (p.height && p.weight) out.push(`${Math.floor(p.height / 12)}'${p.height % 12}", ${p.weight} lbs`);
  if (p.draft)
    out.push(
      p.draft.round ? `Drafted in round ${p.draft.round}, ${p.draft.year}` : `Undrafted, ${p.draft.year}`,
    );
  return out;
}

export default async function PlayerPage({ params }: Props) {
  const player = await getPlayer((await params).slug);
  if (!player) notFound();

  const [latest] = await getSeasons();
  const now = player.seasons[0];
  const info = position(now.position);
  const current = now.season === latest;
  const board = current && now.ratingRank ? await getBoard(latest, now.position) : [];
  const at = board.findIndex((r) => r.id === player.id);
  const start = Math.max(0, Math.min(at - 2, board.filter((r) => r.ranked).length - 5));
  const near = at < 0 ? [] : board.slice(start, start + 5);

  return (
    <main className="shell pt-4 sm:pt-8">
      <section className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:gap-8">
          <Portrait
            portrait={player.portrait}
            team={player.team}
            eager
            logoSize={96}
            className="h-36 w-36 rounded-3xl sm:h-52 sm:w-52"
          />
          <div className="min-w-0">
            <h1 className="h1">{player.name}</h1>
            <p className="mt-3 text-[18px]">
              {info.one[0].toUpperCase() + info.one.slice(1)}
              {player.team && (
                <>
                  ,{" "}
                  <Link
                    href={teamHref(player.team)}
                    className="underline decoration-white/30 underline-offset-4 hover:decoration-white"
                  >
                    {TEAMS[player.team]?.name}
                  </Link>
                </>
              )}
            </p>
            <ul className="mt-1.5 flex flex-wrap gap-x-5 text-soft">
              {facts(player).map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        </div>

        {now.rating != null ? (
          <div>
            <div className="flex items-end justify-between gap-6">
              <div>
                <h2 className="text-[18px] font-semibold">
                  {current ? "Rating" : `Last rating, ${now.season}`}
                </h2>
                <Grade value={now.rating} className="mt-1 block text-[104px] sm:text-[132px]" />
              </div>
              <p className="pb-3 text-right text-soft">
                {now.ratingRank ? (
                  <>
                    <span className="block text-[24px] font-semibold leading-tight text-ink">
                      {ordinal(now.ratingRank)}
                    </span>
                    of {now.field} {info.many.toLowerCase()}
                  </>
                ) : (
                  `Not enough snaps in ${now.season} to be ranked`
                )}
              </p>
            </div>
            <div className="mt-5">
              <RangeBar rating={now.rating} low={now.low!} high={now.high!} thick />
            </div>
            <p className="mt-4 text-soft">
              Most likely between {fmtGrade(now.low)} and {fmtGrade(now.high)}, based on{" "}
              {now.seasonsUsed === 1 ? "one season" : `${now.seasonsUsed} seasons`}. The line marks an
              average starter, 75.
            </p>
          </div>
        ) : (
          <p className="max-w-[44ch] text-soft">
            {player.name} hasn&rsquo;t played enough lately for an overall rating. His season grades are
            below.
          </p>
        )}
      </section>

      <section className="mt-16 sm:mt-24">
        <h2 className="h2 mb-7">{player.seasons.length > 1 ? "Season by season" : `${now.season} season`}</h2>
        <SeasonExplorer seasons={player.seasons} />
      </section>

      {near.length > 1 && (
        <section className="mt-16 sm:mt-24">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <h2 className="h2">Where he ranks</h2>
            <MoreLink href={boardHref(now.position)}>All {info.many.toLowerCase()}</MoreLink>
          </div>
          <ol className="mt-6">
            {near.map((r) => {
              const self = r.id === player.id;
              return (
                <li key={r.id}>
                  <Link
                    href={r.href as never}
                    aria-current={self ? "page" : undefined}
                    className={`row-link -mx-3 grid grid-cols-[28px_auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl px-3 py-2.5 sm:grid-cols-[28px_auto_minmax(0,1fr)_minmax(0,1fr)_56px] ${self ? "bg-surface" : ""}`}
                  >
                    <span className="tabular-nums text-dim">{r.rank}</span>
                    <Portrait portrait={r.portrait} team={r.team} className="h-11 w-11 rounded-xl" logoSize={26} />
                    <span className={`truncate ${self ? "font-semibold" : "font-medium"}`}>{r.name}</span>
                    <span className="max-sm:hidden">
                      <RangeBar rating={r.rating!} low={r.low!} high={r.high!} />
                    </span>
                    <Grade value={r.rating} className="text-right text-[24px]" />
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </main>
  );
}
