import Link from "next/link";

import type { Lineup, Starter } from "@/lib/data/lineup";
import { initial, lastName } from "@/lib/names";

import { Grade } from "./Grade";
import { Portrait } from "./Portrait";

/** A team's starters: on a field on large screens, in two lists on phones. */
export function Field({ lineup, lineGrade }: { lineup: Lineup; lineGrade: number | null }) {
  const l = lineup;
  const [wr1, wr2, slot] = l.receivers;
  const line = l.line.length > 0 && <Line line={l.line} grade={lineGrade} />;
  return (
    <>
      <div className="relative overflow-hidden rounded-3xl bg-[#101a14] px-4 py-7 max-lg:hidden">
        <div aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-white/25" />
        {[16, 32, 68, 84].map((top) => (
          <div key={top} aria-hidden className="absolute inset-x-0 h-px bg-white/[0.06]" style={{ top: `${top}%` }} />
        ))}
        <div className="relative space-y-5">
          <Row>
            <Players of={l.safeties} />
          </Row>
          <Row>
            <Players of={l.linebackers} />
          </Row>
          <Row wide>
            <Players of={l.corners.slice(0, 1)} />
            <div className="flex gap-3">
              <Players of={l.front} />
            </div>
            <Players of={l.corners.slice(1)} />
          </Row>
          <div className="h-3" />
          <Row wide>
            <Players of={[wr1, slot]} />
            {line}
            <Players of={[l.tightEnd, wr2]} />
          </Row>
          <Row>
            <Players of={[l.quarterback]} />
          </Row>
          <Row>
            <Players of={[l.runningBack]} />
          </Row>
          <div className="absolute bottom-0 right-0 flex gap-3">
            <Players of={[l.kicker, l.punter]} />
          </div>
        </div>
      </div>

      <div className="grid gap-10 sm:grid-cols-2 lg:hidden">
        <List title="Offense" of={[l.quarterback, l.runningBack, ...l.receivers, l.tightEnd]}>
          {line}
        </List>
        <List title="Defense" of={[...l.front, ...l.linebackers, ...l.corners, ...l.safeties]} />
        <List title="Special teams" of={[l.kicker, l.punter]} />
      </div>
    </>
  );
}

function Row({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`flex items-start ${wide ? "justify-between gap-3" : "justify-center gap-24"}`}>
      {children}
    </div>
  );
}

function Players({ of }: { of: (Starter | null | undefined)[] }) {
  return of.map((p) => p && <Spot key={p.id} p={p} />);
}

const shell = (p: Starter, className: string, children: React.ReactNode) =>
  p.href ? (
    <Link href={p.href as never} prefetch={false} className={`${className} transition-colors hover:bg-raised`}>
      {children}
    </Link>
  ) : (
    <span className={className}>{children}</span>
  );

const note = (p: Starter) => (p.ratingFrom ? `Rating from ${p.ratingFrom}` : undefined);

function Spot({ p }: { p: Starter }) {
  return shell(
    p,
    "flex w-[104px] flex-col overflow-hidden rounded-2xl bg-surface",
    <>
      <Portrait portrait={p.portrait} team={p.team} className="h-[62px] w-full" logoSize={38} />
      <span className="flex items-center justify-between gap-1 px-2.5 pt-1.5" title={note(p)}>
        <span className="text-[13px] text-soft">{p.spot}</span>
        <Grade value={p.rating} className="text-[18px]" />
      </span>
      <span className="truncate px-2.5 pb-2 text-[14px] font-medium leading-tight">{initial(p.name)}</span>
    </>,
  );
}

function Line({ line, grade }: { line: Starter[]; grade: number | null }) {
  return (
    <div className="rounded-2xl bg-surface p-4 lg:w-[430px]">
      <div className="flex items-center justify-between">
        <span className="font-medium">Offensive line</span>
        <Grade value={grade} className="text-[24px]" />
      </div>
      <ul className="mt-2.5 grid grid-cols-5 gap-2">
        {line.map((p) => (
          <li key={p.id} className="min-w-0">
            <span className="block text-[13px] text-dim">{p.spot}</span>
            <span className="block truncate text-[14px]" title={p.name}>
              {lastName(p.name)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function List({
  title,
  of,
  children,
}: {
  title: string;
  of: (Starter | null)[];
  children?: React.ReactNode;
}) {
  const players = of.filter((p) => p !== null);
  if (players.length === 0) return null;
  return (
    <div>
      <h3 className="border-b border-line pb-3 text-[18px] font-semibold">{title}</h3>
      <ul className="py-1">
        {players.map((p) => (
          <li key={p.id}>
            {shell(
              p,
              "-mx-2 flex items-center gap-3 rounded-2xl px-2 py-1.5",
              <>
                <Portrait portrait={p.portrait} team={p.team} className="h-11 w-11 rounded-xl" logoSize={26} />
                <span className="min-w-0 grow">
                  <span className="block truncate font-medium">{p.name}</span>
                  <span className="block text-[14px] leading-tight text-soft">{p.spot}</span>
                </span>
                <Grade value={p.rating} className="text-[22px]" />
              </>,
            )}
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}
