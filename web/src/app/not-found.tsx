import type { Metadata } from "next";

import { Logo } from "@/components/Logo";
import { MoreLink } from "@/components/MoreLink";
import { SearchBox } from "@/components/SearchBox";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="shell max-w-[640px] pt-16 sm:pt-28">
      <Logo scale={6} className="mb-8" />
      <h1 className="h1">There&rsquo;s nothing at this address</h1>
      <p className="mb-8 mt-4 text-soft">
        If you were looking for a player, he may not have played enough to be graded.
      </p>
      <SearchBox />
      <div className="mt-6">
        <MoreLink href="/players">Top 100 players</MoreLink>
      </div>
    </main>
  );
}
