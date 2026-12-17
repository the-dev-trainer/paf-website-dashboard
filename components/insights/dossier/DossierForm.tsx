"use client";

import { T, useTr } from "@/components/insights/i18n";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { finalizeDossierAction, saveDossierAction } from "@/app/(insights)/insights/consultations/actions";
import { compute, scoreQuestionnaire, type ComputeContext, type Tone } from "@/lib/insights/dossier/compute";
import {
  cellKey,
  sectionsFor,
  sectionState,
  statusKey,
  type Answers,
  type Column,
  type DossierKind,
  type Field,
  type Section,
  type SectionState,
} from "@/lib/insights/dossier/schema";
import { IconAlert, IconCheck, IconChevronRight } from "../icons";
import { btn, inputCls } from "../ui";

/**
 * The consultation form, one section at a time. Every change is saved a
 * moment later; once each section is "complétée" or "non réalisée", the
 * compte rendu can be generated.
 */

type Save = { state: "idle" | "pending" | "saving" | "saved" | "error"; at?: string; message?: string };
type Set = (key: string, value: string | string[] | null) => void;

const TONE_TEXT: Record<Tone, string> = { ok: "text-in-ok", warn: "text-in-warn", urgent: "text-in-urgent" };
const TONE_BOX: Record<Tone, string> = {
  ok: "border-in-ok/30 bg-in-ok-soft text-in-ok",
  warn: "border-in-warn/30 bg-in-warn-soft text-in-warn",
  urgent: "border-in-urgent/30 bg-in-urgent-soft text-in-urgent",
};
const SPAN = { 1: "sm:col-span-1", 2: "sm:col-span-2", 3: "sm:col-span-3", 4: "sm:col-span-4" } as const;

/** Every answer key of a section, to count what is filled in. */
function sectionKeys(section: Section): string[] {
  const keys: string[] = [];
  for (const sub of section.subsections)
    for (const f of sub.fields) {
      if (f.type === "note" || f.type === "computed") continue;
      if (f.type === "grid") for (const r of f.rows) for (const c of f.columns) keys.push(cellKey(f.key, r.key, c.key));
      else if (f.type === "questionnaire") f.items.forEach((_, i) => keys.push(`${f.key}.${i + 1}`));
      else keys.push(f.key);
    }
  return keys;
}
const filled = (v: Answers[string] | undefined) => (Array.isArray(v) ? v.length > 0 : !!v && v.trim() !== "");

const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

