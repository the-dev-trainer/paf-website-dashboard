"use client";

import { useState } from "react";
import {
  addCategoryAction,
  deleteExpenseAction,
  removeCategoryAction,
  saveExpenseAction,
  startReceiptUploadAction,
} from "@/app/(insights)/insights/budget/actions";
import { T, useTr } from "@/components/insights/i18n";
import { methodLabel, type Expense, type ExpenseCategory, type FinanceMethod } from "@/lib/finance/model";
import { formatPrice } from "@/lib/site";
import { Dialog } from "../Dialog";
import { IconClose, IconEdit, IconPlus } from "../icons";
import { putFile } from "../putFile";
import { useToast } from "../Toaster";
import { btn, EmptyState, Field, inputCls, Panel } from "../ui";
import { DialogButtons, MethodSelect } from "./PaymentDialogs";
import { useAction } from "./useAction";

export type ExpenseRow = Expense & { when: string };
type Category = ExpenseCategory & { removable: boolean };
const STEP = 25;
const MAX_RECEIPT = 10 * 1024 * 1024;

export function ExpensesPanel({ rows, categories, today }: { rows: ExpenseRow[]; categories: Category[]; today: string }) {
  const tr = useTr();
  const { busy, run } = useAction();
  const [editing, setEditing] = useState<ExpenseRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<ExpenseRow | null>(null);
  const [managing, setManaging] = useState(false);
  const [shown, setShown] = useState(STEP);

  return (
    <Panel
      title="Dépenses"
      action={
        <div className="flex gap-2">
          <button type="button" onClick={() => setManaging(true)} className={btn("ghost", "sm")}>
            <T>Catégories</T>
          </button>
          <button type="button" onClick={() => setEditing("new")} className={btn("primary", "sm")}>
            <IconPlus className="h-4 w-4" />
            <T>Ajouter une dépense</T>
          </button>
        </div>
      }
    >
      {rows.length === 0 ? (
        <EmptyState title="Aucune dépense sur cette période" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead>
              <tr className="border-b border-in-border text-xs text-in-muted">
                {["Date", "Dépense", "Catégorie", "Moyen de paiement", "Montant", "Actions"].map((h) => (
                  <th key={h} scope="col" className={`px-3 py-3 font-medium first:pl-5 last:pr-5 ${h === "Montant" ? "text-right" : ""}`}>
                    <T>{h}</T>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-in-border">
              {rows.slice(0, shown).map((e) => (
                <tr key={e.id}>
                  <td className="px-3 py-3 pl-5 whitespace-nowrap text-in-muted">
                    <T>{e.when}</T>
                  </td>
                  <td className="px-3 py-3 font-medium">
                    {e.label}
                    {e.receiptPath && (
                      <a href={`/insights/budget/justificatif/${e.id}`} target="_blank" rel="noreferrer" className="block text-xs font-normal text-in-accent-text hover:underline">
                        <T>Voir le justificatif</T>
                      </a>
                    )}
                  </td>
                  <td className="px-3 py-3 text-in-muted">
                    <T>{e.category}</T>
                  </td>
                  <td className="px-3 py-3 text-in-muted">
                    <T>{methodLabel(e.method)}</T>
                  </td>
                  <td className="px-3 py-3 text-right font-semibold whitespace-nowrap tabular-nums">{formatPrice(e.amount)}</td>
                  <td className="px-3 py-3 pr-5">
                    <div className="flex gap-1">
                      <button type="button" onClick={() => setEditing(e)} className={btn("ghost", "sm")} aria-label={`${tr("Modifier")} ${e.label}`}>
                        <IconEdit className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => setDeleting(e)} className={btn("ghost", "sm")}>
                        <T>Supprimer</T>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > shown && (
        <div className="border-t border-in-border p-3 text-center">
          <button type="button" onClick={() => setShown((n) => n + STEP)} className={btn("ghost", "sm")}>
            <T>Afficher plus</T>
          </button>
        </div>
      )}

      <Dialog open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? "Ajouter une dépense" : "Modifier la dépense"} wide>
        {editing && <ExpenseForm expense={editing === "new" ? null : editing} categories={categories} today={today} onClose={() => setEditing(null)} />}
      </Dialog>
      <Dialog open={!!deleting} onClose={() => setDeleting(null)} title="Supprimer la dépense" description={deleting ? `${deleting.label} · ${formatPrice(deleting.amount)}` : undefined}>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => deleteExpenseAction(deleting!.id),
              () => setDeleting(null),
            );
          }}
        >
          <p className="text-sm text-in-muted">
            <T>Elle ne compte plus dans le budget. L’opération reste dans l’historique.</T>
          </p>
          <DialogButtons busy={busy} onCancel={() => setDeleting(null)} label="Supprimer" danger />
        </form>
      </Dialog>
      <Dialog open={managing} onClose={() => setManaging(false)} title="Catégories de dépenses">
        <Categories categories={categories} />
      </Dialog>
    </Panel>
  );
}

function ExpenseForm({ expense: x, categories, today, onClose }: { expense: ExpenseRow | null; categories: Category[]; today: string; onClose: () => void }) {
  const tr = useTr();
  const toast = useToast();
  const { busy, run } = useAction();
  const [method, setMethod] = useState<FinanceMethod | "">(x?.method ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  // One key per opened form: a double click records one expense.
  const [requestId] = useState(() => crypto.randomUUID());
  const error = (body: string) => toast({ tone: "error", title: "Action impossible", body });

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    let receiptPath: string | null = null;
    if (file) {
      if (file.size > MAX_RECEIPT) return error("Le justificatif dépasse 10 Mo.");
      setProgress(0);
      const up = await startReceiptUploadAction({ fileName: file.name, contentType: file.type });
      const failed = up.ok ? await putFile(up.signedUrl, file, file.type, setProgress) : up.message;
      setProgress(null);
      if (!up.ok || failed) return error(failed ?? "");
      receiptPath = up.path;
    }
    run(
      () =>
        saveExpenseAction({
          id: x?.id ?? null,
          label: String(fd.get("label")),
          categoryId: String(fd.get("categoryId")),
          amount: Number(fd.get("amount")),
          spentOn: String(fd.get("spentOn")),
          method: method as FinanceMethod,
          requestId,
          receiptPath,
          receiptName: receiptPath && file ? file.name.slice(0, 200) : null,
        }),
      onClose,
    );
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <Field label="Nom ou description" htmlFor="ex-label">
        <input id="ex-label" name="label" required minLength={2} maxLength={160} defaultValue={x?.label} className={inputCls} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Catégorie" htmlFor="ex-category">
          <select id="ex-category" name="categoryId" required defaultValue={x?.categoryId ?? ""} className={inputCls}>
            <option value="" disabled>
              {tr("Choisir")}
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {tr(c.name)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Montant (FCFA)" htmlFor="ex-amount">
          <input id="ex-amount" name="amount" type="number" inputMode="numeric" min={1} step={1} required defaultValue={x?.amount} className={inputCls} />
        </Field>
        <Field label="Date" htmlFor="ex-date">
          <input id="ex-date" name="spentOn" type="date" required defaultValue={x?.spentOn ?? today} className={inputCls} />
        </Field>
        <Field label="Moyen de paiement" htmlFor="ex-method">
          <MethodSelect id="ex-method" value={method} onChange={setMethod} />
        </Field>
      </div>
      <Field label="Justificatif" htmlFor="ex-receipt" hint={x?.receiptName ? `Actuel : ${x.receiptName}` : "Facultatif. PDF ou image, 10 Mo maximum."}>
        <input
          id="ex-receipt"
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm text-in-muted file:mr-3 file:h-9 file:rounded-lg file:border-0 file:bg-in-subtle file:px-3 file:text-sm file:font-medium file:text-in-fg"
        />
      </Field>
      {progress !== null && (
        <p role="status" className="text-sm text-in-muted">
          <T>Envoi du justificatif : {progress} %</T>
        </p>
      )}
      <DialogButtons busy={busy || progress !== null} onCancel={onClose} label={x ? "Enregistrer" : "Ajouter la dépense"} />
    </form>
  );
}

function Categories({ categories }: { categories: Category[] }) {
  const tr = useTr();
  const { busy, run } = useAction();
  const [name, setName] = useState("");
  return (
    <div className="space-y-5">
      <ul className="max-h-72 divide-y divide-in-border overflow-y-auto rounded-lg border border-in-border text-sm">
        {categories.map((c) => (
          <li key={c.id} className="flex min-h-10 items-center justify-between gap-3 px-4">
            <T>{c.name}</T>
            {c.removable && (
              <button type="button" disabled={busy} onClick={() => run(() => removeCategoryAction(c.id))} aria-label={`${tr("Supprimer")} ${c.name}`} className="rounded p-1.5 text-in-faint hover:text-in-urgent">
                <IconClose className="h-4 w-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () => addCategoryAction(name),
            () => setName(""),
          );
        }}
      >
        <Field label="Nouvelle catégorie" htmlFor="cat-name" className="flex-1">
          <input id="cat-name" value={name} required minLength={2} maxLength={60} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </Field>
        <button type="submit" disabled={busy} className={btn("primary")}>
          <T>Ajouter</T>
        </button>
      </form>
    </div>
  );
}
