import { ArrowRight } from "lucide-react";
import Link from "next/link";

export function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href as never} className="control">
      {children}
      <ArrowRight size={17} aria-hidden />
    </Link>
  );
}
