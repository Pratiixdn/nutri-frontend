import Link from "next/link";
import { Logo } from "@/components/shared/logo";
import { brand } from "@/config/brand";

export function Footer() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div>
          <Logo />
          <p className="mt-2 max-w-xs text-sm text-muted-foreground">{brand.tagline}</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <Link href="/privacy" className="hover:text-foreground">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-foreground">
            Terms
          </Link>
          <a href={`mailto:${brand.contactEmail}`} className="hover:text-foreground">
            Contact
          </a>
        </nav>
      </div>
      <p className="border-t px-4 py-5 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {brand.name}. Nutrition estimates are not medical advice.
      </p>
    </footer>
  );
}
