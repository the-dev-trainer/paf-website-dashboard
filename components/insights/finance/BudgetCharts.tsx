"use client";

import { useEffect, useRef, useState } from "react";
import { T, useTr } from "@/components/insights/i18n";
import type { Point, Share } from "@/lib/finance/model";
import { formatPrice } from "@/lib/site";
import { Panel } from "../ui";

/**
 * Charts of the budget, drawn as SVG. Colours follow the figure everywhere:
 * revenue, expenses and net profit keep theirs (see --viz-* in globals.css).
 * Every chart has a tooltip and its figures as a table.
 */

const SERIES = [
  { key: "revenue", label: "Revenus", color: "var(--viz-revenue)" },
  { key: "expenses", label: "Dépenses", color: "var(--viz-expenses)" },
  { key: "net", label: "Bénéfice net", color: "var(--viz-net)" },
] as const;
type Key = (typeof SERIES)[number]["key"];

/** "1,2 M", "450 k", "0" */
const compact = (n: number) => {
  const a = Math.abs(n);
  const f = (v: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(v);
  return a >= 1e6 ? `${f(n / 1e6)} M` : a >= 1e3 ? `${f(n / 1e3)} k` : f(n);
};

/** Round axis values around the data, always with zero. */
function ticks(min: number, max: number): number[] {
  const span = Math.max(max, 0) - Math.min(min, 0) || 100_000;
  const raw = span / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  const out: number[] = [];
  for (let v = Math.floor(Math.min(min, 0) / step) * step; v < Math.max(max, 0) + step; v += step) out.push(Math.round(v));
  return out.length > 1 ? out : [0, step];
}

/** Width of the drawing, so text keeps its size on every screen. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new ResizeObserver(([e]) => setWidth(Math.max(260, e.contentRect.width)));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return { ref, width };
}

function Legend({ keys }: { keys: readonly Key[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-in-muted">
      {SERIES.filter((s) => keys.includes(s.key)).map((s) => (
        <li key={s.key} className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color }} />
          <T>{s.label}</T>
        </li>
      ))}
    </ul>
  );
}

function Tooltip({ point, keys, x, width }: { point: Point; keys: readonly Key[]; x: number; width: number }) {
  const right = x > width / 2;
  return (
    <div
      className="pointer-events-none absolute top-1 z-10 rounded-lg border border-in-border bg-in-surface px-3 py-2 text-xs shadow-lg"
      style={right ? { right: width - x + 12 } : { left: x + 12 }}
    >
      <p className="mb-1 font-medium">
        <T>{point.label}</T>
      </p>
      {SERIES.filter((s) => keys.includes(s.key)).map((s) => (
        <p key={s.key} className="flex items-center gap-2 whitespace-nowrap">
          <span aria-hidden="true" className="h-0.5 w-3 rounded-full" style={{ background: s.color }} />
          <b className="font-semibold tabular-nums">{formatPrice(point[s.key])}</b>
          <span className="text-in-muted">
            <T>{s.label}</T>
          </span>
        </p>
      ))}
    </div>
  );
}

function PointsTable({ points, keys }: { points: Point[]; keys: readonly Key[] }) {
  const cols = SERIES.filter((s) => keys.includes(s.key));
  return (
    <Figures>
      <table className="w-full text-left text-xs">
        <thead className="text-in-muted">
          <tr>
            <th scope="col" className="py-1.5 font-medium">
              <T>Période</T>
            </th>
            {cols.map((s) => (
              <th key={s.key} scope="col" className="py-1.5 text-right font-medium">
                <T>{s.label}</T>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-in-border">
          {points.map((p) => (
            <tr key={p.from}>
              <th scope="row" className="py-1.5 font-normal">
                <T>{p.label}</T>
              </th>
              {cols.map((s) => (
                <td key={s.key} className="py-1.5 text-right tabular-nums">
                  {formatPrice(p[s.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Figures>
  );
}

const Figures = ({ children }: { children: React.ReactNode }) => (
  <details className="mt-4 border-t border-in-border pt-3">
    <summary className="cursor-pointer text-xs font-medium text-in-accent-text select-none">
      <T>Voir les chiffres</T>
    </summary>
    <div className="mt-2 max-h-72 overflow-auto">{children}</div>
  </details>
);

const H = 240;
const PAD = { top: 12, right: 30, bottom: 26, left: 52 };
const ALL: Key[] = ["revenue", "expenses", "net"];

/** Shared frame: grid, axes, crosshair, tooltip and keyboard reading. */
function Plot({
  points,
  keys,
  label,
  bands,
  children,
}: {
  points: Point[];
  keys: readonly Key[];
  label: string;
  /** Columns sit in the middle of equal bands; lines start at the edge. */
  bands: boolean;
  children: (g: { x: (i: number) => number; y: (v: number) => number; band: number; active: number | null }) => React.ReactNode;
}) {
  const tr = useTr();
  const { ref, width } = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const values = points.flatMap((p) => keys.map((k) => p[k]));
  const marks = ticks(Math.min(0, ...values), Math.max(0, ...values));
  const [lo, hi] = [marks[0], marks[marks.length - 1]];
  const inner = width - PAD.left - PAD.right;
  const band = inner / Math.max(1, points.length);
  const x = (i: number) => PAD.left + (bands ? band * (i + 0.5) : points.length === 1 ? inner / 2 : (inner * i) / (points.length - 1));
  const y = (v: number) => PAD.top + ((hi - v) / (hi - lo)) * (H - PAD.top - PAD.bottom);
  // As many dates as fit, always the same distance apart.
  const every = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(inner / 76))));

  const nearest = (clientX: number, box: DOMRect) => {
    const px = clientX - box.left;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    setActive(best);
  };

  return (
    <div ref={ref} className="relative">
      <svg
        width={width}
        height={H}
        viewBox={`0 0 ${width} ${H}`}
        role="img"
        tabIndex={0}
        aria-label={tr(label)}
        className="block w-full touch-pan-y rounded-md"
        onPointerMove={(e) => nearest(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerDown={(e) => nearest(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setActive(null)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setActive(points.length - 1)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
          if (!step) return;
          e.preventDefault();
          setActive((i) => Math.min(points.length - 1, Math.max(0, (i ?? points.length - 1) + step)));
        }}
      >
        {marks.map((m) => (
          <g key={m}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(m)} y2={y(m)} stroke={m === 0 ? "var(--in-faint)" : "var(--in-border)"} strokeWidth="1" />
            <text x={PAD.left - 8} y={y(m)} dy="0.32em" textAnchor="end" className="fill-in-muted text-[11px] tabular-nums">
              {compact(m)}
            </text>
          </g>
        ))}
        {points.map((p, i) =>
          i % every === 0 ? (
            <text key={p.from} x={x(i)} y={H - 6} textAnchor="middle" className="fill-in-muted text-[11px]">
              {tr(p.label)}
            </text>
          ) : null,
        )}
        {active !== null && !bands && <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--in-faint)" strokeWidth="1" />}
        {active !== null && bands && <rect x={x(active) - band / 2} y={PAD.top} width={band} height={H - PAD.top - PAD.bottom} fill="var(--in-subtle)" />}
        {children({ x, y, band, active })}
      </svg>
      {active !== null && points[active] && <Tooltip point={points[active]} keys={keys} x={x(active)} width={width} />}
    </div>
  );
}

