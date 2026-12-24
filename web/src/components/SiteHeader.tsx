import Link from "next/link";

import { HeaderSearch } from "./HeaderSearch";
import { NavLinks } from "./NavLinks";

export function SiteHeader() {
  return (
    <header className="shell flex h-16 items-center gap-4 sm:h-20 sm:gap-8">
      <Link href="/" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="" width={30} height={30} />
        <span className="display text-[17px] max-[430px]:sr-only">NFL Player Grades</span>
      </Link>
      <NavLinks />
      <div className="ml-auto">
        <HeaderSearch />
      </div>
    </header>
  );
}
