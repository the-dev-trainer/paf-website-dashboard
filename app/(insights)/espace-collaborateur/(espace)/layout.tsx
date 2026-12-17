import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { CollaboratorShell } from "@/components/collaborators/CollaboratorShell";
import { PageSkeleton } from "@/components/insights/ui";
import { requireCollaborator } from "@/lib/collaborators/service";
import { readPrefs } from "@/lib/insights/prefs";

export const metadata: Metadata = { title: { default: "Mon espace", template: "%s · Espace collaborateur PAF" } };

// Private, per-request area: no static shell to validate.
export const instant = false;

export default function CollaboratorLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-svh bg-in-bg px-4 py-10 sm:px-8 lg:pl-72">
          <div aria-hidden="true" className="fixed inset-y-0 left-0 hidden w-64 bg-in-side lg:block" />
          <PageSkeleton rows={6} />
        </div>
      }
    >
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const [me, jar] = await Promise.all([requireCollaborator(), cookies()]);
  return (
    <CollaboratorShell name={`${me.firstName} ${me.lastName}`} status={me.status} theme={readPrefs((name) => jar.get(name)?.value).theme}>
      {children}
    </CollaboratorShell>
  );
}
