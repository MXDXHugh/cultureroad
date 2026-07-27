"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type DashboardLink = readonly [label: string, href: string];

export function DashboardNav({
  label,
  links,
}: {
  label: string;
  links: readonly DashboardLink[];
}) {
  const pathname = usePathname();

  return (
    <nav aria-label={label}>
      {links.map(([linkLabel, href], index) => {
        const isAnchor = href.includes("#");
        const baseHref = href.split("#")[0];
        const isCurrent = isAnchor
          ? pathname === baseHref && index === 0
          : pathname === href || (href !== "/dashboard/seeker" && href !== "/dashboard/recruiter" && pathname.startsWith(`${href}/`));

        return (
          <Link key={href} href={href} aria-current={isCurrent ? "page" : undefined}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            {linkLabel}
          </Link>
        );
      })}
    </nav>
  );
}
