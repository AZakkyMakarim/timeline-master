"use client";

import { useEffect, useState } from "react";
import { LayoutDashboard, FolderKanban, CheckSquare, Users, Menu, ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import SidebarNavItem from "./SidebarNavItem";

type SidebarState = "closed" | "icon" | "full";

const STORAGE_KEY = "sidebar-state";

const navItems = [
  { href: "/", icon: LayoutDashboard, label: "Timeline" },
  { href: "/projects", icon: FolderKanban, label: "Projects" },
  { href: "/tasks", icon: CheckSquare, label: "Tasks" },
  { href: "/pic", icon: Users, label: "PIC" },
];

function cycleState(current: SidebarState): SidebarState {
  if (current === "closed") return "icon";
  if (current === "icon") return "full";
  return "closed";
}

export default function Sidebar() {
  const [state, setState] = useState<SidebarState>("icon");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as SidebarState | null;
    if (saved === "closed" || saved === "icon" || saved === "full") {
      setState(saved);
    }
    setMounted(true);
  }, []);

  function toggle() {
    setState((prev) => {
      const next = cycleState(prev);
      localStorage.setItem(STORAGE_KEY, next);
      return next;
    });
  }

  if (!mounted) return null;

  if (state === "closed") {
    return (
      <Button
        variant="outline"
        size="icon"
        onClick={toggle}
        className="fixed top-4 left-4 z-50 bg-background shadow-md"
        aria-label="Open sidebar"
      >
        <Menu className="h-4 w-4" />
      </Button>
    );
  }

  return (
    <aside
      className={cn(
        "flex h-screen flex-col border-r border-sidebar-border bg-sidebar transition-all duration-200 ease-in-out shrink-0",
        state === "icon" ? "w-14" : "w-60"
      )}
    >
      <div
        className={cn(
          "flex h-14 items-center border-b border-sidebar-border",
          state === "icon" ? "justify-center" : "justify-between px-4"
        )}
      >
        {state === "full" && (
          <span className="text-sm font-semibold text-sidebar-foreground truncate">
            Timeline App
          </span>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={toggle}
          className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          aria-label="Toggle sidebar"
        >
          {state === "full" ? (
            <ChevronLeft className="h-4 w-4" />
          ) : (
            <Menu className="h-4 w-4" />
          )}
        </Button>
      </div>

      <nav className="flex flex-col gap-1 p-2 flex-1">
        {navItems.map((item) => (
          <SidebarNavItem
            key={item.href}
            href={item.href}
            icon={item.icon}
            label={item.label}
            sidebarState={state}
          />
        ))}
      </nav>
    </aside>
  );
}