/** Revenue, expenses and net profit over the period. */
export function EvolutionChart({ points }: { points: Point[] }) {
  return (
    <Panel title="Évolution des revenus, des dépenses et du bénéfice net" bodyClassName="p-5">
      <Legend keys={ALL} />
      <div className="mt-4">
        <Plot points={points} keys={ALL} bands={false} label="Évolution des revenus, des dépenses et du bénéfice net">
          {({ x, y, active }) =>
            SERIES.map((s) => (
              <g key={s.key}>
                <path
                  d={points.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p[s.key])}`).join("")}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {(active !== null || points.length === 1) && (
                  <circle cx={x(active ?? 0)} cy={y(points[active ?? 0]?.[s.key] ?? 0)} r="4.5" fill={s.color} stroke="var(--in-surface)" strokeWidth="2" />
                )}
              </g>
            ))
          }
        </Plot>
      </div>
      <PointsTable points={points} keys={ALL} />
    </Panel>
  );
}

const PAIR: Key[] = ["revenue", "expenses"];

/** A column from zero, rounded at its end only. */
function Column({ x, y0, y1, w, color }: { x: number; y0: number; y1: number; w: number; color: string }) {
  const h = y0 - y1;
  if (h <= 0) return null;
  const r = Math.min(4, h, w / 2);
  return <path d={`M${x} ${y0}V${y1 + r}Q${x} ${y1} ${x + r} ${y1}H${x + w - r}Q${x + w} ${y1} ${x + w} ${y1 + r}V${y0}Z`} fill={color} />;
}

export function MonthlyChart({ points }: { points: Point[] }) {
  return (
    <Panel title="Revenus et dépenses par mois" bodyClassName="p-5">
      <Legend keys={PAIR} />
      <div className="mt-4">
        <Plot points={points} keys={PAIR} bands label="Revenus et dépenses par mois">
          {({ x, y, band }) => {
            const w = Math.min(24, Math.max(3, band * 0.32));
            return points.map((p, i) => (
              <g key={p.from}>
                <Column x={x(i) - w - 1} y0={y(0)} y1={y(p.revenue)} w={w} color="var(--viz-revenue)" />
                <Column x={x(i) + 1} y0={y(0)} y1={y(p.expenses)} w={w} color="var(--viz-expenses)" />
              </g>
            ));
          }}
        </Plot>
      </div>
      <PointsTable points={points} keys={PAIR} />
    </Panel>
  );
}

/** One bar per pack, source or category, largest first. */
export function SharesChart({ title, shares, kind, empty }: { title: string; shares: Share[]; kind: "revenue" | "expenses"; empty: string }) {
  const tr = useTr();
  const max = Math.max(1, ...shares.map((s) => s.amount));
  const total = shares.reduce((n, s) => n + s.amount, 0);
  const color = `var(--viz-${kind})`;
  return (
    <Panel title={title} bodyClassName="p-5">
      {shares.length === 0 ? (
        <p className="py-6 text-center text-sm text-in-muted">
          <T>{empty}</T>
        </p>
      ) : (
        <>
          <ul className="space-y-3.5">
            {shares.map((s) => {
              const part = total ? Math.round((s.amount / total) * 100) : 0;
              return (
                <li key={s.id} className="group relative" title={`${tr(s.label)} : ${formatPrice(s.amount)} (${part} %)`}>
                  <div className="flex items-baseline justify-between gap-4 text-[0.8rem]">
                    <span className="min-w-0 truncate">
                      <T>{s.label}</T>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">{formatPrice(s.amount)}</span>
                  </div>
                  <div className="mt-1.5 h-2.5">
                    <div
                      className="h-full rounded-r-[4px] transition-opacity group-hover:opacity-80"
                      style={{ width: `${Math.max(0.5, (s.amount / max) * 100)}%`, background: color }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          <Figures>
            <table className="w-full text-left text-xs">
              <thead className="text-in-muted">
                <tr>
                  <th scope="col" className="py-1.5 font-medium">
                    <T>Libellé</T>
                  </th>
                  <th scope="col" className="py-1.5 text-right font-medium">
                    <T>Nombre</T>
                  </th>
                  <th scope="col" className="py-1.5 text-right font-medium">
                    <T>Montant</T>
                  </th>
                  <th scope="col" className="py-1.5 text-right font-medium">
                    <T>Part</T>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-in-border">
                {shares.map((s) => (
                  <tr key={s.id}>
                    <th scope="row" className="py-1.5 font-normal">
                      <T>{s.label}</T>
                    </th>
                    <td className="py-1.5 text-right tabular-nums">{s.count}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatPrice(s.amount)}</td>
                    <td className="py-1.5 text-right tabular-nums">{total ? Math.round((s.amount / total) * 100) : 0} %</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Figures>
        </>
      )}
    </Panel>
  );
}
