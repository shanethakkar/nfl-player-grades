import Link from "next/link";

import { Logo } from "./Logo";

const LINK = "underline decoration-white/25 underline-offset-4 hover:decoration-white";

export function SiteFooter() {
  return (
    <footer className="shell mt-24 pb-12 pt-10 text-[15px] text-soft sm:mt-32">
      <div className="flex flex-col gap-6 border-t border-line pt-8 sm:flex-row sm:justify-between">
        <div>
          <Link href="/" className="mb-3 inline-flex items-center gap-2.5 text-ink">
            <Logo />
            <span className="display text-[17px]">NFL Player Grades</span>
          </Link>
          <p>
            Built by{" "}
            <a href="https://shanethakkar.com" className={LINK}>
              Shane Thakkar
            </a>{" "}
            with data from{" "}
            <a href="https://github.com/nflverse" className={LINK}>
              nflverse
            </a>
            . Not affiliated with the NFL.
          </p>
        </div>
        <ul className="flex shrink-0 gap-6 sm:self-end">
          <li>
            <Link href="/pro-bowl" className={LINK}>
              Pro Bowl
            </Link>
          </li>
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
