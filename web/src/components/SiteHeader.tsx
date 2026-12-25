import Link from "next/link";

import { HeaderSearch } from "./HeaderSearch";
import { Logo } from "./Logo";
import { NavLinks } from "./NavLinks";

export function SiteHeader() {
  return (
    <header className="shell flex h-16 items-center gap-4 max-[349px]:gap-2.5 sm:h-20 sm:gap-8">
      <Link href="/" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full">
        <Logo />
        <span className="display text-[17px] max-[430px]:sr-only">NFL Player Grades</span>
      </Link>
      <NavLinks />
      <div className="ml-auto">
        <HeaderSearch />
      </div>
    </header>
  );
}
