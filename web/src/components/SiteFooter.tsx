import Link from "next/link";

const LINK = "underline decoration-white/25 underline-offset-4 hover:decoration-white";

export function SiteFooter() {
  return (
    <footer className="shell mt-24 pb-12 pt-10 text-[15px] text-soft sm:mt-32">
      <div className="flex flex-col gap-6 border-t border-line pt-8 sm:flex-row sm:justify-between">
        <p className="max-w-[56ch]">
          Built by{" "}
          <a href="https://shanethakkar.com" className={LINK}>
            Shane Thakkar
          </a>{" "}
          from public data by{" "}
          <a href="https://github.com/nflverse" className={LINK}>
            nflverse
          </a>
          , Next Gen Stats and Pro Football Reference. Not affiliated with the NFL.
        </p>
        <ul className="flex shrink-0 gap-6">
          <li>
            <Link href="/methodology" className={LINK}>
              How it works
            </Link>
          </li>
          <li>
            <a href="https://github.com/shanethakkar/nfl-player-grades" className={LINK}>
              Code
            </a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
