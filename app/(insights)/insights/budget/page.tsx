import type { Metadata } from "next";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/consultations/PaymentClient";
import { BudgetFilters } from "@/components/insights/finance/BudgetFilters";
import { EvolutionChart, MonthlyChart, SharesChart } from "@/components/insights/finance/BudgetCharts";
import { DatabaseNotice } from "@/components/insights/finance/DatabaseNotice";
import { ExpensesPanel } from "@/components/insights/finance/ExpensesPanel";
import { TransactionsPanel } from "@/components/insights/finance/TransactionsPanel";
import { T } from "@/components/insights/i18n";
import { PageHeader, PageSkeleton, Panel } from "@/components/insights/ui";
import { byPlan, bySource, expensesByCategory, inPeriod, monthly, monthsAround, resolvePeriod, series, totals } from "@/lib/finance/model";
import { getBudget, ifReady } from "@/lib/finance/service";
import { requireAdmin } from "@/lib/insights/auth/access";
import { formatDate, formatRelative, todayISO } from "@/lib/insights/domain/dates";
import { fullName, listClientSummaries, listCoaches } from "@/lib/insights/services/queries";
import { formatPrice } from "@/lib/site";

export const metadata: Metadata = { title: "Budget" };

export default function BudgetPage({ searchParams }: PageProps<"/insights/budget">) {
  return (
    <>
      <PageHeader title="Budget" description="Revenus vérifiés, dépenses et bénéfice net de PAF. Visible par les administrateurs seulement." />
      <Suspense fallback={<PageSkeleton rows={8} />}>
        <Budget searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Budget({ searchParams }: Pick<PageProps<"/insights/budget">, "searchParams">) {
  const admin = await requireAdmin();
  const { periode, du, au } = await searchParams;
  const today = todayISO();
  const period = resolvePeriod(periode, du, au, today);
  const [budget, coaches, clients] = await Promise.all([ifReady(getBudget(admin)), listCoaches(), listClientSummaries()]);
  if (!budget) return <DatabaseNotice />;
  const { transactions, expenses, categories, log } = budget;

  const all = totals(transactions, expenses, period);
  const month = totals(transactions, expenses, { from: `${today.slice(0, 7)}-01`, to: today });
  const sources = bySource(transactions, period);
  const open = transactions.filter((t) => ["due", "review", "rejected"].includes(t.status));
  const review = open.filter((t) => t.status === "review").length;
  const sum = (rows: { amount: number }[]) => rows.reduce((n, r) => n + r.amount, 0);
  const from = (match: (id: string) => boolean) => sum(sources.filter((s) => match(s.id)));

  return (
    <>
      <AutoRefresh seconds={60} />
      <BudgetFilters key={`${period.id}${period.from}${period.to}`} period={period} />
      <div className="space-y-6">
        <p className="text-sm text-in-muted">
          <T>
            Du {formatDate(period.from)} au {formatDate(period.to)}
          </T>
        </p>
        <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Tile label="Revenus" value={all.revenue} />
          <Tile label="Dépenses" value={all.expenses} />
          <Tile label="Bénéfice net" value={all.net} negative={all.net < 0} />
          <Tile label="Paiements en attente" value={sum(open)} note={`${open.length} paiements, dont ${review} à vérifier`} />
        </dl>
        <div className="grid gap-6 lg:grid-cols-2">
          <Summary
            title="Ce mois-ci"
            rows={[
              ["Revenus", month.revenue],
              ["Dépenses", month.expenses],
              ["Bénéfice net", month.net],
            ]}
          />
          <Summary
            title="Revenus de la période"
            rows={[
              ["Nouvelles inscriptions", from((s) => s.startsWith("new_"))],
              ["Renouvellements", from((s) => s === "renewal")],
              ["E-books", from((s) => s === "ebook")],
            ]}
          />
        </div>

        <EvolutionChart points={series(transactions, expenses, period)} />
        <MonthlyChart points={monthly(transactions, expenses, monthsAround(period))} />
        <div className="grid gap-6 lg:grid-cols-2">
          <SharesChart title="Revenus par pack" shares={byPlan(transactions, period)} kind="revenue" empty="Aucun pack payé sur cette période." />
          <SharesChart title="Revenus par source" shares={sources} kind="revenue" empty="Aucun revenu sur cette période." />
        </div>
        <SharesChart title="Dépenses par catégorie" shares={expensesByCategory(expenses, period)} kind="expenses" empty="Aucune dépense sur cette période." />

        <TransactionsPanel
          today={today}
          coaches={coaches.filter((c) => c.active).map((c) => ({ id: c.id, name: c.name }))}
          clients={clients.map(({ client }) => ({ id: client.id, name: fullName(client) }))}
          rows={transactions
            .map((t) => ({ ...t, when: formatDate(t.date), inPeriod: inPeriod(t.date, period) }))
            .filter((t) => t.inPeriod || ["due", "review", "rejected"].includes(t.status))}
        />
        <ExpensesPanel
          today={today}
          categories={categories}
          rows={expenses.filter((e) => inPeriod(e.spentOn, period)).map((e) => ({ ...e, when: formatDate(e.spentOn) }))}
        />

        <Panel title="Historique des opérations">
          {log.length === 0 ? (
            <p className="px-5 py-4 text-sm text-in-muted">
              <T>Aucune opération pour le moment.</T>
            </p>
          ) : (
            <ol className="max-h-[28rem] divide-y divide-in-border overflow-y-auto">
              {log.map((l) => (
                <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-5 py-3 text-sm">
                  <span className="min-w-0">
                    <T>{l.message}</T>
                    {l.amount !== null && <span className="ml-2 font-semibold tabular-nums">{formatPrice(l.amount)}</span>}
                  </span>
                  <span className="text-xs text-in-muted">
                    <T>{l.actor || "Automatique"}</T> · <T>{formatRelative(l.createdAt)}</T>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </>
  );
}

function Tile({ label, value, note, negative = false }: { label: string; value: number; note?: string; negative?: boolean }) {
  return (
    <div className="rounded-xl border border-in-border bg-in-surface p-5">
      <dt className="text-xs font-medium text-in-muted">
        <T>{label}</T>
      </dt>
      <dd className={`mt-2 text-[1.45rem] leading-tight font-semibold tracking-tight ${negative ? "text-in-urgent" : ""}`}>{formatPrice(value)}</dd>
      {note && (
        <dd className="mt-1 text-xs text-in-muted">
          <T>{note}</T>
        </dd>
      )}
    </div>
  );
}

function Summary({ title, rows }: { title: string; rows: [string, number][] }) {
  return (
    <Panel title={title}>
      <dl className="divide-y divide-in-border text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 px-5 py-3">
            <dt className="text-in-muted">
              <T>{label}</T>
            </dt>
            <dd className={`font-semibold tabular-nums ${value < 0 ? "text-in-urgent" : ""}`}>{formatPrice(value)}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
