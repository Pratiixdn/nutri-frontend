"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, MoreHorizontal } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { navItems, mobilePrimary } from "@/config/nav";
import { useAuth } from "@/providers/auth-provider";
import { cn } from "@/lib/utils";

const isActive = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

function useSignOut() {
  const { signOut } = useAuth();
  const router = useRouter();
  return async () => {
    await signOut();
    router.replace("/login");
  };
}

function Sidebar() {
  const path = usePathname();
  const { user } = useAuth();
  const signOut = useSignOut();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r bg-card px-4 py-5 lg:flex">
      <Logo href="/dashboard" className="px-2" />
      <nav aria-label="Main" className="mt-8 flex-1 space-y-1">
        {navItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(path, href) ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              isActive(path, href) && "bg-accent text-accent-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            <Icon className="size-[18px]" aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
      <div className="space-y-2 border-t pt-4">
        <p className="truncate px-2 text-xs text-muted-foreground">{user?.email}</p>
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={signOut}>
            <LogOut /> Log out
          </Button>
          <ThemeToggle />
        </div>
      </div>
    </aside>
  );
}

function BottomNav() {
  const path = usePathname();
  const [more, setMore] = useState(false);
  const signOut = useSignOut();
  const primary = navItems.filter((i) => mobilePrimary.includes(i.href));
  const secondary = navItems.filter((i) => !mobilePrimary.includes(i.href));
  const moreActive = secondary.some((i) => isActive(path, i.href));

  const itemClass = (active: boolean) =>
    cn("flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted-foreground", active && "text-primary");

  return (
    <>
      <nav aria-label="Main" className="pb-safe fixed inset-x-0 bottom-0 z-30 flex border-t bg-card/95 backdrop-blur lg:hidden">
        {primary.map(({ href, short, icon: Icon }) => (
          <Link key={href} href={href} aria-current={isActive(path, href) ? "page" : undefined} className={itemClass(isActive(path, href))}>
            <Icon className="size-5" aria-hidden />
            {short}
          </Link>
        ))}
        <button type="button" onClick={() => setMore(true)} className={itemClass(moreActive)}>
          <MoreHorizontal className="size-5" aria-hidden />
          More
        </button>
      </nav>
      <Dialog open={more} onOpenChange={setMore}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>More</DialogTitle>
          </DialogHeader>
          <div className="space-y-1">
            {secondary.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMore(false)}
                className="flex items-center gap-3 rounded-lg px-3 py-3 font-medium hover:bg-muted"
              >
                <Icon className="size-5 text-muted-foreground" aria-hidden />
                {label}
              </Link>
            ))}
            <button type="button" onClick={signOut} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 font-medium hover:bg-muted">
              <LogOut className="size-5 text-muted-foreground" aria-hidden />
              Log out
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <Sidebar />
      <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-background/90 px-4 py-2 backdrop-blur lg:hidden">
        <Logo href="/dashboard" />
        <ThemeToggle />
      </header>
      <main className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:pb-10">{children}</div>
      </main>
      <BottomNav />
    </div>
  );
}
