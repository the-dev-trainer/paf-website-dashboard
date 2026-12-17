import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
// react-pdf images take no alt text: jsx-a11y does not apply to them.
/* eslint-disable jsx-a11y/alt-text */
import { Circle, Document, Image, Line, Page, Path, Polyline, StyleSheet, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { Tone } from "./compute";
import type { Block, Report } from "./report";

/**
 * The compte rendu as a PDF, styled like the PAF model
 * (public/images/consultations/example compte rendu .docx).
 * The built-in Helvetica font has no glyph for ✓, ⚠ and a few symbols:
 * ✓ and ⚠ are drawn as icons, the others replaced.
 */

const C = {
  ink: "#1d1a2b",
  grey: "#5a5a5a",
  muted: "#7a7690",
  deep: "#2e0f6b",
  purple: "#5b2d9e",
  bar: "#7b4fbf",
  band: "#ede7f6",
  lilac: "#c9b8f0",
  okText: "#1a7a3a",
  warnText: "#7a4800",
  warnBg: "#fff3cd",
  warnBar: "#e65c00",
  keyText: "#8b0040",
  keyBg: "#ffd6e7",
  keyBar: "#e91e8c",
  alertText: "#9b1c1c",
  alertBg: "#fdecec",
  alertBar: "#c53030",
};

const TONE: Record<Tone, string> = { ok: C.okText, warn: C.warnText, urgent: C.alertText };

const clean = (s: string) =>
  s
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/→/g, "->")
    .replace(/−/g, "-")
    .replace(/₂/g, "2")
    .replace(/ᵉʳ/g, "er")
    .replace(/ᵉ/g, "e")
    .replace(/[↗↘]\s?/g, "")
    .replace(/=\s(?=stable)/g, "")
    .replace(/\s?[✓⚠]️?/g, "")
    .replace(/[^\u0000-ɏ–-…‰€µ]/g, "");

const s = StyleSheet.create({
  page: { paddingTop: 64, paddingBottom: 54, paddingHorizontal: 54, fontFamily: "Helvetica", fontSize: 10, color: C.ink, lineHeight: 1.5 },
  head: {
    position: "absolute",
    top: 24,
    left: 54,
    right: 54,
    fontSize: 7.5,
    color: C.purple,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 0.4,
    borderBottomWidth: 0.6,
    borderBottomColor: C.bar,
    paddingBottom: 5,
  },
  // A4 is 841.89 pt high; "bottom" is not applied reliably to fixed text.
  foot: { position: "absolute", top: 808, left: 54, right: 54, fontSize: 7.5, color: C.muted, textAlign: "center" },
  // Cover
  cover: { backgroundColor: C.deep, color: "#fff", fontFamily: "Helvetica", paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  coverInner: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingVertical: 60 },
  coverLogo: { width: 210, height: 150, objectFit: "contain" },
  eyebrow: { color: C.lilac, fontFamily: "Helvetica-Oblique", fontSize: 12, marginTop: 6 },
  coverBand: { backgroundColor: C.purple, alignSelf: "stretch", alignItems: "center", paddingVertical: 22, marginVertical: 46 },
  coverTitle: { fontFamily: "Helvetica-Bold", fontSize: 21, letterSpacing: 1.5 },
  coverSub: { color: "#e8daff", fontFamily: "Helvetica-Oblique", fontSize: 11, marginTop: 6 },
  coverName: { fontFamily: "Helvetica-Bold", fontSize: 19 },
  coverStats: { color: C.lilac, fontSize: 11, marginTop: 8 },
  coverSmall: { color: C.lilac, fontFamily: "Helvetica-Oblique", fontSize: 9.5, marginTop: 52 },
  coverTeam: { fontFamily: "Helvetica-Bold", fontSize: 13, marginTop: 4 },
  coverDate: { color: C.lilac, fontSize: 9, marginTop: 14 },
  // Content
  hello: { fontFamily: "Helvetica-Bold", fontSize: 12, marginBottom: 8 },
  para: { marginBottom: 7 },
  band: {
    backgroundColor: C.band,
    color: C.deep,
    fontFamily: "Helvetica-Bold",
    fontSize: 12,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginTop: 16,
    marginBottom: 8,
  },
  h: { color: C.deep, fontFamily: "Helvetica-Bold", fontSize: 10.5, borderLeftWidth: 3, borderLeftColor: C.bar, paddingLeft: 7, marginTop: 10, marginBottom: 5 },
  label: { fontFamily: "Helvetica-Bold", marginTop: 3, marginBottom: 3 },
  dataLine: { color: C.grey, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  bullet: { flexDirection: "row", marginBottom: 2.5 },
  dash: { width: 16 },
  check: { flexDirection: "row", marginBottom: 3 },
  box: { borderLeftWidth: 3.5, paddingVertical: 7, paddingHorizontal: 10, marginVertical: 5, fontFamily: "Helvetica-Bold" },
  boxRow: { flexDirection: "row" },
  table: { borderWidth: 0.5, borderColor: C.lilac, marginBottom: 8 },
  tr: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: C.band },
  th: { backgroundColor: C.purple, color: "#fff", fontFamily: "Helvetica-Bold", fontSize: 7.5, padding: 4 },
  td: { padding: 4, fontSize: 8.5 },
  closing: { marginTop: 16 },
});

