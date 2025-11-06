"use client";

import { useEffect, useMemo, useState } from "react";

type ExpenseCategory =
  | "Housing"
  | "Food"
  | "Transportation"
  | "Utilities"
  | "Health"
  | "Lifestyle"
  | "Debt"
  | "Other";

type Expense = {
  id: string;
  name: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // ISO string (YYYY-MM-DD)
  notes?: string;
  createdAt: string;
};

const STORAGE_KEY = "spending-compass.expenses";

const categories: { label: string; value: ExpenseCategory; description: string }[] = [
  { label: "Housing", value: "Housing", description: "Rent, mortgage, insurance" },
  { label: "Food", value: "Food", description: "Groceries, dining, coffee" },
  { label: "Transportation", value: "Transportation", description: "Fuel, rideshare, transit" },
  { label: "Utilities", value: "Utilities", description: "Electricity, water, internet" },
  { label: "Health", value: "Health", description: "Medical, pharmacy, wellness" },
  { label: "Lifestyle", value: "Lifestyle", description: "Entertainment, shopping, hobbies" },
  { label: "Debt", value: "Debt", description: "Loans, credit card payments" },
  { label: "Other", value: "Other", description: "One-off or uncategorized" },
];

const categoryBudgets: Record<ExpenseCategory, number> = {
  Housing: 1200,
  Food: 600,
  Transportation: 250,
  Utilities: 180,
  Health: 150,
  Lifestyle: 300,
  Debt: 400,
  Other: 150,
};

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  year: "numeric",
});

const monthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
});

const buildId = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const todayIso = () => new Date().toISOString().slice(0, 10);

const getMonthKey = (value: string) => value.slice(0, 7);

const readExpensesFromStorage = (): Expense[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Expense[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Expense =>
        Boolean(item && item.id && item.name && item.category && item.amount && item.date)
      )
      .map((item) => ({
        ...item,
        amount: Number(Number(item.amount).toFixed(2)),
      }))
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  } catch (error) {
    console.error("Failed to parse expenses from storage", error);
    return [];
  }
};

