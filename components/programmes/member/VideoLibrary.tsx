"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { MemberVideo } from "@/lib/programmes/service";

type Month = { month: number; unlocked: boolean; videos: MemberVideo[] };

/**
 * The member's videos, month by month. Locked months show their titles but
 * no player. Video links expire after a few hours: on a playback error the
 * page asks the server for fresh ones.
 */
export function VideoLibrary({ months, initialMonth }: { months: Month[]; initialMonth: number }) {
  const router = useRouter();
  const [month, setMonth] = useState(initialMonth);
  // Refresh the links once per video: a file that really fails must not reload forever.
  const [refreshed, setRefreshed] = useState<string[]>([]);
  const current = months.find((m) => m.month === month) ?? months[0];
  const [playingId, setPlayingId] = useState<string | null>(current.unlocked ? (current.videos[0]?.id ?? null) : null);
  const playing = current.videos.find((v) => v.id === playingId && v.url) ?? null;

  const pick = (m: number) => {
    setMonth(m);
    const next = months.find((x) => x.month === m);
    setPlayingId(next?.unlocked ? (next.videos[0]?.id ?? null) : null);
  };

  return (
    <div>
      <div role="tablist" aria-label="Mois du programme" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
        {months.map((m) => (
          <button
            key={m.month}
            type="button"
            role="tab"
            aria-selected={m.month === month}
            onClick={() => pick(m.month)}
            className={`flex h-9 shrink-0 items-center gap-2 rounded-lg px-3.5 text-[0.85rem] font-medium transition-colors ${
              m.month === month ? "bg-in-accent-soft text-in-accent-text" : "text-in-muted hover:bg-in-subtle hover:text-in-fg"
            }`}
          >
            {!m.unlocked && <Lock />}
            Mois {m.month}
          </button>
        ))}
      </div>

      <div className="mt-5" role="tabpanel">
        {!current.unlocked ? (
          <div className="rounded-xl border border-dashed border-in-border px-5 py-10 text-center">
            <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-in-subtle text-in-muted">
              <Lock className="h-4.5 w-4.5" />
            </span>
            <p className="mt-3 text-sm font-semibold">Mois {current.month} verrouillé</p>
            <p className="mx-auto mt-1 max-w-sm text-[0.85rem] text-in-muted">
              Il s’ouvre avec le paiement du mois {current.month}, pendant que votre accès est actif.
            </p>
            {current.videos.length > 0 && (
              <ul className="mx-auto mt-5 max-w-sm space-y-1 text-left text-[0.85rem] text-in-muted">
                {current.videos.map((v, i) => (
                  <li key={v.id} className="flex gap-2">
                    <span className="w-5 shrink-0 text-right tabular-nums">{i + 1}.</span>
                    {v.title}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : current.videos.length === 0 ? (
          <p className="rounded-xl border border-dashed border-in-border px-5 py-10 text-center text-sm text-in-muted">
            Les vidéos de ce mois arrivent bientôt.
          </p>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
            <div className="min-w-0">
              {playing ? (
                <>
                  <video
                    key={playing.id}
                    src={playing.url!}
                    controls
                    playsInline
                    preload="metadata"
                    controlsList="nodownload"
                    disablePictureInPicture
                    onContextMenu={(e) => e.preventDefault()}
                    onError={() => {
                      if (refreshed.includes(playing.id)) return;
                      setRefreshed((r) => [...r, playing.id]);
                      router.refresh();
                    }}
                    className="aspect-video w-full rounded-xl bg-black"
                  />
                  <h3 className="mt-4 text-base font-semibold">{playing.title}</h3>
                  {playing.description && (
                    <p className="mt-1.5 text-[0.9rem] leading-relaxed whitespace-pre-line text-in-muted">{playing.description}</p>
                  )}
                </>
              ) : (
                <p className="grid aspect-video place-items-center rounded-xl bg-in-subtle text-sm text-in-muted">
                  Choisissez une vidéo.
                </p>
              )}
            </div>
            <ol className="space-y-1">
              {current.videos.map((v, i) => (
                <li key={v.id}>
                  <button
                    type="button"
                    onClick={() => setPlayingId(v.id)}
                    aria-current={v.id === playing?.id ? "true" : undefined}
                    className={`flex w-full gap-3 rounded-lg px-3 py-2.5 text-left text-[0.85rem] transition-colors ${
                      v.id === playing?.id ? "bg-in-accent-soft text-in-accent-text" : "hover:bg-in-subtle"
                    }`}
                  >
                    <span className="w-5 shrink-0 text-right font-semibold tabular-nums">{i + 1}</span>
                    <span className="min-w-0 font-medium">{v.title}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}

function Lock({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" strokeLinecap="round" />
    </svg>
  );
}
