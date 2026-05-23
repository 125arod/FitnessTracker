import Link from "next/link";
import { Activity, Dumbbell, History, ListPlus, Settings, UserCircle } from "lucide-react";

const links = [
  { href: "/", label: "Dashboard", icon: Activity },
  { href: "/log", label: "Log", icon: ListPlus },
  { href: "/history", label: "History", icon: History },
  { href: "/templates", label: "Templates", icon: Dumbbell },
  { href: "/activity-types", label: "Types", icon: Settings },
  { href: "/profile", label: "Profile", icon: UserCircle },
];

export function Nav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur md:sticky md:top-0 md:bottom-auto md:border-t-0 md:border-b">
      <div className="mx-auto flex max-w-5xl items-center justify-around gap-1 px-2 py-2 md:justify-start md:px-4">
        {links.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-3 text-sm font-bold text-[var(--secondary-text)] hover:bg-[var(--elevated-surface)] hover:text-[var(--primary-text)] md:flex-none"
          >
            <Icon aria-hidden="true" className="h-4 w-4" />
            <span className="hidden sm:inline">{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
