import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { programmes, routes } from "@/lib/site";
import { programmePages } from "@/lib/programme-pages";
import { ComingSoon } from "@/components/layout/ComingSoon";
import { ProgrammeDetail } from "@/components/programmes/ProgrammeDetail";

export function generateStaticParams() {
  return programmes.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/cours-en-ligne/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const item = programmes.find((p) => p.slug === slug);
  return item ? { title: item.title, description: item.description } : {};
}

// `params` is read inside <Suspense> so every programme link shares one
// prefetched shell (instant navigation).
export default function ProgrammePage({ params }: PageProps<"/cours-en-ligne/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-svh bg-ink" />}>
      <ProgrammeContent params={params} />
    </Suspense>
  );
}

async function ProgrammeContent({ params }: Pick<PageProps<"/cours-en-ligne/[slug]">, "params">) {
  const { slug } = await params;
  const item = programmes.find((p) => p.slug === slug);
  if (!item) notFound();
  const page = programmePages[item.slug];
  if (page) return <ProgrammeDetail item={item} page={page} />;
  return (
    <ComingSoon
      eyebrow="Nos cours en ligne"
      title={item.title}
      backHref={routes.programmes}
      backLabel="Tous les programmes"
    />
  );
}
