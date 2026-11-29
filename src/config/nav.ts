import { BookOpen, CalendarDays, LayoutDashboard, ScanLine, Settings, Sparkles, TrendingUp, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  short: string;
  icon: LucideIcon;
}

export const navItems: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { href: "/diary", label: "Food diary", short: "Diary", icon: BookOpen },
  { href: "/scanner", label: "AI food scanner", short: "Scan", icon: ScanLine },
  { href: "/planner", label: "Meal planner", short: "Plan", icon: CalendarDays },
  { href: "/progress", label: "Progress", short: "Progress", icon: TrendingUp },
  { href: "/assistant", label: "AI nutrition assistant", short: "Assistant", icon: Sparkles },
  { href: "/settings", label: "Settings", short: "Settings", icon: Settings },
];

/** Shown in the mobile bottom bar; the rest live under "More". */
export const mobilePrimary = ["/dashboard", "/diary", "/scanner", "/planner"];
