import { T } from "@/components/insights/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { IconArrowLeft } from "@/components/insights/icons";
import { VideoRowActions, VideoUploader } from "@/components/insights/programmes/ProgrammeAdmin";
import { PageHeader, PageSkeleton, Panel } from "@/components/insights/ui";
import { requireAdmin } from "@/lib/insights/auth/access";
import { PROGRAMME_MONTHS, formatBytes } from "@/lib/programmes/model";
import { listVideos } from "@/lib/programmes/service";
import { programmes } from "@/lib/site";

export const metadata: Metadata = { title: "Vidéos du programme" };

export default function ProgrammeVideosPage({ params }: PageProps<"/insights/programmes/[slug]">) {
  return (
    <Suspense fallback={<PageSkeleton rows={6} />}>
      <Videos params={params} />
    </Suspense>
  );
}

async function Videos({ params }: Pick<PageProps<"/insights/programmes/[slug]">, "params">) {
  await requireAdmin();
  const { slug } = await params;
  const programme = programmes.find((p) => p.slug === slug);
  if (!programme) notFound();
  const videos = await listVideos(slug);

  return (
    <>
      <Link href="/insights/programmes" className="mb-4 inline-flex items-center gap-1.5 text-sm text-in-muted hover:text-in-fg">
        <IconArrowLeft className="h-4 w-4" /> <T>Programmes en ligne</T>
      </Link>
      <PageHeader
        title={programme.title}
        description="Les vidéos de chaque mois s’ouvrent pour le membre quand il paie ce mois-là. L’ordre ici est celui qu’il voit."
      />
      <div className="space-y-5">
        {Array.from({ length: PROGRAMME_MONTHS }, (_, i) => i + 1).map((month) => {
          const list = videos.filter((v) => v.month === month);
          return (
            <Panel
              key={month}
              title={`Mois ${month} · ${list.length} vidéo${list.length > 1 ? "s" : ""}`}
            >
              {list.length === 0 ? (
                <p className="px-5 py-6 text-sm text-in-muted"><T>Aucune vidéo pour ce mois.</T></p>
              ) : (
                <ol className="divide-y divide-in-border">
                  {list.map((v, i) => (
                    <li key={v.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3">
                      <div className="flex min-w-0 gap-3 text-sm">
                        <span className="w-5 shrink-0 pt-0.5 text-right font-semibold text-in-muted tabular-nums">{i + 1}</span>
                        <div className="min-w-0">
                          <p className="font-medium">{v.title}</p>
                          {v.description && <p className="mt-0.5 line-clamp-2 text-in-muted">{v.description}</p>}
                          {v.sizeBytes != null && <p className="mt-0.5 text-xs text-in-faint">{formatBytes(v.sizeBytes)}</p>}
                        </div>
                      </div>
                      <VideoRowActions
                        id={v.id}
                        title={v.title}
                        description={v.description}
                        first={i === 0}
                        last={i === list.length - 1}
                      />
                    </li>
                  ))}
                </ol>
              )}
              <div className="border-t border-in-border px-5 py-3">
                <VideoUploader slug={slug} month={month} />
              </div>
            </Panel>
          );
        })}
      </div>
    </>
  );
}
