import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { consultations, routes } from "@/lib/site";
import { ComingSoon } from "@/components/layout/ComingSoon";

export function generateStaticParams() {
  return consultations.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/consultations/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const item = consultations.find((c) => c.slug === slug);
  return item ? { title: item.title, description: item.description } : {};
}

// Phase 2: replace <ComingSoon> with the full consultation page.
export default async function ConsultationPage({ params }: PageProps<"/consultations/[slug]">) {
  const { slug } = await params;
  const item = consultations.find((c) => c.slug === slug);
  if (!item) notFound();
  return (
    <ComingSoon
      eyebrow="Consultations"
      title={item.title}
      backHref={routes.consultations}
      backLabel="Toutes les consultations"
    />
  );
}