export function DossierForm({
  dossierId,
  kind,
  initial,
  ctx,
  title,
  compteRenduHref,
}: {
  dossierId: string;
  kind: DossierKind;
  initial: Answers;
  ctx: ComputeContext;
  title: string;
  compteRenduHref: string;
}) {
  const tr = useTr();
  const router = useRouter();
  const sections = sectionsFor(kind);
  const [answers, setAnswers] = useState<Answers>(initial);
  // Opens on the first section still to fill in.
  const [active, setActive] = useState(() => Math.max(0, sections.findIndex((s) => sectionState(initial, s.key) === "todo")));
  const [save, setSave] = useState<Save>({ state: "idle" });
  const [finalError, setFinalError] = useState<string | null>(null);
  const [finalizing, startFinalize] = useTransition();
  const top = useRef<HTMLDivElement>(null);

  /* ---------------- autosave ---------------- */

  const latest = useRef(answers);
  const dirty = useRef(false);
  const chain = useRef<Promise<boolean>>(Promise.resolve(true));
  const first = useRef(true);

  const flush = useCallback(() => {
    chain.current = chain.current.then(async () => {
      if (!dirty.current) return true;
      dirty.current = false;
      setSave({ state: "saving" });
      const r = await saveDossierAction(dossierId, latest.current).catch(() => ({ ok: false, message: "Connexion perdue." }) as const);
      if (!r.ok) {
        dirty.current = true;
        setSave({ state: "error", message: r.message ?? "Enregistrement impossible." });
        return false;
      }
      setSave(dirty.current ? { state: "pending" } : { state: "saved", at: "savedAt" in r ? r.savedAt : undefined });
      return true;
    });
    return chain.current;
  }, [dossierId]);

  useEffect(() => {
    latest.current = answers;
    if (first.current) {
      first.current = false;
      return;
    }
    dirty.current = true;
    setSave((s) => (s.state === "saving" ? s : { state: "pending" }));
    const t = setTimeout(flush, 900);
    return () => clearTimeout(t);
  }, [answers, flush]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const set: Set = useCallback((key, value) => {
    setAnswers((prev) => {
      const next = { ...prev };
      if (value === null || (Array.isArray(value) ? value.length === 0 : value === "")) delete next[key];
      else next[key] = value;
      return next;
    });
  }, []);

  /* ---------------- navigation ---------------- */

  const go = (i: number) => {
    void flush();
    setActive(i);
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const states = sections.map((s) => sectionState(answers, s.key));
  const done = states.filter((s) => s !== "todo").length;
  const complete = done === sections.length;
  const counts = useMemo(
    () =>
      sections.map((s) => {
        const keys = sectionKeys(s);
        return { filled: keys.filter((k) => filled(answers[k])).length, total: keys.length };
      }),
    [sections, answers],
  );

  const section = sections[active];
  const state = states[active];
  const mark = (value: SectionState) => {
    set(statusKey(section.key), value === "todo" ? null : value);
    if (value !== "todo" && active < sections.length - 1) {
      const next = sections.findIndex((s, i) => i > active && sectionState(answers, s.key) === "todo");
      if (next > -1) setTimeout(() => go(next), 150);
    }
  };

  const finalize = () => {
    setFinalError(null);
    startFinalize(async () => {
      await flush();
      const r = await finalizeDossierAction(dossierId, latest.current);
      if (!r.ok) return setFinalError(r.message ?? "Le compte rendu n’a pas pu être généré.");
      dirty.current = false;
      router.push(compteRenduHref);
    });
  };

  return (
    <div ref={top} className="scroll-mt-24">
      {/* Progress and saving */}
      <div className="sticky top-0 z-20 -mx-4 mb-5 border-b border-in-border bg-in-bg/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2 text-sm">
              <span className="font-semibold">{title}</span>
              <span className="text-in-muted">
                <T>· {done}/{sections.length} sections</T>
              </span>
            </div>
            <div className="mt-1.5 h-1.5 max-w-md overflow-hidden rounded-full bg-in-subtle">
              <div className="h-full rounded-full bg-in-accent transition-[width] duration-300" style={{ width: `${(done / sections.length) * 100}%` }} />
            </div>
          </div>
          <SaveStatus save={save} onRetry={() => void flush()} />
          <button type="button" className={btn("primary")} disabled={!complete || finalizing} onClick={finalize}>
            <T>{finalizing ? "Génération…" : "Générer le compte rendu"}</T>
          </button>
        </div>
        {!complete && (
          <p className="mt-2 text-xs text-in-faint">
            <T>Le compte rendu se débloque quand chaque section est marquée « complétée » ou « non réalisée ».</T>
          </p>
        )}
        {finalError && (
          <p role="alert" className="mt-2 text-sm text-in-urgent">
            <T>{finalError}</T>
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        {/* Sections */}
        <nav aria-label={tr("Sections du dossier")} className="lg:sticky lg:top-28 lg:self-start">
          <ol className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {sections.map((s, i) => (
              <li key={s.key} className="shrink-0">
                <button
                  type="button"
                  onClick={() => go(i)}
                  aria-current={i === active ? "step" : undefined}
                  className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    i === active ? "border-in-accent bg-in-accent-soft" : "border-in-border bg-in-surface hover:bg-in-subtle"
                  }`}
                >
                  <StateDot state={states[i]} letter={s.letter} />
                  <span className="min-w-0">
                    <span className="block truncate text-[0.8rem] font-medium lg:whitespace-normal">{s.title}</span>
                    <span className="block text-[0.7rem] text-in-faint">
                      <T>{states[i] === "skipped" ? "Non réalisée" : states[i] === "done" ? "Complétée" : `${counts[i].filled} champ${counts[i].filled > 1 ? "s" : ""} rempli${counts[i].filled > 1 ? "s" : ""}`}</T>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        {/* Current section */}
        <div className="min-w-0">
          <header className="mb-4">
            <p className="text-[0.7rem] font-semibold tracking-[0.12em] text-in-accent-text uppercase">
              <T>Section {section.letter}
              {state === "skipped" && " · non réalisée"}
              {state === "done" && " · complétée"}</T>
            </p>
            <h2 className="mt-1 text-lg font-semibold">{section.title}</h2>
            <p className="mt-0.5 text-sm text-in-muted">{section.summary}</p>
          </header>

          <fieldset disabled={state === "skipped"} className={state === "skipped" ? "opacity-55" : ""}>
            <div className="space-y-5">
              {section.subsections.map((sub) => (
                <section key={sub.key} className="rounded-xl border border-in-border bg-in-surface">
                  <header className="border-b border-in-border px-5 py-3">
                    <h3 className="text-sm font-semibold">{sub.title}</h3>
                    {sub.hint && <p className="mt-0.5 text-xs text-in-muted">{sub.hint}</p>}
                  </header>
                  <div className="grid gap-x-4 gap-y-5 p-5 sm:grid-cols-4">
                    {sub.fields.map((f) => (
                      <div key={f.key} className={`min-w-0 ${SPAN[f.type === "grid" || f.type === "questionnaire" ? 4 : (f.span ?? 1)]}`}>
                        <FieldView field={f} answers={answers} set={set} ctx={ctx} />
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </fieldset>

          {/* Section status */}
          <div className="mt-6 flex flex-col gap-3 rounded-xl border border-in-border bg-in-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm">
              <p className="font-medium"><T>Cette section est-elle terminée ?</T></p>
              <p className="text-xs text-in-muted"><T>« Non réalisée » : la section n’apparaîtra pas dans le compte rendu.</T></p>
            </div>
            <div className="flex flex-wrap gap-2">
              {state !== "todo" && (
                <button type="button" className={btn("ghost", "sm")} onClick={() => mark("todo")}>
                  <T>Reprendre</T>
                </button>
              )}
              <button
                type="button"
                className={btn(state === "skipped" ? "primary" : "secondary", "sm")}
                aria-pressed={state === "skipped"}
                onClick={() => mark(state === "skipped" ? "todo" : "skipped")}
              >
                <T>Non réalisée</T>
              </button>
              <button
                type="button"
                className={btn(state === "done" ? "primary" : "secondary", "sm")}
                aria-pressed={state === "done"}
                onClick={() => mark(state === "done" ? "todo" : "done")}
              >
                <IconCheck className="h-3.5 w-3.5" /> <T>Section complétée</T>
              </button>
            </div>
          </div>

          <div className="mt-4 flex justify-between gap-2">
            <button type="button" className={btn("ghost", "sm")} disabled={active === 0} onClick={() => go(active - 1)}>
              ← {active > 0 ? sections[active - 1].title : <T>Précédente</T>}
            </button>
            {active < sections.length - 1 && (
              <button type="button" className={btn("secondary", "sm")} onClick={() => go(active + 1)}>
                {sections[active + 1].title} <IconChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SaveStatus({ save, onRetry }: { save: Save; onRetry: () => void }) {
  const text =
    save.state === "pending" || save.state === "saving"
      ? "Enregistrement…"
      : save.state === "saved"
        ? `Enregistré${save.at ? ` à ${timeLabel(save.at)}` : ""}`
        : save.state === "error"
          ? save.message
          : "Enregistrement automatique";
  return (
    <p aria-live="polite" className={`flex items-center gap-2 text-xs ${save.state === "error" ? "text-in-urgent" : "text-in-muted"}`}>
      {save.state === "saved" && <IconCheck className="h-3.5 w-3.5 text-in-ok" />}
      {save.state === "error" && <IconAlert className="h-3.5 w-3.5" />}
      {text}
      {save.state === "error" && (
        <button type="button" onClick={onRetry} className="font-medium underline">
          <T>Réessayer</T>
        </button>
      )}
    </p>
  );
}

function StateDot({ state, letter }: { state: SectionState; letter: string }) {
  const cls =
    state === "done" ? "bg-in-ok text-white" : state === "skipped" ? "bg-in-subtle text-in-faint line-through" : "border border-in-border text-in-muted";
  return (
    <span aria-hidden="true" className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${cls}`}>
      {state === "done" ? <IconCheck className="h-3.5 w-3.5" /> : letter}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Fields                                                              */
/* ------------------------------------------------------------------ */

const text = (a: Answers, k: string) => (typeof a[k] === "string" ? (a[k] as string) : "");
const items = (a: Answers, k: string) => (Array.isArray(a[k]) ? (a[k] as string[]) : []);

function Label({ id, label, hint }: { id?: string; label: string; hint?: string }) {
  return (
    <>
      <label htmlFor={id} className="mb-1.5 block text-[0.8rem] font-medium text-in-fg">
        {label}
      </label>
      {hint && <p className="-mt-1 mb-1.5 text-xs text-in-faint">{hint}</p>}
    </>
  );
}

const fid = (k: string) => `f-${k.replace(/[^a-zA-Z0-9_-]/g, "-")}`;

function FieldView({ field: f, answers, set, ctx }: { field: Field; answers: Answers; set: Set; ctx: ComputeContext }) {
  switch (f.type) {
    case "text":
    case "date":
      return (
        <>
          <Label id={fid(f.key)} label={f.label} hint={f.hint} />
          <input
            id={fid(f.key)}
            type={f.type}
            className={inputCls}
            value={text(answers, f.key)}
            onChange={(e) => set(f.key, e.target.value)}
          />
        </>
      );
    case "textarea":
      return (
        <>
          <Label id={fid(f.key)} label={f.label} hint={f.hint} />
          <textarea
            id={fid(f.key)}
            rows={3}
            className={`${inputCls} h-auto min-h-20 py-2 leading-relaxed`}
            value={text(answers, f.key)}
            onChange={(e) => set(f.key, e.target.value)}
          />
        </>
      );
    case "number":
      return (
        <>
          <Label id={fid(f.key)} label={f.label} hint={f.hint} />
          <div className="relative">
            <input
              id={fid(f.key)}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              className={`${inputCls} ${f.unit ? "pr-14" : ""}`}
              value={text(answers, f.key)}
              onChange={(e) => set(f.key, e.target.value)}
            />
            {f.unit && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-in-faint">{f.unit}</span>}
          </div>
        </>
      );
    case "choice":
      return <Choice field={f} answers={answers} set={set} />;
    case "scale":
      return (
        <>
          <Label label={f.label} hint={f.hint} />
          <Scale value={text(answers, f.key)} min={f.min} max={f.max} label={f.label} onChange={(v) => set(f.key, v)} />
        </>
      );
    case "computed": {
      const r = compute(f.compute, answers, ctx);
      return (
        <>
          <p className="mb-1.5 text-[0.8rem] font-medium text-in-fg">{f.label}</p>
          <p
            aria-live="polite"
            className={`flex min-h-10 items-center rounded-lg border border-dashed px-3 py-2 text-sm ${
              r ? (r.tone ? TONE_BOX[r.tone] : "border-in-border bg-in-subtle text-in-fg") : "border-in-border text-in-faint"
            }`}
          >
            <T>{r ? r.text : "Calculé automatiquement"}</T>
          </p>
        </>
      );
    }
    case "note":
      return (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            f.tone === "alert"
              ? "border-in-urgent/30 bg-in-urgent-soft text-in-urgent"
              : f.tone === "rule"
                ? "border-in-warn/30 bg-in-warn-soft text-in-warn"
                : "border-in-border bg-in-subtle text-in-muted"
          }`}
        >
          {f.label && <p className="font-semibold text-in-fg">{f.label}</p>}
          <p className="whitespace-pre-line">{f.text}</p>
        </div>
      );
    case "grid":
      return <Grid field={f} answers={answers} set={set} />;
    case "questionnaire":
      return <Questionnaire field={f} answers={answers} set={set} />;
  }
}

function Choice({ field: f, answers, set }: { field: Extract<Field, { type: "choice" }>; answers: Answers; set: Set }) {
  const tr = useTr();
  const selected = f.multiple ? items(answers, f.key) : [text(answers, f.key)].filter(Boolean);
  const toggle = (o: string) => {
    if (f.multiple) set(f.key, selected.includes(o) ? selected.filter((x) => x !== o) : [...selected, o]);
    else set(f.key, selected[0] === o ? null : o);
  };
  return (
    <div role="group" aria-label={f.label}>
      <Label label={f.label} hint={f.hint ?? (f.multiple ? "Plusieurs choix possibles." : undefined)} />
      <div className="flex flex-wrap gap-1.5">
        {f.options.map((o) => {
          const on = selected.includes(o);
          return (
            <button
              key={o}
              type="button"
              role={f.multiple ? "checkbox" : "radio"}
              aria-checked={on}
              onClick={() => toggle(o)}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-left text-[0.8rem] transition-colors ${
                on ? "border-in-accent bg-in-accent text-in-accent-fg" : "border-in-border bg-in-surface text-in-fg hover:bg-in-subtle"
              }`}
            >
              {on && f.multiple && <IconCheck className="h-3 w-3" />}
              {o}
            </button>
          );
        })}
      </div>
      {f.other && (
        <input
          aria-label={tr(`${f.label} : autre`)}
          placeholder={tr("Autre (préciser)")}
          className={`${inputCls} mt-2 h-9`}
          value={text(answers, `${f.key}.autre`)}
          onChange={(e) => set(`${f.key}.autre`, e.target.value)}
        />
      )}
    </div>
  );
}

function Scale({ value, min, max, label, onChange }: { value: string; min: number; max: number; label: string; onChange: (v: string | null) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1">
      {Array.from({ length: max - min + 1 }, (_, i) => String(min + i)).map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(value === v ? null : v)}
          className={`h-8 min-w-8 rounded-md border px-2 text-[0.8rem] tabular-nums transition-colors ${
            value === v ? "border-in-accent bg-in-accent text-in-accent-fg" : "border-in-border bg-in-surface hover:bg-in-subtle"
          }`}
        >
          {v}
        </button>
      ))}
    </div>
  );
}

