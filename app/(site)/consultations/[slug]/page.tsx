import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { consultations, routes } from "@/lib/site";
import { ComingSoon } from "@/components/layout/ComingSoon";
import { ConsultationDetail } from "@/components/consultations/ConsultationDetail";
import { consultationPages } from "@/lib/consultation-pages";

export function generateStaticParams() {
  return consultations.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/consultations/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const item = consultations.find((c) => c.slug === slug);
  return item ? { title: item.title, description: item.description } : {};
}

// `params` is read inside <Suspense> so every consultation link shares one
// prefetched shell (instant navigation).
export default function ConsultationPage({ params }: PageProps<"/consultations/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-svh bg-ink" />}>
      <ConsultationContent params={params} />
    </Suspense>
  );
}

async function ConsultationContent({ params }: Pick<PageProps<"/consultations/[slug]">, "params">) {
  const { slug } = await params;
  const item = consultations.find((c) => c.slug === slug);
  if (!item) notFound();
  // Consultations without a full page yet show <ComingSoon>.
  const page = consultationPages[item.slug];
  if (page) return <ConsultationDetail item={item} page={page} />;
  return (
    <ComingSoon
      eyebrow="Consultations"
      title={item.title}
      backHref={routes.consultations}
      backLabel="Toutes les consultations"
    />
  );
}
