// Financial arithmetic uses integral INR paise; only chart coordinates are
// converted to floating point rupees. All totals and text remain exact.
export function minor(value) {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number' && Number.isSafeInteger(value)) return BigInt(value);
  if (typeof value === 'string' && /^-?\d+$/.test(value)) return BigInt(value);
  throw new TypeError('Invalid or unsafe monetary value');
}

export function formatMinor(value) {
  const amount = minor(value);
  const magnitude = amount < 0n ? -amount : amount;
  const rupees = (magnitude / 100n).toLocaleString('en-IN');
  const paise = magnitude % 100n;
  return (amount < 0n ? '−' : '') + '₹' + rupees + (paise ? '.' + paise.toString().padStart(2, '0') : '');
}

export function chartRupees(value) {
  // Chart geometry is presentational. Tooltips use the exact underlying paise.
  return Number(minor(value)) / 100;
}

const compactRupees = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });
export function formatChartAxis(value) {
  return '₹' + compactRupees.format(value);
}

export function dateInTimezone(timezone = 'Asia/Kolkata', now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);
  const part = (type) => parts.find((entry) => entry.type === type).value;
  return [part('year').padStart(4, '0'), part('month'), part('day')].join('-');
}

function shiftedMonth(iso, offset) {
  const [year, month] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1 + offset, 1));
  return dt.toISOString().slice(0, 7);
}

function monthLabel(month) {
  return new Intl.DateTimeFormat('en-IN', {
    month: 'short', year: '2-digit', timeZone: 'UTC'
  }).format(new Date(month + '-01T00:00:00Z'));
}

export function periodBounds(monthCount, today) {
  if (monthCount !== 6 && monthCount !== 12) throw new RangeError('Choose six or twelve months');
  const keys = Array.from({ length: monthCount }, (_, i) => shiftedMonth(today, i - monthCount + 1));
  return {
    keys,
    start: keys[0] + '-01',
    end: today,
    priorStart: shiftedMonth(today, 1 - 2 * monthCount) + '-01',
    priorEnd: new Date(Date.parse(keys[0] + '-01T00:00:00Z') - 86400000).toISOString().slice(0, 10)
  };
}

export function formatDate(iso) {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
  }).format(new Date(iso + 'T00:00:00Z'));
}

function roundedRatio(numerator, denominator, multiplier) {
  if (denominator <= 0n) return null;
  const magnitude = numerator < 0n ? -numerator : numerator;
  const rounded = (magnitude * multiplier * 2n + denominator) / (2n * denominator);
  return numerator < 0n ? -rounded : rounded;
}

export function formatScaled(value, digits = 2, signed = false) {
  if (value === null) return '—';
  const scale = 10n ** BigInt(digits);
  const magnitude = value < 0n ? -value : value;
  const whole = magnitude / scale;
  const fraction = (magnitude % scale).toString().padStart(digits, '0');
  return (value < 0n ? '−' : signed && value > 0n ? '+' : '') + whole.toString() + (digits ? '.' + fraction : '');
}
export function marginBasisPoints(summary) {
  return roundedRatio(summary.netProfit, summary.totalIncome, 10000n);
}
export function changeBasisPoints(current, previous) {
  return roundedRatio(current - previous, previous, 10000n);
}

function blankSummary() {
  return { totalIncome: 0n, totalExpenses: 0n, netProfit: 0n, count: 0 };
}
function add(summary, row, amount) {
  if (row.kind === 'income') {
    summary.totalIncome += amount;
    summary.netProfit += amount;
  } else if (row.kind === 'expense') {
    summary.totalExpenses += amount;
    summary.netProfit -= amount;
  } else {
    throw new TypeError('Unknown transaction kind');
  }
  summary.count++;
}

export function analyzeLedger(transactions, categories, monthCount, today) {
  const bounds = periodBounds(monthCount, today);
  const monthly = new Map(bounds.keys.map((key) => [key, blankSummary()]));
  const current = blankSummary();
  const previous = blankSummary();
  const expenseTotals = new Map();
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  for (const transaction of transactions) {
    if (transaction.status !== 'Completed') continue;
    const date = transaction.occurred_on;
    const isCurrent = date >= bounds.start && date <= bounds.end;
    const isPrevious = date >= bounds.priorStart && date <= bounds.priorEnd;
    if (!isCurrent && !isPrevious) continue;
    const amount = minor(transaction.amount_minor);
    if (amount <= 0n) throw new TypeError('Transaction amount must be positive');
    if (isPrevious) {
      add(previous, transaction, amount);
      continue;
    }
    add(current, transaction, amount);
    add(monthly.get(date.slice(0, 7)), transaction, amount);
    if (transaction.kind === 'expense') {
      // Map by id (names are display only; never object keys).
      const categoryId = transaction.category_id;
      expenseTotals.set(categoryId, (expenseTotals.get(categoryId) ?? 0n) + amount);
    }
  }

  const series = [...monthly].map(([key, totals]) => ({
    key,
    month: monthLabel(key),
    income: chartRupees(totals.totalIncome),
    expenses: chartRupees(totals.totalExpenses),
    profit: chartRupees(totals.netProfit),
    incomeMinor: totals.totalIncome.toString(),
    expensesMinor: totals.totalExpenses.toString(),
    profitMinor: totals.netProfit.toString(),
    count: totals.count
  }));

  const expenses = [...expenseTotals]
    .sort((a, b) => a[1] === b[1] ? String(a[0]).localeCompare(String(b[0])) : a[1] > b[1] ? -1 : 1)
    .map(([id, amount]) => ({
      id,
      name: categoryNames.get(id) ?? 'Uncategorised',
      value: chartRupees(amount),
      amountMinor: amount.toString(),
      percentage: formatScaled(roundedRatio(amount, current.totalExpenses, 1000n), 1)
    }));

  return { bounds, current, previous, series, expenses };
}

export function recentTransactions(transactions, limit = 4) {
  return [...transactions].sort((a, b) =>
    b.occurred_on.localeCompare(a.occurred_on) ||
    (b.created_at ?? '').localeCompare(a.created_at ?? '') ||
    String(a.id).localeCompare(String(b.id))
  ).slice(0, limit);
}
