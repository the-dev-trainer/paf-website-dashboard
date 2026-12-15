import Link from "next/link";
import { memberSignOut } from "@/app/(insights)/mon-programme/actions";
import { IconLogout } from "@/components/insights/icons";
import { btn } from "@/components/insights/ui";
import { MARK } from "./mark";

export function MemberHeader() {
  return (
    <header className="border-b border-in-border bg-in-surface">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/mon-programme" className="flex items-center gap-3">
          <span aria-hidden="true" className="block h-6 w-7 bg-in-accent" style={MARK} />
          <span className="text-sm font-semibold">Mon espace</span>
        </Link>
        <nav aria-label="Mon espace" className="ml-auto flex items-center gap-1">
          <Link href="/mon-programme" className={btn("ghost", "sm")}>
            Programmes
          </Link>
          <Link href="/mon-programme/ebooks" className={btn("ghost", "sm")}>
            E-books
          </Link>
        </nav>
        <form action={memberSignOut}>
          <button type="submit" className={btn("ghost", "sm")}>
            <IconLogout className="h-4 w-4" />
            Se déconnecter
          </button>
        </form>
      </div>
    </header>
  );
}