const CheckIcon = () => (
  <Svg width={10} height={10} viewBox="0 0 10 10" style={{ marginTop: 2.5, marginRight: 6 }}>
    <Path d="M1.5 5.2 L4 7.6 L8.6 2.2" stroke={C.okText} strokeWidth={1.6} fill="none" />
  </Svg>
);
const WarnIcon = ({ color = C.warnText }: { color?: string }) => (
  <Svg width={11} height={10} viewBox="0 0 11 10" style={{ marginTop: 2.5, marginRight: 6 }}>
    <Path d="M5.5 0.6 L10.4 9.4 L0.6 9.4 Z" stroke={color} strokeWidth={1} fill="none" />
    <Line x1={5.5} y1={3.6} x2={5.5} y2={6.4} stroke={color} strokeWidth={1.1} />
    <Circle cx={5.5} cy={7.9} r={0.6} fill={color} />
  </Svg>
);

function Chart({ block }: { block: Extract<Block, { t: "chart" }> }) {
  const W = 487;
  const H = 150;
  const pad = { l: 30, r: 10, t: 10, b: 10 };
  const months = block.dated ? block.points.map((p) => p.label) : ["M0", "M1", "M2", "M3", "M4", "M5", "M6"];
  const values = block.points.map((p) => p.value).filter((v): v is number => v !== null);
  if (block.target !== null) values.push(block.target);
  if (!values.length) return null;
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi - lo < 4) [lo, hi] = [lo - 2, hi + 2];
  [lo, hi] = [Math.floor(lo - (hi - lo) * 0.1), Math.ceil(hi + (hi - lo) * 0.1)];
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, months.length - 1);
  const y = (v: number) => pad.t + ((hi - v) * (H - pad.t - pad.b)) / (hi - lo);
  const pts = block.points
    .map((p, i) => ({ i: block.dated ? i : months.indexOf(p.label), v: p.value }))
    .filter((p): p is { i: number; v: number } => p.i >= 0 && p.v !== null);
  const ticks = [lo, Math.round((lo + hi) / 2), hi];
  return (
    <View wrap={false} style={{ marginVertical: 6 }}>
      <Text style={s.h}>{clean(block.title)}</Text>
      <View style={{ position: "relative", width: W, height: H }}>
        <Svg width={W} height={H}>
          {ticks.map((t) => (
            <Line key={t} x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={C.band} strokeWidth={0.8} />
          ))}
          {block.target !== null && pts.length > 0 && (
            <Line x1={x(pts[0].i)} y1={y(pts[0].v)} x2={x(6)} y2={y(block.target)} stroke={C.keyBar} strokeWidth={1.2} strokeDasharray="4 3" />
          )}
          {pts.length > 1 && <Polyline points={pts.map((p) => `${x(p.i)},${y(p.v)}`).join(" ")} stroke={C.purple} strokeWidth={1.8} fill="none" />}
          {pts.map((p) => (
            <Circle key={p.i} cx={x(p.i)} cy={y(p.v)} r={3.3} fill={C.purple} />
          ))}
        </Svg>
        {ticks.map((t) => (
          <Text key={t} style={{ position: "absolute", left: 0, top: y(t) - 5, fontSize: 7, color: C.muted }}>
            {t}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: "row", width: W }}>
        {months.map((m, i) => (
          <Text key={i} style={{ position: "absolute", ...(block.dated ? { left: x(i) - 30, width: 40, textAlign: "right" } : { left: x(i) - 7 }), fontSize: 7.5, color: C.deep, fontFamily: "Helvetica-Bold" }}>
            {m}
          </Text>
        ))}
      </View>
      <Text style={{ fontSize: 7.5, color: C.muted, marginTop: 14 }}>
        Points violets : vos mesures ({block.unit})
        {block.target !== null ? ` · pointillé rose : trajectoire vers votre cible de ${String(block.target).replace(".", ",")} ${block.unit}` : ""}
      </Text>
    </View>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.t) {
    case "h":
      return (
        <Text style={s.h} minPresenceAhead={50}>
          {clean(block.text)}
        </Text>
      );
    case "label":
      return (
        <Text style={s.label} minPresenceAhead={30}>
          {clean(block.text)}
        </Text>
      );
    case "p":
      return <Text style={s.para}>{clean(block.text)}</Text>;
    case "data":
      return (
        <View style={{ marginBottom: 5 }}>
          {block.items.map((d, i) => (
            <Text key={i} style={s.dataLine}>
              {clean(d.label)} : <Text style={{ color: C.ink }}>{clean(d.value)}</Text>
              {d.note ? <Text style={d.tone ? { color: TONE[d.tone] } : {}}>{`  —  ${clean(d.note)}`}</Text> : null}
            </Text>
          ))}
        </View>
      );
    case "checks":
      return (
        <View style={{ marginBottom: 5 }}>
          {block.items.map((c, i) => (
            <View key={i} style={s.check} wrap={false}>
              {c.ok ? <CheckIcon /> : <WarnIcon />}
              <Text style={{ flex: 1, fontFamily: "Helvetica-Bold", color: c.ok ? C.okText : C.warnText }}>{clean(c.text)}</Text>
            </View>
          ))}
        </View>
      );
    case "list":
      return (
        <View style={{ marginBottom: 6 }}>
          {block.items.map((item, i) => (
            <View key={i} style={s.bullet}>
              <Text style={s.dash}>–</Text>
              <Text style={{ flex: 1 }}>{clean(item)}</Text>
            </View>
          ))}
        </View>
      );
    case "box": {
      const [color, bg, bar] = {
        warn: [C.warnText, C.warnBg, C.warnBar],
        key: [C.keyText, C.keyBg, C.keyBar],
        info: [C.deep, C.band, C.purple],
        alert: [C.alertText, C.alertBg, C.alertBar],
      }[block.tone];
      return (
        <View style={[s.box, { backgroundColor: bg, borderLeftColor: bar, color }]} wrap={false}>
          <View style={s.boxRow}>
            {(block.tone === "warn" || block.tone === "alert") && <WarnIcon color={color} />}
            <View style={{ flex: 1 }}>
              {block.title && <Text style={{ textTransform: "uppercase", fontSize: 9, marginBottom: 2 }}>{clean(block.title)}</Text>}
              <Text style={block.tone === "info" ? { fontFamily: "Helvetica" } : {}}>{clean(block.text)}</Text>
            </View>
          </View>
        </View>
      );
    }
    case "table": {
      const widths = block.widths ?? block.head.map(() => 100 / block.head.length);
      return (
        <View style={s.table}>
          <View style={s.tr}>
            {block.head.map((h, i) => (
              <Text key={i} style={[s.th, { width: `${widths[i]}%` }]}>
                {clean(h)}
              </Text>
            ))}
          </View>
          {block.rows.map((row, r) => (
            <View key={r} style={[s.tr, r % 2 ? { backgroundColor: "#faf8ff" } : {}]} wrap={false}>
              {row.map((value, i) => (
                <Text
                  key={i}
                  style={[
                    s.td,
                    { width: `${widths[i]}%` },
                    i === 0 ? { fontFamily: "Helvetica-Bold" } : {},
                    i === row.length - 1 && value.includes("✓") ? { color: C.okText, fontFamily: "Helvetica-Bold" } : {},
                  ]}
                >
                  {clean(value)}
                </Text>
              ))}
            </View>
          ))}
        </View>
      );
    }
    case "chart":
      return <Chart block={block} />;
  }
}

