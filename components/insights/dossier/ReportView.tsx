import type { Block, Report } from "@/lib/insights/dossier/report";

/**
 * The compte rendu on screen, in the colours of the PDF (and of the PAF model
 * "Rapport post-consultation"). The colours are fixed: it is a document, not
 * part of the dashboard theme.
 */

const C = {
  deep: "#2e0f6b",
  purple: "#5b2d9e",
  bar: "#7b4fbf",
  band: "#ede7f6",
  ink: "#1f1f2e",
  muted: "#6b6b7b",
  ok: "#1a7a3a",
  warn: "#7a4800",
  urgent: "#b3261e",
};
const TONE = { ok: C.ok, warn: C.warn, urgent: C.urgent } as const;
const BOX = {
  warn: { color: "#7a4800", background: "#fff3cd", borderColor: "#e65c00" },
  key: { color: "#8b0040", background: "#ffd6e7", borderColor: "#e91e8c" },
  info: { color: C.deep, background: C.band, borderColor: C.purple },
  alert: { color: "#8a1c1c", background: "#fdecea", borderColor: "#d32f2f" },
} as const;

function Warn() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-[3px] h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
      <path d="M10 2.8 18.2 17H1.8L10 2.8Z" />
      <path d="M10 8v4.2M10 14.4v.1" strokeLinecap="round" />
    </svg>
  );
}
function Check() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-[3px] h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m4 10.5 4 4 8-9" />
    </svg>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.t) {
    case "h":
      return (
        <h3 className="mt-5 mb-2 border-l-[3px] pl-2.5 text-[0.95rem] font-bold" style={{ color: C.deep, borderColor: C.bar }}>
          {block.text}
        </h3>
      );
    case "label":
      return <p className="mt-3 mb-1 font-bold">{block.text}</p>;
    case "p":
      return <p className="mb-2.5 leading-relaxed whitespace-pre-line">{block.text}</p>;
    case "data":
      return (
        <ul className="mb-3 space-y-1">
          {block.items.map((d, i) => (
            <li key={i} className="font-semibold" style={{ color: C.muted }}>
              {d.label} : <span style={{ color: C.ink }}>{d.value}</span>
              {d.note && <span style={d.tone ? { color: TONE[d.tone] } : undefined}>{`  —  ${d.note}`}</span>}
            </li>
          ))}
        </ul>
      );
    case "checks":
      return (
        <ul className="mb-3 space-y-1">
          {block.items.map((c, i) => (
            <li key={i} className="flex gap-2 font-semibold" style={{ color: c.ok ? C.ok : C.warn }}>
              {c.ok ? <Check /> : <Warn />}
              <span>{c.text}</span>
            </li>
          ))}
        </ul>
      );
    case "list":
      return (
        <ul className="mb-3 space-y-1">
          {block.items.map((item, i) => (
            <li key={i} className="flex gap-3">
              <span aria-hidden="true">–</span>
              <span className="leading-relaxed">{item}</span>
            </li>
          ))}
        </ul>
      );
    case "box":
      return (
        <div className="my-3 flex gap-2.5 border-l-4 px-4 py-3 font-semibold" style={BOX[block.tone]}>
          {(block.tone === "warn" || block.tone === "alert") && <Warn />}
          <div className={block.tone === "info" ? "font-normal" : ""}>
            {block.title && <p className="mb-0.5 text-xs tracking-wide uppercase">{block.title}</p>}
            <p className="leading-relaxed whitespace-pre-line">{block.text}</p>
          </div>
        </div>
      );
    case "table":
      return (
        <div className="my-3 overflow-x-auto">
          <table className="w-full min-w-[32rem] border-collapse text-left text-[0.8rem]">
            <thead>
              <tr style={{ background: C.purple, color: "#fff" }}>
                {block.head.map((h, i) => (
                  <th key={i} className="px-2.5 py-2 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r} className="border-b border-[#e6e0f0]" style={r % 2 ? { background: "#faf8ff" } : undefined}>
                  {row.map((v, i) => (
                    <td
                      key={i}
                      className={`px-2.5 py-2 ${i === 0 ? "font-semibold" : ""}`}
                      style={i === row.length - 1 && /baisse|hausse|✓/.test(v) ? { color: C.ok, fontWeight: 600 } : undefined}
                    >
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "chart":
      return <Chart block={block} />;
  }
}

function Chart({ block }: { block: Extract<Block, { t: "chart" }> }) {
  const slots = Math.max(block.points.length, block.dated ? 2 : 7);
  const values = [...block.points.map((p) => p.value), block.target].filter((v): v is number => v != null);
  if (!values.length) return null;
  const lo = Math.floor(Math.min(...values) - 2);
  const hi = Math.ceil(Math.max(...values) + 2);
  const W = 600;
  const H = 180;
  const x = (i: number) => 30 + (i * (W - 40)) / (slots - 1);
  const y = (v: number) => 10 + ((hi - v) * (H - 40)) / (hi - lo || 1);
  const pts = block.points.map((p, i) => (p.value == null ? null : ([x(i), y(p.value)] as const))).filter((p) => p !== null);
  const first = block.points.find((p) => p.value != null)?.value;
  return (
    <figure className="my-3">
      <h3 className="mt-5 mb-2 border-l-[3px] pl-2.5 text-[0.95rem] font-bold" style={{ color: C.deep, borderColor: C.bar }}>
        {block.title}
      </h3>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={block.title}>
        {[hi, (hi + lo) / 2, lo].map((v) => (
          <g key={v}>
            <line x1={30} x2={W - 10} y1={y(v)} y2={y(v)} stroke="#e6e0f0" />
            <text x={0} y={y(v) + 4} fontSize="10" fill={C.muted}>
              {Math.round(v)}
            </text>
          </g>
        ))}
        {block.target != null && first != null && (
          <line x1={x(0)} y1={y(first)} x2={x(slots - 1)} y2={y(block.target)} stroke="#e91e8c" strokeDasharray="5 4" strokeWidth="1.5" />
        )}
        <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={C.purple} strokeWidth="2.5" />
        {pts.map((p, i) => (
          <circle key={i} cx={p[0]} cy={p[1]} r="4" fill={C.purple} />
        ))}
        {Array.from({ length: slots }, (_, i) => (
          <text key={i} x={x(i)} y={H - 6} fontSize="10" fontWeight="600" fill={C.deep} textAnchor="middle">
            {block.points[i]?.label ?? (block.dated ? "" : `M${i}`)}
          </text>
        ))}
      </svg>
      <figcaption className="text-xs" style={{ color: C.muted }}>
        Points violets : vos mesures ({block.unit}){block.target != null ? ` · pointillé rose : trajectoire vers votre cible de ${block.target} ${block.unit}` : ""}
      </figcaption>
    </figure>
  );
}

export function ReportView({ report }: { report: Report }) {
  return (
    <article className="overflow-hidden rounded-xl border border-in-border bg-white text-[0.88rem] shadow-sm" style={{ color: C.ink }}>
      {report.cover ? (
        <header className="px-6 py-10 text-center text-white sm:px-10" style={{ background: C.deep }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo/paf-logo-rapport.png" alt="Peak Athletic Force" className="mx-auto h-20 w-auto" />
          <p className="mt-2 text-sm italic" style={{ color: "#c9b8ec" }}>
            {report.cover.eyebrow}
          </p>
          <div className="-mx-6 my-6 px-6 py-4 sm:-mx-10" style={{ background: C.purple }}>
            <h2 className="text-xl font-bold tracking-[0.12em]">{report.cover.title}</h2>
            <p className="mt-1 text-sm italic" style={{ color: "#e5dcf7" }}>
              {report.cover.subtitle}
            </p>
          </div>
          <p className="text-xl font-bold">{report.cover.name}</p>
          <p className="mt-1 text-sm" style={{ color: "#c9b8ec" }}>
            {report.cover.stats}
          </p>
          <p className="mt-6 text-xs italic" style={{ color: "#c9b8ec" }}>
            Suivi assuré par
          </p>
          <p className="font-semibold">{report.cover.team}</p>
          <p className="mt-2 text-xs" style={{ color: "#c9b8ec" }}>
            {report.date}
          </p>
        </header>
      ) : (
        <header className="flex items-center gap-4 px-6 py-4 text-white sm:px-10" style={{ background: C.deep }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo/paf-logo-rapport.png" alt="" className="h-10 w-auto" />
          <div>
            <h2 className="text-lg font-bold">{report.title}</h2>
            <p className="text-xs" style={{ color: "#c9b8ec" }}>
              {report.patient} · {report.date} · Dr. Aroua · Coach Alioune
            </p>
          </div>
        </header>
      )}

      <div className="px-6 py-8 sm:px-10">
        <p className="mb-6 border-b pb-2 text-[0.68rem] font-bold tracking-[0.08em] uppercase" style={{ color: C.purple, borderColor: "#d8cdee" }}>
          {report.runningHead}
        </p>
        {report.greeting.map((g, i) => (
          <p key={i} className={i === 0 ? "mb-3 text-base font-bold" : "mb-2.5 leading-relaxed"}>
            {g}
          </p>
        ))}

        {report.sections.map((section) => (
          <section key={section.title} className="mt-8">
            <h2 className="mb-3 px-4 py-2.5 text-base font-bold" style={{ background: C.band, color: C.deep }}>
              {section.title}
            </h2>
            {section.blocks.map((b, i) => (
              <BlockView key={i} block={b} />
            ))}
          </section>
        ))}

        <div className="mt-10">
          {report.closing.map((c, i) => (
            <p key={i} className="mb-2" style={i === report.closing.length - 1 ? { color: C.purple } : undefined}>
              {c}
            </p>
          ))}
          {report.signatures.map((s, i) => (
            <p key={i} className={i === 0 ? "mt-3 font-bold" : i === report.signatures.length - 1 ? "text-xs" : ""} style={{ color: i === 0 ? C.deep : C.muted }}>
              {s}
            </p>
          ))}
        </div>
      </div>
    </article>
  );
}
