import Link from "next/link";
import { brand } from "@/config/brand";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <path d="M16 7c4.5 2 7 5.6 7 9.6A7 7 0 0 1 16 24a7 7 0 0 1-7-7.4C9 12.600 11.500 9 16 7Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className="text-primary-foreground" />
      <path d="M16 12v10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-primary-foreground" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5 font-semibold tracking-tight", className)}>
      <LogoMark />
      <span className="text-lg">{brand.name}</span>
    </Link>
  );
}
