import { useMemo, useState, type FC, type FormEvent } from 'react';
import { Edit3, Plus, Trash2, Wallet, X } from 'lucide-react';
import type { WalletState, WalletTransaction } from '../types';
import { computeWalletBalance } from '../utils/leveling';
import { formatDisplayDate, makeId, todayIso } from '../utils/storage';

interface WalletModuleProps {
  wallet: WalletState;
  onUpdateWallet: (wallet: WalletState) => void;
  onNotify: (text: string, type?: 'info' | 'success' | 'error') => void;
}

const EXPENSE_CATEGORIES = [
  'Food',
  'Transport',
  'Rent',
  'Shopping',
  'Education',
  'Entertainment',
  'Health',
  'Other',
];

const INCOME_CATEGORIES = ['Allowance', 'Salary', 'Freelance', 'Refund', 'Gift', 'Other'];

export const WalletModule: FC<WalletModuleProps> = ({ wallet, onUpdateWallet, onNotify }) => {
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(todayIso());
  const [editingId, setEditingId] = useState<string | null>(null);

  // Filters & budget
  const [filterMonth, setFilterMonth] = useState<string>(todayIso().slice(0, 7));
  const [filterCat, setFilterCat] = useState<string>('All');
  const [budgetDraft, setBudgetDraft] = useState<string>(String(wallet.monthlyBudget));

  const currentBalance = useMemo(() => computeWalletBalance(wallet), [wallet]);

  const filteredTx = useMemo(() => {
    return [...wallet.transactions]
      .filter((t) => (!filterMonth || t.date.startsWith(filterMonth)) && (filterCat === 'All' || t.category === filterCat))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [wallet.transactions, filterMonth, filterCat]);

  const monthSummary = useMemo(() => {
    const monthTxs = wallet.transactions.filter((t) => !filterMonth || t.date.startsWith(filterMonth));
    const income = monthTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = monthTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

    const byCat = new Map<string, number>();
    monthTxs
      .filter((t) => t.type === 'expense')
      .forEach((t) => byCat.set(t.category, (byCat.get(t.category) ?? 0) + t.amount));

    const categoryBreakdown = Array.from(byCat.entries())
      .map(([cat, total]) => ({ cat, total }))
      .sort((a, b) => b.total - a.total);

    return { income, expense, net: income - expense, categoryBreakdown };
  }, [wallet.transactions, filterMonth]);

  const budgetPct =
    wallet.monthlyBudget > 0
      ? Math.min(100, Math.round((monthSummary.expense / wallet.monthlyBudget) * 100))
      : 0;

  const switchType = (next: 'expense' | 'income') => {
    setType(next);
    setCategory(next === 'expense' ? 'Food' : 'Allowance');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const val = Number(amount);
    if (!Number.isFinite(val) || val <= 0) {
      onNotify('Enter a valid amount greater than 0.', 'error');
      return;
    }

    if (editingId) {
      const updated = wallet.transactions.map((t) =>
        t.id === editingId
          ? { ...t, type, amount: Math.round(val * 100) / 100, category, description: description.trim(), date }
          : t,
      );
      onUpdateWallet({ ...wallet, transactions: updated });
      setEditingId(null);
      onNotify('Transaction updated.', 'success');
    } else {
      const tx: WalletTransaction = {
        id: makeId('tx'),
        type,
        amount: Math.round(val * 100) / 100,
        category,
        description: description.trim(),
        date,
        createdAt: new Date().toISOString(),
      };
      onUpdateWallet({ ...wallet, transactions: [tx, ...wallet.transactions] });
      onNotify(`${type === 'expense' ? 'Expense' : 'Income'} recorded: ¥${tx.amount.toFixed(2)}`, 'success');
    }

    setAmount('');
    setDescription('');
    setDate(todayIso());
  };

  const startEdit = (tx: WalletTransaction) => {
    setEditingId(tx.id);
    setType(tx.type);
    setAmount(String(tx.amount));
    setCategory(tx.category);
    setDescription(tx.description);
    setDate(tx.date);
  };

  const deleteTx = (id: string) => {
    onUpdateWallet({ ...wallet, transactions: wallet.transactions.filter((t) => t.id !== id) });
    if (editingId === id) setEditingId(null);
    onNotify('Transaction deleted.', 'info');
  };

  const saveBudget = () => {
    const num = Number(budgetDraft);
    if (!Number.isFinite(num) || num < 0) return;
    onUpdateWallet({ ...wallet, monthlyBudget: num });
    onNotify(num === 0 ? 'Monthly budget cleared.' : `Monthly budget set to ¥${num.toFixed(0)}`, 'success');
  };

  const categoriesForForm = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-mono-code uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
          Personal Finance · Combined CNY Balance
        </p>
        <h2 className="font-display text-3xl font-semibold mt-1">Wallet</h2>
      </div>

      {/* Balance & Monthly Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="system-frame rounded-2xl p-4 sm:col-span-2">
          <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--accent)' }}>
            CURRENT COMBINED BALANCE (CNY)
          </p>
          <p className="font-display text-3xl sm:text-4xl font-bold mt-1">
            ¥{currentBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] font-mono-code mt-1" style={{ color: 'var(--text-muted)' }}>
            Opening Balance: ¥{wallet.openingBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })} (not counted as income)
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>
            Spent ({filterMonth || 'All'})
          </p>
          <p className="font-display text-2xl font-bold mt-1" style={{ color: 'var(--danger)' }}>
            −¥{monthSummary.expense.toFixed(2)}
          </p>
          <p className="text-[10px] font-mono-code mt-1" style={{ color: 'var(--text-muted)' }}>
            {wallet.monthlyBudget > 0 ? `Budget: ¥${wallet.monthlyBudget} (${budgetPct}%)` : 'No monthly budget set'}
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>
            Income ({filterMonth || 'All'})
          </p>
          <p className="font-display text-2xl font-bold mt-1" style={{ color: 'var(--success)' }}>
            +¥{monthSummary.income.toFixed(2)}
          </p>
          <p className="text-[10px] font-mono-code mt-1" style={{ color: 'var(--text-muted)' }}>
            Net: {monthSummary.net >= 0 ? '+' : ''}¥{monthSummary.net.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Add / Edit Transaction */}
        <form onSubmit={handleSubmit} className="surface-card rounded-2xl p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold flex items-center gap-2">
              <Wallet className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              {editingId ? 'Edit Transaction' : 'Quick Transaction'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setAmount('');
                  setDescription('');
                }}
                className="p-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => switchType('expense')}
              className="py-2 rounded-xl text-xs font-mono-code border transition"
              style={{
                backgroundColor: type === 'expense' ? 'rgba(248,113,113,0.16)' : 'var(--bg-elevated)',
                borderColor: type === 'expense' ? 'var(--danger)' : 'var(--border-subtle)',
                color: type === 'expense' ? 'var(--danger)' : 'var(--text-secondary)',
              }}
            >
              Quick Expense
            </button>
            <button
              type="button"
              onClick={() => switchType('income')}
              className="py-2 rounded-xl text-xs font-mono-code border transition"
              style={{
                backgroundColor: type === 'income' ? 'rgba(52,211,153,0.16)' : 'var(--bg-elevated)',
                borderColor: type === 'income' ? 'var(--success)' : 'var(--border-subtle)',
                color: type === 'income' ? 'var(--success)' : 'var(--text-secondary)',
              }}
            >
              Quick Income
            </button>
          </div>

          <div className="space-y-2.5">
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount in ¥ (e.g. 24.50)"
              className="input-field font-mono-code"
            />
            <div className="grid grid-cols-2 gap-2">
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field text-xs">
                {categoriesForForm.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input-field font-mono-code text-xs" />
            </div>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Note (e.g. Lunch, e-bike charge, textbook)"
              className="input-field text-xs"
            />
          </div>

          <button type="submit" className="btn-primary w-full">
            <Plus className="w-4 h-4" />
            {editingId ? 'Save Changes' : `Add ${type === 'expense' ? 'Expense' : 'Income'}`}
          </button>

          {/* Monthly Budget Control */}
          <div className="pt-4 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <label className="text-[11px] font-mono-code uppercase block" style={{ color: 'var(--text-muted)' }}>
              Monthly Spending Budget (¥)
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
                className="input-field font-mono-code text-xs"
              />
              <button type="button" onClick={saveBudget} className="btn-ghost text-xs shrink-0">
                Set
              </button>
            </div>
            <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${budgetPct}%`,
                  backgroundColor: budgetPct > 90 ? 'var(--danger)' : 'var(--accent)',
                }}
              />
            </div>
          </div>
        </form>

        {/* Charts + Transaction History */}
        <div className="lg:col-span-2 space-y-5">
          {/* Real Category Breakdown Chart */}
          <section className="surface-card rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold">Spending by Category</h3>
              <div className="flex gap-2">
                <input
                  type="month"
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                  className="input-field w-auto font-mono-code text-xs py-1"
                />
                {filterMonth && (
                  <button type="button" onClick={() => setFilterMonth('')} className="btn-ghost text-xs py-1">
                    All Time
                  </button>
                )}
              </div>
            </div>

            {monthSummary.categoryBreakdown.length === 0 ? (
              <p className="text-xs py-4" style={{ color: 'var(--text-muted)' }}>
                No expenses recorded for this period yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {monthSummary.categoryBreakdown.map((item) => {
                  const pct =
                    monthSummary.expense > 0
                      ? Math.round((item.total / monthSummary.expense) * 100)
                      : 0;
                  return (
                    <div key={item.cat} className="space-y-1">
                      <div className="flex justify-between text-xs font-mono-code">
                        <span>{item.cat}</span>
                        <span>¥{item.total.toFixed(2)} ({pct}%)</span>
                      </div>
                      <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                        <div className="h-full rounded-full" style={{ width: `${Math.max(4, pct)}%`, backgroundColor: 'var(--accent)' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Transaction List */}
          <section className="surface-card rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold">
                Transaction History ({filteredTx.length})
              </h3>
              <select
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
                className="input-field w-auto text-xs py-1"
              >
                <option value="All">All Categories</option>
                {Array.from(new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {filteredTx.length === 0 ? (
              <p className="text-xs py-6 text-center" style={{ color: 'var(--text-muted)' }}>
                No transactions match this filter.
              </p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {filteredTx.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{tx.description || tx.category}</p>
                      <p className="text-[11px] font-mono-code" style={{ color: 'var(--text-muted)' }}>
                        {tx.category} · {formatDisplayDate(tx.date)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className="font-mono-code text-sm font-semibold"
                        style={{ color: tx.type === 'income' ? 'var(--success)' : 'var(--text-primary)' }}
                      >
                        {tx.type === 'income' ? '+' : '−'}¥{tx.amount.toFixed(2)}
                      </span>
                      <button type="button" onClick={() => startEdit(tx)} className="p-1.5 rounded-lg hover:bg-white/5" title="Edit">
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => deleteTx(tx.id)} className="p-1.5 rounded-lg hover:bg-white/5" title="Delete">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
