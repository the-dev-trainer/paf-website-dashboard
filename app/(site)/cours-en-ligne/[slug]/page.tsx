import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { programmes, routes } from "@/lib/site";
import { ComingSoon } from "@/components/layout/ComingSoon";

export function generateStaticParams() {
  return programmes.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/cours-en-ligne/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const item = programmes.find((p) => p.slug === slug);
  return item ? { title: item.title, description: item.description } : {};
}

// Phase 2: replace <ComingSoon> with the full programme page.
export default async function ProgrammePage({ params }: PageProps<"/cours-en-ligne/[slug]">) {
  const { slug } = await params;
  const item = programmes.find((p) => p.slug === slug);
  if (!item) notFound();
  return (
    <ComingSoon
      eyebrow="Nos cours en ligne"
      title={item.title}
      backHref={routes.programmes}
      backLabel="Tous les programmes"
    />
  );
}
