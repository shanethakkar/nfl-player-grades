import type { Metadata } from "next";

import { ProBowlField } from "@/components/ProBowlField";
import { ProBowlSwaps } from "@/components/ProBowlSwaps";
import { getProBowl, getSwaps, PRO_BOWL_SEASON } from "@/lib/data/pro-bowl";

const title = "Who should have made the Pro Bowl?";

export const metadata: Metadata = {
  title,
  description: `Every ${PRO_BOWL_SEASON} Pro Bowl pick against the grades: who was snubbed, by how much, and which stats say so.`,
  alternates: { canonical: "/pro-bowl" },
};

export default async function ProBowlPage() {
  const positions = await getProBowl();
  return (
    <main className="shell pt-6 sm:pt-10">
      <h1 className="h1">{title}</h1>
      <section className="mt-8 sm:mt-10">
        <ProBowlField positions={positions} />
      </section>
      <section className="mt-24 sm:mt-32">
        <h2 className="h2">Swaps the grades would make</h2>
        <ProBowlSwaps swaps={getSwaps(positions).slice(0, 10)} />
      </section>
    </main>
  );
}
