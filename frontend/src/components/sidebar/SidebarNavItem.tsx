"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type SidebarState = "closed" | "icon" | "full";

export default function SidebarNavItem({
  href,
  icon: Icon,
  label,
  sidebarState,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  sidebarState: SidebarState;
}) {
  const pathname = usePathname();
  const isActive = pathname === href;

  return (
    <Link
      href={href}
      title={sidebarState !== "full" ? label : undefined}
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
        "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        isActive && "bg-sidebar-accent text-sidebar-accent-foreground",
        sidebarState === "icon" && "justify-center px-2 gap-0"
      )}
    >
      <Icon className="h-5 w-5 shrink-0" />
      <span
        className={cn(
          "overflow-hidden whitespace-nowrap transition-all duration-200",
          sidebarState === "full" ? "max-w-xs opacity-100" : "max-w-0 opacity-0"
        )}
      >
        {label}
      </span>
    </Link>
  );
}
