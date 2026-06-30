"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Search,
  Images,
  ScanSearch,
  Brain,
  CheckCircle2,
  PackageCheck,
} from "lucide-react";

import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/search", label: "Search", icon: Search },
  { href: "/preview", label: "Preview", icon: Images },
  { href: "/detection", label: "Sign Detection", icon: ScanSearch },
  { href: "/ai-analysis", label: "AI Analysis", icon: Brain },
  { href: "/final-review", label: "Final Review", icon: CheckCircle2 },
  { href: "/processed", label: "Processed", icon: PackageCheck },
];

export function Nav() {
  const pathname = usePathname();

  return (
    <nav className="flex h-full w-60 shrink-0 flex-col border-r bg-card">
      <div className="px-5 py-5">
        <h1 className="text-lg font-semibold leading-tight">
          Road Sign
          <span className="block text-sm font-normal text-muted-foreground">
            Image Collector
          </span>
        </h1>
      </div>
      <div className="flex flex-col gap-1 px-3">
        {LINKS.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export default Nav;
