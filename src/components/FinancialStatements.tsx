import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileSpreadsheet,
  Printer,
  Scale,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  computeAssetMonthlyProfitShare,
  formatCurrency,
  getTodayIso,
  type AssetHoldingRecord,
  type BankSummary,
  type CardSummary,
  type Currency,
  type DebtLedgerRecord,
  type IncomeSourceRecord,
  type TransactionRecord,
} from '../lib/ledger';

type StatementTab = 'balance_sheet' | 'trial_balance' | 'profit_loss';

interface FinancialStatementsProps {
  currency: Currency;
  enabledCurrencies: string[];
  privacyMasked: boolean;
  transactions: TransactionRecord[];
  incomes: IncomeSourceRecord[];
  assets: AssetHoldingRecord[];
  debts: DebtLedgerRecord[];
  allBankSummaries: BankSummary[];
  allCardSummaries: CardSummary[];
}

export function FinancialStatements({
  currency,
  enabledCurrencies,
  privacyMasked,
  transactions,
  incomes,
  assets,
  debts,
  allBankSummaries,
  allCardSummaries,
}: FinancialStatementsProps) {
  const [tab, setTab] = useState<StatementTab>('balance_sheet');
  const [selectedCur, setSelectedCur] = useState<Currency>(currency);

  const cur = enabledCurrencies.includes(selectedCur) ? selectedCur : currency;
  const fmt = (amount: number, code: Currency = cur) =>
    privacyMasked ? '••••••' : formatCurrency(amount, code);

  const statementData = useMemo(() => {
    const banks = allBankSummaries.filter((b) => b.bank.currency === cur);
    const cards = allCardSummaries.filter((c) => c.card.currency === cur);
    const curAssets = assets.filter((a) => a.currency === cur);
    const curOpenDebts = debts.filter((d) => d.currency === cur && d.status === 'open');
    const curIncomes = incomes.filter((i) => i.currency === cur);
    const curTx = transactions.filter((t) => t.currency === cur);

    // Assets
    const positiveBanks = banks.filter((b) => b.currentBalance >= 0);
    const overdraftBanks = banks.filter((b) => b.currentBalance < 0);
    const totalBanksAsset =
      Math.round(positiveBanks.reduce((s, b) => s + b.currentBalance, 0) * 100) / 100;
    const totalInvestmentsAsset =
      Math.round(curAssets.reduce((s, a) => s + Number(a.value || 0), 0) * 100) / 100;
    const receivables = curOpenDebts.filter((d) => d.kind === 'receivable');
    const totalReceivables =
      Math.round(receivables.reduce((s, d) => s + Number(d.amount || 0), 0) * 100) / 100;

    const totalAssets =
      Math.round((totalBanksAsset + totalInvestmentsAsset + totalReceivables) * 100) / 100;

    // Liabilities
    const totalCardLiabilities =
      Math.round(cards.reduce((s, c) => s + Math.max(0, c.totalUsed), 0) * 100) / 100;
    const totalOverdrafts =
      Math.round(overdraftBanks.reduce((s, b) => s + Math.abs(b.currentBalance), 0) * 100) / 100;
    const payables = curOpenDebts.filter((d) => d.kind === 'payable');
    const totalPayables =
      Math.round(payables.reduce((s, d) => s + Number(d.amount || 0), 0) * 100) / 100;

    const totalLiabilities =
      Math.round((totalCardLiabilities + totalOverdrafts + totalPayables) * 100) / 100;

    const netWorthEquity = Math.round((totalAssets - totalLiabilities) * 100) / 100;

    // Profit & Loss
    const incomeByCat = new Map<string, { category: string; amount: number; items: string[] }>();
    for (const inc of curIncomes) {
      const entry = incomeByCat.get(inc.incomeType) || {
        category: inc.incomeType,
        amount: 0,
        items: [],
      };
      entry.amount = Math.round((entry.amount + Number(inc.amount || 0)) * 100) / 100;
      entry.items.push(inc.subCategory ? `${inc.name} (${inc.subCategory})` : inc.name);
      incomeByCat.set(inc.incomeType, entry);
    }

    const assetProfitRows = curAssets
      .map((a) => ({
        name: a.name,
        share: a.shareRatio ?? 100,
        profit: computeAssetMonthlyProfitShare(a).userShareProfit,
      }))
      .filter((r) => r.profit !== 0);

    const totalAssetProfitShare =
      Math.round(assetProfitRows.reduce((s, r) => s + r.profit, 0) * 100) / 100;

    const incomeGroups = Array.from(incomeByCat.values()).sort((a, b) => b.amount - a.amount);
    const totalDirectIncome =
      Math.round(incomeGroups.reduce((s, g) => s + g.amount, 0) * 100) / 100;
    const totalIncome =
      Math.round((totalDirectIncome + Math.max(0, totalAssetProfitShare)) * 100) / 100;

    const expenseByCat = new Map<string, { category: string; amount: number; count: number }>();
    for (const tx of curTx) {
      const entry = expenseByCat.get(tx.category) || {
        category: tx.category,
        amount: 0,
        count: 0,
      };
      entry.amount = Math.round((entry.amount + Number(tx.amount || 0)) * 100) / 100;
      entry.count += 1;
      expenseByCat.set(tx.category, entry);
    }
    const expenseGroups = Array.from(expenseByCat.values()).sort((a, b) => b.amount - a.amount);
    const totalExpenses =
      Math.round(
        (expenseGroups.reduce((s, g) => s + g.amount, 0) +
          (totalAssetProfitShare < 0 ? Math.abs(totalAssetProfitShare) : 0)) *
          100
      ) / 100;

    const netProfitLoss = Math.round((totalIncome - totalExpenses) * 100) / 100;
    const savingsRatePct =
      totalIncome > 0 ? Math.round((netProfitLoss / totalIncome) * 100) : 0;

    // Trial Balance rows (Debit vs Credit — guaranteed balanced via Opening Capital / Retained Equity)
    type TbRow = {
      account: string;
      group: 'Asset' | 'Liability' | 'Income' | 'Expense' | 'Equity';
      debit: number;
      credit: number;
    };
    const tbRows: TbRow[] = [];

    for (const b of positiveBanks) {
      if (b.currentBalance > 0) {
        tbRows.push({
          account: `${b.bank.bankName} (${b.bank.accountType})`,
          group: 'Asset',
          debit: b.currentBalance,
          credit: 0,
        });
      }
    }
    for (const b of overdraftBanks) {
      tbRows.push({
        account: `${b.bank.bankName} (Overdraft)`,
        group: 'Liability',
        debit: 0,
        credit: Math.abs(b.currentBalance),
      });
    }
    for (const a of curAssets) {
      if (a.value > 0) {
        tbRows.push({
          account: `${a.name} (${a.subCategory || a.assetType})`,
          group: 'Asset',
          debit: a.value,
          credit: 0,
        });
      }
    }
    if (totalReceivables > 0) {
      tbRows.push({
        account: `Accounts Receivable (${receivables.length} open)`,
        group: 'Asset',
        debit: totalReceivables,
        credit: 0,
      });
    }
    for (const c of cards) {
      if (c.totalUsed > 0) {
        tbRows.push({
          account: `Credit Card — ${c.card.name}`,
          group: 'Liability',
          debit: 0,
          credit: c.totalUsed,
        });
      }
    }
    if (totalPayables > 0) {
      tbRows.push({
        account: `Accounts Payable (${payables.length} open)`,
        group: 'Liability',
        debit: 0,
        credit: totalPayables,
      });
    }
    for (const inc of incomeGroups) {
      if (inc.amount > 0) {
        tbRows.push({
          account: `Income — ${inc.category}`,
          group: 'Income',
          debit: 0,
          credit: inc.amount,
        });
      }
    }
    if (totalAssetProfitShare > 0) {
      tbRows.push({
        account: 'Investment / Property Profit Share Income',
        group: 'Income',
        debit: 0,
        credit: totalAssetProfitShare,
      });
    } else if (totalAssetProfitShare < 0) {
      tbRows.push({
        account: 'Investment / Property Operating Loss',
        group: 'Expense',
        debit: Math.abs(totalAssetProfitShare),
        credit: 0,
      });
    }
    for (const exp of expenseGroups) {
      if (exp.amount > 0) {
        tbRows.push({
          account: `Expense — ${exp.category}`,
          group: 'Expense',
          debit: exp.amount,
          credit: 0,
        });
      }
    }

    const rawDebits = Math.round(tbRows.reduce((s, r) => s + r.debit, 0) * 100) / 100;
    const rawCredits = Math.round(tbRows.reduce((s, r) => s + r.credit, 0) * 100) / 100;
    const openingCapitalDiff = Math.round((rawDebits - rawCredits) * 100) / 100;
    if (openingCapitalDiff > 0) {
      tbRows.push({
        account: "Owner's Opening Capital / Retained Equity",
        group: 'Equity',
        debit: 0,
        credit: openingCapitalDiff,
      });
    } else if (openingCapitalDiff < 0) {
      tbRows.push({
        account: "Owner's Drawings / Capital Deficit",
        group: 'Equity',
        debit: Math.abs(openingCapitalDiff),
        credit: 0,
      });
    }

    const totalDebits = Math.round(tbRows.reduce((s, r) => s + r.debit, 0) * 100) / 100;
    const totalCredits = Math.round(tbRows.reduce((s, r) => s + r.credit, 0) * 100) / 100;

    return {
      positiveBanks,
      overdraftBanks,
      cards,
      curAssets,
      receivables,
      payables,
      totalBanksAsset,
      totalInvestmentsAsset,
      totalReceivables,
      totalAssets,
      totalCardLiabilities,
      totalOverdrafts,
      totalPayables,
      totalLiabilities,
      netWorthEquity,
      incomeGroups,
      assetProfitRows,
      totalAssetProfitShare,
      totalIncome,
      expenseGroups,
      totalExpenses,
      netProfitLoss,
      savingsRatePct,
      tbRows,
      totalDebits,
      totalCredits,
    };
  }, [allBankSummaries, allCardSummaries, assets, debts, incomes, transactions, cur]);

  return (
    <div className="space-y-5">
      {/* Header & Statement Switcher */}
      <section className="cp-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-950">
                Personal Financial Statements ({cur})
              </h2>
              <p className="text-xs text-slate-500">
                Live Balance Sheet, Double-Entry Trial Balance &amp; Profit &amp; Loss as of {getTodayIso()}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Currency Pills */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
              {enabledCurrencies.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setSelectedCur(code)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    cur === code
                      ? 'bg-white text-slate-950 shadow-2xs ring-1 ring-slate-200'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / PDF
            </button>
          </div>
        </div>

        {/* 3 Statement Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3.5">
          {[
            { id: 'balance_sheet' as StatementTab, label: 'Balance Sheet', icon: Scale },
            { id: 'trial_balance' as StatementTab, label: 'Trial Balance', icon: FileSpreadsheet },
            { id: 'profit_loss' as StatementTab, label: 'Profit & Loss (P&L)', icon: TrendingUp },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* ==================== 1. PERSONAL BALANCE SHEET ==================== */}
      {tab === 'balance_sheet' && (
        <section className="space-y-4">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="cp-surface rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                Total Assets
              </p>
              <p className="font-display tabular-nums mt-1 text-xl font-extrabold text-slate-950">
                {fmt(statementData.totalAssets)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Banks + Investments + Receivables
              </p>
            </div>
            <div className="cp-surface rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-rose-700">
                Total Liabilities
              </p>
              <p className="font-display tabular-nums mt-1 text-xl font-extrabold text-rose-700">
                {fmt(statementData.totalLiabilities)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Credit Cards + Overdrafts + Payables
              </p>
            </div>
            <div className="cp-surface rounded-2xl border-indigo-200 bg-indigo-50/40 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-700">
                Personal Net Worth (Equity)
              </p>
              <p className="font-display tabular-nums mt-1 text-xl font-extrabold text-indigo-950">
                {fmt(statementData.netWorthEquity)}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />
                Assets = Liabilities + Equity
              </p>
            </div>
          </div>

          {/* Two-Column T-Account Balance Sheet */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* LEFT: ASSETS */}
            <div className="cp-surface rounded-2xl p-5">
              <h3 className="font-display border-b border-slate-200 pb-2 text-sm font-bold text-emerald-900">
                ASSETS (What You Own)
              </h3>

              <div className="mt-3 space-y-4 text-xs">
                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    Current Assets — Cash &amp; Banks
                  </p>
                  {statementData.positiveBanks.length === 0 ? (
                    <p className="text-slate-400">No positive bank balances in {cur}</p>
                  ) : (
                    <div className="space-y-1.5">
                      {statementData.positiveBanks.map((b) => (
                        <div key={b.bank.id} className="flex justify-between gap-2">
                          <span className="text-slate-700">
                            {b.bank.bankName}{' '}
                            <span className="text-[10px] text-slate-400">({b.bank.accountType})</span>
                          </span>
                          <span className="tabular-nums font-semibold text-slate-900">
                            {fmt(b.currentBalance)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    Investments &amp; Fixed Assets
                  </p>
                  {statementData.curAssets.length === 0 ? (
                    <p className="text-slate-400">No investments recorded in {cur}</p>
                  ) : (
                    <div className="space-y-1.5">
                      {statementData.curAssets.map((a) => (
                        <div key={a.id} className="flex justify-between gap-2">
                          <span className="text-slate-700">
                            {a.name}{' '}
                            <span className="text-[10px] text-slate-400">
                              ({a.subCategory || a.assetType})
                            </span>
                          </span>
                          <span className="tabular-nums font-semibold text-slate-900">
                            {fmt(a.value)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    Accounts Receivable (Owed to You)
                  </p>
                  {statementData.receivables.length === 0 ? (
                    <p className="text-slate-400">No open receivables in {cur}</p>
                  ) : (
                    <div className="space-y-1.5">
                      {statementData.receivables.map((r) => (
                        <div key={r.id} className="flex justify-between gap-2">
                          <span className="text-slate-700">{r.personName}</span>
                          <span className="tabular-nums font-semibold text-emerald-700">
                            {fmt(r.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between border-t-2 border-slate-900 pt-2.5 text-sm font-extrabold text-slate-950">
                  <span>TOTAL ASSETS</span>
                  <span className="tabular-nums">{fmt(statementData.totalAssets)}</span>
                </div>
              </div>
            </div>

            {/* RIGHT: LIABILITIES + EQUITY */}
            <div className="cp-surface rounded-2xl p-5">
              <h3 className="font-display border-b border-slate-200 pb-2 text-sm font-bold text-rose-900">
                LIABILITIES &amp; OWNER&apos;S EQUITY
              </h3>

              <div className="mt-3 space-y-4 text-xs">
                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    Credit Card Balances &amp; Overdrafts
                  </p>
                  {statementData.cards.length === 0 && statementData.overdraftBanks.length === 0 ? (
                    <p className="text-slate-400">No credit card liabilities in {cur}</p>
                  ) : (
                    <div className="space-y-1.5">
                      {statementData.cards.map((c) => (
                        <div key={c.card.id} className="flex justify-between gap-2">
                          <span className="text-slate-700">
                            {c.card.name}{' '}
                            <span className="text-[10px] text-slate-400">(Due day {c.card.dueDay})</span>
                          </span>
                          <span className="tabular-nums font-semibold text-rose-700">
                            {fmt(c.totalUsed)}
                          </span>
                        </div>
                      ))}
                      {statementData.overdraftBanks.map((b) => (
                        <div key={b.bank.id} className="flex justify-between gap-2">
                          <span className="text-slate-700">{b.bank.bankName} (Overdraft)</span>
                          <span className="tabular-nums font-semibold text-rose-700">
                            {fmt(Math.abs(b.currentBalance))}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    Accounts Payable (You Owe)
                  </p>
                  {statementData.payables.length === 0 ? (
                    <p className="text-slate-400">No open payables in {cur}</p>
                  ) : (
                    <div className="space-y-1.5">
                      {statementData.payables.map((p) => (
                        <div key={p.id} className="flex justify-between gap-2">
                          <span className="text-slate-700">{p.personName}</span>
                          <span className="tabular-nums font-semibold text-rose-700">
                            {fmt(p.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-rose-800">
                  <span>Total Liabilities</span>
                  <span className="tabular-nums">{fmt(statementData.totalLiabilities)}</span>
                </div>

                <div className="rounded-xl bg-indigo-50/60 p-3">
                  <div className="flex justify-between font-bold text-indigo-950">
                    <span>Owner&apos;s Equity / Personal Net Worth</span>
                    <span className="tabular-nums">{fmt(statementData.netWorthEquity)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t-2 border-slate-900 pt-2.5 text-sm font-extrabold text-slate-950">
                  <span>TOTAL LIABILITIES &amp; EQUITY</span>
                  <span className="tabular-nums">
                    {fmt(statementData.totalLiabilities + statementData.netWorthEquity)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== 2. TRIAL BALANCE ==================== */}
      {tab === 'trial_balance' && (
        <section className="cp-surface rounded-2xl p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Trial Balance ({cur}) — As of {getTodayIso()}
              </h3>
              <p className="text-xs text-slate-500">
                Complete double-entry ledger listing all Asset, Liability, Equity, Income &amp; Expense heads.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Balanced ({fmt(statementData.totalDebits)})
            </span>
          </div>

          {statementData.tbRows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
              No {cur} ledger entries recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    <th className="pb-2.5 pr-3">Ledger Account</th>
                    <th className="pb-2.5 pr-3">Classification</th>
                    <th className="pb-2.5 pr-3 text-right">Debit ({cur})</th>
                    <th className="pb-2.5 text-right">Credit ({cur})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {statementData.tbRows.map((row, idx) => (
                    <tr key={`${row.account}-${idx}`} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">{row.account}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            row.group === 'Asset'
                              ? 'bg-emerald-50 text-emerald-700'
                              : row.group === 'Liability'
                              ? 'bg-rose-50 text-rose-700'
                              : row.group === 'Income'
                              ? 'bg-indigo-50 text-indigo-700'
                              : row.group === 'Expense'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {row.group}
                        </span>
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 text-right font-semibold text-slate-900">
                        {row.debit > 0 ? fmt(row.debit) : '—'}
                      </td>
                      <td className="tabular-nums py-2.5 text-right font-semibold text-slate-900">
                        {row.credit > 0 ? fmt(row.credit) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-900 text-sm font-extrabold text-slate-950">
                    <td colSpan={2} className="pt-3 pr-3">
                      TOTAL TRIAL BALANCE
                    </td>
                    <td className="tabular-nums pt-3 pr-3 text-right">
                      {fmt(statementData.totalDebits)}
                    </td>
                    <td className="tabular-nums pt-3 text-right">
                      {fmt(statementData.totalCredits)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      )}

      {/* ==================== 3. PROFIT & LOSS (INCOME STATEMENT) ==================== */}
      {tab === 'profit_loss' && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="cp-surface rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                Total Income / Revenue
              </p>
              <p className="font-display tabular-nums mt-1 text-xl font-extrabold text-emerald-700">
                +{fmt(statementData.totalIncome)}
              </p>
            </div>
            <div className="cp-surface rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-rose-700">
                Total Expenses
              </p>
              <p className="font-display tabular-nums mt-1 text-xl font-extrabold text-rose-700">
                −{fmt(statementData.totalExpenses)}
              </p>
            </div>
            <div
              className={`cp-surface rounded-2xl p-4 ${
                statementData.netProfitLoss >= 0
                  ? 'border-emerald-200 bg-emerald-50/40'
                  : 'border-rose-200 bg-rose-50/40'
              }`}
            >
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
                {statementData.netProfitLoss >= 0 ? 'Net Profit / Surplus' : 'Net Deficit / Loss'}
              </p>
              <p
                className={`font-display tabular-nums mt-1 flex items-center gap-1.5 text-xl font-extrabold ${
                  statementData.netProfitLoss >= 0 ? 'text-emerald-800' : 'text-rose-800'
                }`}
              >
                {statementData.netProfitLoss >= 0 ? (
                  <TrendingUp className="h-5 w-5" />
                ) : (
                  <TrendingDown className="h-5 w-5" />
                )}
                {statementData.netProfitLoss >= 0 ? '+' : ''}
                {fmt(statementData.netProfitLoss)}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-slate-600">
                Savings Rate: {statementData.savingsRatePct}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* INCOME SECTION */}
            <div className="cp-surface rounded-2xl p-5">
              <h3 className="font-display border-b border-slate-200 pb-2 text-sm font-bold text-emerald-900">
                INCOME &amp; PROFIT STREAMS ({cur})
              </h3>
              <div className="mt-3 space-y-2.5 text-xs">
                {statementData.incomeGroups.length === 0 &&
                statementData.assetProfitRows.length === 0 ? (
                  <p className="text-slate-400">No income recorded in {cur} yet.</p>
                ) : (
                  <>
                    {statementData.incomeGroups.map((g) => (
                      <div key={g.category} className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900">{g.category}</p>
                          <p className="truncate text-[10px] text-slate-400">
                            {g.items.join(', ')}
                          </p>
                        </div>
                        <span className="tabular-nums shrink-0 font-bold text-emerald-700">
                          +{fmt(g.amount)}
                        </span>
                      </div>
                    ))}
                    {statementData.assetProfitRows.map((a) => (
                      <div key={a.name} className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900">{a.name}</p>
                          <p className="text-[10px] text-slate-400">
                            Investment Profit Share ({a.share}%)
                          </p>
                        </div>
                        <span
                          className={`tabular-nums shrink-0 font-bold ${
                            a.profit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {a.profit >= 0 ? '+' : ''}
                          {fmt(a.profit)}
                        </span>
                      </div>
                    ))}
                  </>
                )}

                <div className="flex justify-between border-t-2 border-slate-900 pt-2.5 text-sm font-extrabold text-slate-950">
                  <span>TOTAL INCOME</span>
                  <span className="tabular-nums text-emerald-700">
                    +{fmt(statementData.totalIncome)}
                  </span>
                </div>
              </div>
            </div>

            {/* EXPENSES SECTION */}
            <div className="cp-surface rounded-2xl p-5">
              <h3 className="font-display border-b border-slate-200 pb-2 text-sm font-bold text-rose-900">
                EXPENSES BY CATEGORY ({cur})
              </h3>
              <div className="mt-3 space-y-2.5 text-xs">
                {statementData.expenseGroups.length === 0 ? (
                  <p className="text-slate-400">No expenses recorded in {cur} yet.</p>
                ) : (
                  statementData.expenseGroups.map((g) => (
                    <div key={g.category} className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800">
                        {g.category}{' '}
                        <span className="text-[10px] font-normal text-slate-400">
                          ({g.count} {g.count === 1 ? 'tx' : 'txs'})
                        </span>
                      </span>
                      <span className="tabular-nums font-bold text-rose-700">
                        −{fmt(g.amount)}
                      </span>
                    </div>
                  ))
                )}

                <div className="flex justify-between border-t-2 border-slate-900 pt-2.5 text-sm font-extrabold text-slate-950">
                  <span>TOTAL EXPENSES</span>
                  <span className="tabular-nums text-rose-700">
                    −{fmt(statementData.totalExpenses)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
