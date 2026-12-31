import type { Metadata } from "next";
import Link from "next/link";

import { Grade } from "@/components/Grade";
import { MatchDots } from "@/components/MatchDots";
import { Portrait } from "@/components/Portrait";
import { ProBowlPicks } from "@/components/ProBowlPicks";
import { getProBowl, PRO_BOWL_SEASON, topSnubs } from "@/lib/data/pro-bowl";
import { position } from "@/lib/positions";

export const metadata: Metadata = {
  title: "Pro Bowl picks vs. the grades",
  description: `Who made the Pro Bowl for the ${PRO_BOWL_SEASON} season, who the grades would have picked, and where they disagree.`,
  alternates: { canonical: "/pro-bowl" },
};

export default async function ProBowlPage() {
  const positions = await getProBowl();
  const snubs = topSnubs(positions);
  const match = positions.reduce((n, p) => n + p.both.length, 0);
  const spots = positions.reduce((n, p) => n + p.spots, 0);

  return (
    <main className="shell pt-6 sm:pt-10">
      <h1 className="h1 max-w-[16ch]">Pro Bowl picks vs. the grades</h1>

      {snubs.length > 0 && (
        <section className="mt-12 sm:mt-16">
          <h2 className="h2">Top grade at the position, not picked</h2>
          <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-6">
            {snubs.map((p) => (
              <li key={p.id}>
                <Link
                  href={p.href as never}
                  className="block overflow-hidden rounded-2xl bg-surface transition-colors hover:bg-raised"
                >
                  <Portrait portrait={p.portrait} team={p.team} eager logoSize={72} className="aspect-square w-full" />
                  <span className="block p-3.5">
                    <Grade value={p.grade} className="block text-[32px]" />
                    <span className="mt-2 block font-medium leading-snug">{p.name}</span>
                    <span className="block text-[14px] text-soft first-letter:uppercase">{position(p.position).one}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-20 sm:mt-28">
        <h2 className="h2">
          {match} of {spots} picks match
        </h2>
        <ul className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-x-14 lg:grid-cols-2">
          {positions.map((p) => (
            <li key={p.position} className="border-b border-line">
              <a
                href={`#${p.position.toLowerCase()}`}
                className="row-link -mx-3 flex min-h-12 items-center gap-3 sm:gap-4 rounded-xl px-3 max-sm:text-[15px]"
              >
                <span className="w-[118px] shrink-0 font-medium sm:w-44">{position(p.position).many}</span>
                <MatchDots match={p.both.length} spots={p.spots} className="min-w-0 grow" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-20 sm:mt-28">
        <ProBowlPicks positions={positions} />
      </section>

      <p className="mt-16 text-soft">
        Left out because they aren&rsquo;t graded individually: offensive linemen, fullbacks, returners, special teamers
        and long snappers.
      </p>
    </main>
  );
}