export default function Home() {
  const [expenses, setExpenses] = useState<Expense[]>(() => readExpensesFromStorage());
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getMonthKey(todayIso()));
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [form, setForm] = useState({
    name: "",
    amount: "",
    category: categories[0]?.value ?? "Other",
    date: todayIso(),
    notes: "",
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
  }, [expenses]);

  const filteredExpenses = useMemo(() => {
    return expenses
      .filter((expense) => getMonthKey(expense.date) === selectedMonth)
      .filter((expense) => {
        if (!searchTerm.trim()) return true;
        const haystack = `${expense.name} ${expense.category} ${expense.notes ?? ""}`.toLowerCase();
        return haystack.includes(searchTerm.trim().toLowerCase());
      })
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [expenses, selectedMonth, searchTerm]);

  const monthSummary = useMemo(() => {
    const totalsByCategory = new Map<ExpenseCategory, number>();
    let highestExpense: Expense | null = null;

    for (const expense of filteredExpenses) {
      totalsByCategory.set(
        expense.category,
        (totalsByCategory.get(expense.category) ?? 0) + expense.amount
      );
      if (!highestExpense || expense.amount > highestExpense.amount) {
        highestExpense = expense;
      }
    }

    const total = filteredExpenses.reduce((sum, expense) => sum + expense.amount, 0);
    const avgDaily = total / new Set(filteredExpenses.map((item) => item.date)).size || 0;
    const spentVsBudget = categories.map(({ value }) => {
      const spent = totalsByCategory.get(value) ?? 0;
      const budget = categoryBudgets[value];
      return {
        category: value,
        spent,
        budget,
        remaining: Math.max(budget - spent, 0),
        overBudget: spent > budget,
        coverage: budget === 0 ? 0 : Math.min((spent / budget) * 100, 200),
      };
    });

    return {
      total,
      avgDaily,
      highestExpense,
      totalsByCategory,
      spentVsBudget,
    };
  }, [filteredExpenses]);

  const previousMonths = useMemo(() => {
    const uniqueMonths = Array.from(new Set(expenses.map((expense) => getMonthKey(expense.date))));
    return uniqueMonths.sort((a, b) => (a > b ? -1 : 1));
  }, [expenses]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const amountValue = Number.parseFloat(form.amount);

    if (!form.name.trim()) {
      setError("Expense name is required.");
      return;
    }

    if (!Number.isFinite(amountValue) || amountValue <= 0) {
      setError("Enter a valid amount greater than 0.");
      return;
    }

    const nextExpense: Expense = {
      id: buildId(),
      name: form.name.trim(),
      category: form.category,
      amount: Number(amountValue.toFixed(2)),
      date: form.date,
      notes: form.notes.trim() ? form.notes.trim() : undefined,
      createdAt: new Date().toISOString(),
    };

    setExpenses((prev) => [nextExpense, ...prev]);
    if (getMonthKey(form.date) !== selectedMonth) {
      setSelectedMonth(getMonthKey(form.date));
    }

    setForm((current) => ({
      ...current,
      name: "",
      amount: "",
      notes: "",
    }));
  };

  const handleDelete = (id: string) => {
    setExpenses((prev) => prev.filter((expense) => expense.id !== id));
  };

  const handleDuplicate = (expense: Expense) => {
    const duplicated: Expense = {
      ...expense,
      id: buildId(),
      createdAt: new Date().toISOString(),
    };
    setExpenses((prev) => [duplicated, ...prev]);
  };

  const monthDate = new Date(`${selectedMonth}-01T00:00:00`);

  return (
    <div className="min-h-screen bg-zinc-100 px-5 pb-24 pt-8 text-zinc-900">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-10">
        <header className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-medium tracking-wide text-emerald-600">Spending Compass</p>
            <h1 className="text-3xl font-semibold md:text-4xl">Personal Expense Dashboard</h1>
            <p className="mt-1 text-sm text-zinc-600">
              Organize daily spending, watch category budgets, and surface trends without spreadsheets.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-sm font-medium text-zinc-600" htmlFor="month-filter">
              Viewing
            </label>
            <input
              id="month-filter"
              type="month"
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
              value={selectedMonth}
              max={getMonthKey(todayIso())}
              onChange={(event) => setSelectedMonth(event.target.value)}
            />
          </div>
        </header>

        <section className="grid gap-4 md:grid-cols-3">
          <SummaryTile label={monthFormatter.format(monthDate)} value={currency.format(monthSummary.total)} hint="Total spent this month" trend={monthSummary.total > 0 ? "+" : ""} />
          <SummaryTile
            label="Average per active day"
            value={currency.format(monthSummary.avgDaily || 0)}
            hint="Spend divided by days with activity"
          />
          <SummaryTile
            label="Largest expense"
            value={
              monthSummary.highestExpense
                ? `${currency.format(monthSummary.highestExpense.amount)} on ${monthSummary.highestExpense.name}`
                : "No expenses yet"
            }
            hint={monthSummary.highestExpense ? dateFormatter.format(new Date(monthSummary.highestExpense.date)) : ""}
          />
        </section>

        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
            <div className="border-b border-zinc-100 px-6 py-5">
              <h2 className="text-lg font-semibold">Add expense</h2>
              <p className="text-sm text-zinc-500">Quick capture for purchases, bills, and transfers.</p>
            </div>
            <form className="flex flex-col gap-4 px-6 py-6" onSubmit={handleSubmit}>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="flex flex-col text-sm font-medium text-zinc-700">
                  Name
                  <input
                    type="text"
                    required
                    autoComplete="off"
                    value={form.name}
                    onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                    className="mt-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                    placeholder="Groceries at Market"
                  />
                </label>
                <label className="flex flex-col text-sm font-medium text-zinc-700">
                  Amount
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.amount}
                    onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))}
                    className="mt-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                    placeholder="52.45"
                  />
                </label>
                <label className="flex flex-col text-sm font-medium text-zinc-700">
                  Category
                  <select
                    value={form.category}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, category: event.target.value as ExpenseCategory }))
                    }
                    className="mt-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                  >
                    {categories.map((category) => (
                      <option key={category.value} value={category.value}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col text-sm font-medium text-zinc-700">
                  Date
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))}
                    className="mt-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                    max={todayIso()}
                  />
                </label>
              </div>
              <label className="flex flex-col text-sm font-medium text-zinc-700">
                Notes <span className="font-normal text-zinc-400">Optional</span>
                <textarea
                  value={form.notes}
                  rows={3}
                  onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                  className="mt-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                  placeholder="Receipt details, people involved, or reminders"
                />
              </label>
              {error && <p className="text-sm text-rose-600">{error}</p>}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-zinc-500">
                  Stored locally on this device. Export support coming soon.
                </div>
                <button
                  type="submit"
                  className="rounded-full bg-emerald-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-200"
                >
                  Save expense
                </button>
              </div>
            </form>
          </div>

          <aside className="flex flex-col gap-4">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold">Category coverage</h2>
              <p className="mt-1 text-xs text-zinc-500">
                Compare this month&apos;s spend with your baseline budget.
              </p>
              <div className="mt-4 space-y-4">
                {monthSummary.spentVsBudget.map((entry) => {
                  const percent = Math.min(entry.coverage, 200);
                  const barColor = entry.overBudget ? "bg-rose-500" : "bg-emerald-500";
                  return (
                    <div key={entry.category}>
                      <div className="flex items-center justify-between text-sm font-medium text-zinc-700">
                        <span>{entry.category}</span>
                        <span>{currency.format(entry.spent)}</span>
                      </div>
                      <div className="mt-2 h-2 rounded-full bg-zinc-200">
                        <div
                          className={`${barColor} h-2 rounded-full transition-all`}
                          style={{ width: `${Math.min(percent, 100)}%` }}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-zinc-500">
                        <span>Budget {currency.format(entry.budget)}</span>
                        {entry.overBudget ? (
                          <span className="font-medium text-rose-500">Over by {currency.format(entry.spent - entry.budget)}</span>
                        ) : (
                          <span>{currency.format(entry.remaining)} left</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold">Quick insights</h2>
              <ul className="mt-3 space-y-3 text-sm text-zinc-600">
                <InsightItem
                  label="Active months tracked"
                  value={previousMonths.length}
                  emphasize
                />
                <InsightItem
                  label="Average monthly spend"
                  value={currency.format(
                    previousMonths.length
                      ? expenses.reduce((sum, expense) => sum + expense.amount, 0) / previousMonths.length
                      : 0
                  )}
                />
                <InsightItem
                  label="Last captured expense"
                  value={
                    expenses.length
                      ? `${currency.format(expenses[0].amount)} • ${expenses[0].name}`
                      : "No expenses yet"
                  }
                />
              </ul>
            </div>
          </aside>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-zinc-100 px-6 py-5 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-lg font-semibold">Expense history</h2>
              <p className="text-sm text-zinc-500">
                Sorted by most recent. Use search to find names, categories, or notes.
              </p>
            </div>
            <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              <input
                type="search"
                placeholder="Search..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                className="w-full rounded-full border border-zinc-300 bg-white px-4 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200 sm:w-64"
              />
              {previousMonths.length > 1 && (
                <select
                  value={selectedMonth}
                  onChange={(event) => setSelectedMonth(event.target.value)}
                  className="w-full rounded-full border border-zinc-300 bg-white px-4 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200 sm:w-auto"
                >
                  {previousMonths.map((month) => (
                    <option key={month} value={month}>
                      {monthFormatter.format(new Date(`${month}-01T00:00:00`))}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 text-sm">
              <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Category</th>
                  <th className="px-6 py-3 text-right">Amount</th>
                  <th className="px-6 py-3">Notes</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filteredExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-sm text-zinc-500">
                      {expenses.length
                        ? "No expenses match the current filters."
                        : "Start tracking by adding your first expense above."}
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((expense) => (
                    <tr key={expense.id} className="hover:bg-emerald-50/40">
                      <td className="px-6 py-4 text-xs font-medium text-zinc-500">
                        {dateFormatter.format(new Date(expense.date))}
                      </td>
                      <td className="px-6 py-4 font-medium text-zinc-800">
                        <div>{expense.name}</div>
                        <div className="text-xs text-zinc-400">
                          Added {dateFormatter.format(new Date(expense.createdAt))}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-zinc-600">{expense.category}</td>
                      <td className="px-6 py-4 text-right font-semibold text-zinc-900">
                        {currency.format(expense.amount)}
                      </td>
                      <td className="px-6 py-4 text-xs text-zinc-500">
                        {expense.notes ? (
                          <span className="inline-flex rounded-full bg-zinc-100 px-3 py-1 text-xs text-zinc-600">
                            {expense.notes}
                          </span>
                        ) : (
                          <span className="text-zinc-300">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right text-xs font-medium">
                        <button
                          onClick={() => handleDuplicate(expense)}
                          className="mr-2 rounded-full border border-zinc-200 px-3 py-1 text-zinc-600 transition hover:border-emerald-200 hover:text-emerald-600"
                        >
                          Duplicate
                        </button>
                        <button
                          onClick={() => handleDelete(expense.id)}
                          className="rounded-full border border-rose-200 px-3 py-1 text-rose-500 transition hover:bg-rose-50"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

function SummaryTile({
  label,
  value,
  hint,
  trend,
}: {
  label: string;
  value: string;
  hint?: string;
  trend?: string;
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">{label}</div>
      <div className="mt-2 text-xl font-semibold text-zinc-900">{value}</div>
      {trend && <div className="text-xs font-medium text-emerald-600">{trend}</div>}
      {hint && <p className="mt-2 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}

function InsightItem({
  label,
  value,
  emphasize,
}: {
  label: string;
  value: string | number;
  emphasize?: boolean;
}) {
  return (
    <li className="flex items-center justify-between">
      <span className="text-zinc-500">{label}</span>
      <span className={emphasize ? "font-semibold text-zinc-800" : "text-zinc-700"}>{value}</span>
    </li>
  );
}