function Cell({ column, value, label, onChange }: { column: Column; value: string; label: string; onChange: (v: string) => void }) {
  const base = "block w-full rounded-md border border-in-border bg-in-surface px-2 text-[0.8rem] focus:border-in-accent focus:outline-none";
  switch (column.type) {
    case "check":
      return (
        <input
          type="checkbox"
          aria-label={label}
          className="h-4 w-4 accent-[var(--in-accent)]"
          checked={value === "1"}
          onChange={(e) => onChange(e.target.checked ? "1" : "")}
        />
      );
    case "select":
      return (
        <select aria-label={label} className={`${base} h-8`} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">—</option>
          {column.options?.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      );
    case "textarea":
      return <textarea aria-label={label} rows={2} className={`${base} min-h-14 py-1.5 leading-snug`} value={value} onChange={(e) => onChange(e.target.value)} />;
    default:
      return (
        <input
          aria-label={label}
          inputMode={column.type === "number" ? "decimal" : undefined}
          className={`${base} h-8`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}

function Grid({ field: f, answers, set }: { field: Extract<Field, { type: "grid" }>; answers: Answers; set: Set }) {
  const wide = f.columns.some((c) => c.type === "textarea") || f.columns.length > 3;
  return (
    <div>
      <Label label={f.label} hint={f.hint} />
      <div className="overflow-x-auto rounded-lg border border-in-border">
        <table className={`w-full border-collapse text-left text-[0.8rem] ${wide ? "min-w-[44rem]" : ""}`}>
          <thead className="bg-in-subtle text-[0.7rem] tracking-wide text-in-muted uppercase">
            <tr>
              <th scope="col" className="w-[30%] px-3 py-2 font-semibold">
                {f.numbered ? "#" : ""}
              </th>
              {f.columns.map((c) => (
                <th key={c.key} scope="col" className={`px-2 py-2 font-semibold ${c.type === "check" ? "w-16 text-center" : ""}`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {f.rows.map((r, i) => (
              <GridRow key={r.key} field={f} row={r} groupStart={!!r.group && r.group !== f.rows[i - 1]?.group} answers={answers} set={set} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GridRow({
  field: f,
  row: r,
  groupStart,
  answers,
  set,
}: {
  field: Extract<Field, { type: "grid" }>;
  row: Extract<Field, { type: "grid" }>["rows"][number];
  groupStart: boolean;
  answers: Answers;
  set: Set;
}) {
  return (
    <>
      {groupStart && (
        <tr className="border-t border-in-border bg-in-accent-soft/60">
          <th colSpan={f.columns.length + 1} scope="colgroup" className="px-3 py-1.5 text-[0.72rem] font-semibold text-in-accent-text">
            {r.group}
          </th>
        </tr>
      )}
      <tr className="border-t border-in-border align-top">
        <th scope="row" className="px-3 py-2 font-medium text-in-fg">
          {f.numbered ? <span className="text-in-faint">{r.label}</span> : r.label}
          {r.hint && <span className="block text-[0.7rem] font-normal text-in-faint">{r.hint}</span>}
        </th>
        {f.columns.map((c) => {
          const k = cellKey(f.key, r.key, c.key);
          return (
            <td key={c.key} className={`px-2 py-1.5 ${c.type === "check" ? "text-center align-middle" : ""}`}>
              <Cell column={c} value={text(answers, k)} label={`${f.numbered ? `Ligne ${r.label}` : r.label} · ${c.label}`} onChange={(v) => set(k, v)} />
            </td>
          );
        })}
      </tr>
    </>
  );
}

function Questionnaire({ field: f, answers, set }: { field: Extract<Field, { type: "questionnaire" }>; answers: Answers; set: Set }) {
  const score = scoreQuestionnaire(answers, f.key, f.score);
  return (
    <div>
      <Label label={f.label} hint={f.hint} />
      <ol className="divide-y divide-in-border rounded-lg border border-in-border">
        {f.items.map((item, i) => (
          <li key={i} className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[0.8rem]">
              <span className="mr-1.5 text-in-faint tabular-nums">{i + 1}.</span>
              {item}
            </span>
            <Scale value={text(answers, `${f.key}.${i + 1}`)} min={f.min} max={f.max} label={item} onChange={(v) => set(`${f.key}.${i + 1}`, v)} />
          </li>
        ))}
      </ol>
      <p aria-live="polite" className={`mt-2 text-sm font-medium ${score ? TONE_TEXT[score.tone] : "text-in-faint"}`}>
        <T>{score ? `${score.text}${score.answered < score.total ? ` (${score.answered}/${score.total} réponses)` : ""}` : "Score calculé automatiquement."}</T>
      </p>
    </div>
  );
}