/**
 * Blocks grouped so that a heading never ends a page: a sub-heading or a label
 * stays with the block after it, and the section band with its first group.
 * Long lists and tables may still break inside.
 */
function chunks(blocks: Block[]): Block[][] {
  const out: Block[][] = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const next = blocks[i + 1];
    if ((b.t === "h" || b.t === "label") && next && next.t !== "table" && next.t !== "chart" && !(next.t === "list" && next.items.length > 12)) {
      out.push([b, next]);
      i++;
    } else out.push([b]);
  }
  if (out.length > 1 && out[0].length === 1 && out[0][0].t === "h") out[0].push(...out.splice(1, 1)[0]);
  return out;
}

/** Boxes and short lists stay in one piece, with the section band above them. */
const unbreakable = (b: Block) => b.t === "box" || ((b.t === "data" || b.t === "list") && b.items.length <= 8);

let logo: Buffer | null = null;
async function loadLogo() {
  try {
    logo ??= await readFile(path.join(process.cwd(), "public/images/logo/paf-logo-rapport.png"));
    return logo;
  } catch {
    return null;
  }
}

function ReportDocument({ report, logo }: { report: Report; logo: Buffer | null }) {
  const cover = report.cover;
  return (
    <Document title={clean(report.title)} author="Peak Athletic Force" creator="Peak Athletic Force" language="fr">
      {cover && (
        <Page size="A4" style={s.cover}>
          <View style={s.coverInner}>
            {logo && <Image src={{ data: logo, format: "png" }} style={s.coverLogo} />}
            <Text style={s.eyebrow}>{clean(cover.eyebrow)}</Text>
            <View style={s.coverBand}>
              <Text style={s.coverTitle}>{clean(cover.title)}</Text>
              <Text style={s.coverSub}>{clean(cover.subtitle)}</Text>
            </View>
            <Text style={s.coverName}>{clean(cover.name)}</Text>
            {cover.stats && <Text style={s.coverStats}>{clean(cover.stats)}</Text>}
            <Text style={s.coverSmall}>Suivi assuré par</Text>
            <Text style={s.coverTeam}>{clean(cover.team)}</Text>
            <Text style={s.coverDate}>{report.date}</Text>
          </View>
        </Page>
      )}

      <Page size="A4" style={s.page}>
        <Text style={s.head} fixed>
          {clean(report.runningHead)}
        </Text>
        <Text
          style={s.foot}
          fixed
          render={({ pageNumber }) => `Peak Athletic Force  ·  Document confidentiel  ·  Page ${pageNumber}`}
        />

        {!cover && (
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 14, backgroundColor: C.deep, padding: 12 }}>
            {logo && <Image src={{ data: logo, format: "png" }} style={{ width: 70, height: 40, objectFit: "contain", marginRight: 14 }} />}
            <View>
              <Text style={{ color: "#fff", fontFamily: "Helvetica-Bold", fontSize: 17, lineHeight: 1.2 }}>{clean(report.title)}</Text>
              <Text style={{ color: C.lilac, fontSize: 9, marginTop: 4 }}>
                {clean(report.patient)} · {report.date} · {clean("Dr. Aroua · Coach Alioune")}
              </Text>
            </View>
          </View>
        )}

        {report.greeting.map((g, i) => (
          <Text key={i} style={i === 0 ? s.hello : s.para}>
            {clean(g)}
          </Text>
        ))}

        {report.sections.map((section, i) => (
          <View key={i}>
            {chunks(section.blocks).map((chunk, j) => (
              <View key={j} wrap={chunk.length === 1 && !unbreakable(chunk[0]) ? undefined : false}>
                {j === 0 && <Text style={s.band}>{clean(section.title)}</Text>}
                {chunk.map((b, k) => (
                  <BlockView key={k} block={b} />
                ))}
              </View>
            ))}
          </View>
        ))}

        <View style={s.closing} wrap={false}>
          {report.closing.map((c, i) => (
            <Text key={i} style={[s.para, i === report.closing.length - 1 ? { color: C.purple } : {}]}>
              {clean(c)}
            </Text>
          ))}
          <Text style={{ fontFamily: "Helvetica-Bold", color: C.deep, fontSize: 11 }}>{clean(report.signatures[0])}</Text>
          {report.signatures.slice(1).map((sig, i) => (
            <Text key={i} style={{ color: C.grey, fontSize: i === report.signatures.length - 2 ? 8.5 : 10 }}>
              {clean(sig)}
            </Text>
          ))}
        </View>

      </Page>
    </Document>
  );
}

export async function renderReportPdf(report: Report): Promise<Buffer> {
  return renderToBuffer(<ReportDocument report={report} logo={await loadLogo()} />);
}
