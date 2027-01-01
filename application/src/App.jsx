import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard, ChartNoAxesCombined, ArrowLeftRight, Wallet, Users,
  Settings, ArrowUpRight, ArrowDownRight, IndianRupee, Menu, LogOut, RefreshCw
} from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, PieChart, Pie, Cell
} from 'recharts';

import AuthGate from './AuthGate';
import Analytics from './Analytics';
import Transactions from './Transactions';
import WalletPage from './Wallet';
import Customers from './Customers';
import SettingsPage from './Settings';
import { loadData, seedDemoData } from './lib/data';
import {
  analyzeLedger, changeBasisPoints, dateInTimezone, formatChartAxis,
  formatDate, formatMinor, formatScaled, marginBasisPoints, minor, recentTransactions
} from './lib/finance';
import './App.css';

const navigation = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Analytics', icon: ChartNoAxesCombined },
  { name: 'Transactions', icon: ArrowLeftRight },
  { name: 'Wallet', icon: Wallet },
  { name: 'Customers', icon: Users },
  { name: 'Settings', icon: Settings }
];
const colors = ['#635bdb', '#f4a261', '#35b99a', '#65a5e8', '#9b74d5', '#e4869c', '#367e91', '#8f9b53'];
const chartTicks = { fill: '#8992a5', fontSize: 11 };

function Trend({ value, inverse = false, suffix = '%', baselineText = 'No previous positive baseline' }) {
  if (value === null) return <p className="trend-neutral">{baselineText}</p>;
  const positive = inverse ? value <= 0n : value >= 0n;
  const Icon = value < 0n ? ArrowDownRight : ArrowUpRight;
  return (
    <p className={positive ? 'positive' : 'negative'}>
      {value !== 0n && <Icon aria-hidden size={16} />}
      {formatScaled(value, 2, true)}{suffix}
      <span>vs prior period</span>
    </p>
  );
}

function Overview({ data, refresh, navigate, session }) {
  const [monthCount, setMonthCount] = useState(12);
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState('');
  const seedLock = useRef(false);
  const today = dateInTimezone(data.preferences?.timezone ?? 'Asia/Kolkata');
  const { bounds, current, previous, series, expenses } = analyzeLedger(
    data.transactions, data.categories, monthCount, today
  );
  const margin = marginBasisPoints(current);
  const previousMargin = marginBasisPoints(previous);
  const recent = recentTransactions(data.transactions);
  const categoryNames = new Map(data.categories.map((category) => [category.id, category.name]));
  const emptyWorkspace = [data.accounts, data.categories, data.customers, data.transactions].every((rows) => rows.length === 0);

  async function seedExample() {
    if (seedLock.current || !window.confirm('Load fictional sample accounts, customers and transactions? They will be stored in your workspace as illustrative records, not real financial data.')) return;
    seedLock.current = true;
    setSeeding(true);
    setSeedError('');
    try {
      await seedDemoData(session.user.id);
      await refresh();
    } catch (error) {
      setSeedError(error?.message || 'Sample data could not be loaded.');
    } finally {
      seedLock.current = false;
      setSeeding(false);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">FINANCIAL OVERVIEW</p>
          <h1>Overview</h1>
          <p className="subtitle">Welcome back! Here's your financial summary.</p>
        </div>
        <select aria-label="Overview period" className="date-button" value={monthCount}
          onChange={(event) => setMonthCount(Number(event.target.value))}>
          <option value={12}>Last 12 months</option>
          <option value={6}>Last 6 months</option>
        </select>
      </div>

      <div className="demo-notice">
        Completed transactions · {formatDate(bounds.start)} to {formatDate(bounds.end)}.
        {' '}Comparison: {formatDate(bounds.priorStart)} to {formatDate(bounds.priorEnd)}.
      </div>
      {emptyWorkspace && (
        <div className="panel workspace-empty">
          <div>
            <h3>Start your financial workspace</h3>
            <p>Create an account to begin tracking your own records, or optionally load fictional sample data.</p>
            {seedError && <p role="alert" className="workspace-error-text">{seedError}</p>}
          </div>
          <div className="workspace-actions">
            <button className="date-button" onClick={() => navigate('Wallet')}>Create an account</button>
            <button className="primary-action" disabled={seeding} onClick={seedExample}>
              {seeding ? 'Loading sample data…' : 'Load sample data'}
            </button>
          </div>
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-top"><span>Total Revenue</span>
            <div className="stat-icon purple"><IndianRupee size={19} /></div>
          </div>
          <h2>{formatMinor(current.totalIncome)}</h2>
          <Trend value={changeBasisPoints(current.totalIncome, previous.totalIncome)} />
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Total Expenses</span>
            <div className="stat-icon orange"><ArrowDownRight size={19} /></div>
          </div>
          <h2>{formatMinor(current.totalExpenses)}</h2>
          <Trend value={changeBasisPoints(current.totalExpenses, previous.totalExpenses)} inverse />
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Net Profit</span>
            <div className="stat-icon green"><ChartNoAxesCombined size={19} /></div>
          </div>
          <h2>{formatMinor(current.netProfit)}</h2>
          <Trend value={changeBasisPoints(current.netProfit, previous.netProfit)} />
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Profit Margin</span>
            <div className="stat-icon blue"><Wallet size={19} /></div>
          </div>
          <h2>{margin === null ? '—' : formatScaled(margin) + '%'}</h2>
          <Trend value={margin === null || previousMargin === null ? null : margin - previousMargin}
            suffix=" pp" baselineText="Income needed to compare margins" />
        </div>
      </div>

      <div className="charts-grid">
        <div className="panel revenue-panel">
          <div className="panel-heading">
            <div><h3>Revenue Overview</h3><p>Monthly revenue performance</p></div>
            <span className="chart-legend"><i /> Revenue</span>
          </div>
          {current.count === 0 ? <div className="chart-area chart-empty">No completed transactions in this period.</div> :
            <div className="chart-area">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf0f5" />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={chartTicks} />
                  <YAxis axisLine={false} tickLine={false} tick={chartTicks} tickFormatter={formatChartAxis} />
                  <Tooltip formatter={(_value, _name, item) => formatMinor(item.payload.incomeMinor)} />
                  <Line name="Revenue" type="monotone" dataKey="income" stroke="#635bdb" strokeWidth={3}
                    dot={false} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>}
        </div>

        <div className="panel expense-panel">
          <div className="panel-heading">
            <div><h3>Expense Breakdown</h3><p>Completed spending by category</p></div>
          </div>
          {expenses.length === 0 ? <div className="donut-area chart-empty">No completed expenses in this period.</div> :
            <>
              <div className="donut-area">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={expenses} dataKey="value" nameKey="name" innerRadius={65} outerRadius={90} paddingAngle={4}>
                      {expenses.map((entry, index) => <Cell key={entry.id} fill={colors[index % colors.length]} />)}
                    </Pie>
                    <Tooltip formatter={(_value, _name, item) => formatMinor(item.payload.amountMinor)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="expense-legend">
                {expenses.map((item, index) => (
                  <div key={item.id}>
                    <span><i style={{ background: colors[index % colors.length] }} />{item.name}</span>
                    <strong>{item.percentage}%</strong>
                  </div>
                ))}
              </div>
            </>}
        </div>
      </div>

      <div className="panel transactions-panel">
        <div className="panel-heading">
          <div><h3>Recent Transactions</h3><p>Your latest recorded financial activity</p></div>
          <button className="view-all" onClick={() => navigate('Transactions')}>View all →</button>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>TRANSACTION</th><th>CATEGORY</th><th>DATE</th><th>AMOUNT</th><th>STATUS</th></tr></thead>
            <tbody>
              {recent.length === 0 && <tr><td colSpan={5}>No transactions recorded yet.</td></tr>}
              {recent.map((transaction) => (
                <tr key={transaction.id}>
                  <td><strong>{transaction.name}</strong></td>
                  <td>{categoryNames.get(transaction.category_id) ?? 'Uncategorised'}</td>
                  <td>{formatDate(transaction.occurred_on)}</td>
                  <td className={transaction.kind === 'income' ? 'amount-positive' : 'amount-negative'}>
                    {transaction.kind === 'income' ? '+' + formatMinor(transaction.amount_minor) : formatMinor(-minor(transaction.amount_minor))}
                  </td>
                  <td><span className={`status ${transaction.status.toLowerCase()}`}>{transaction.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="page-footer">FinSight Financial Dashboard · INR · Not connected to a bank</p>
    </>
  );
}

function Workspace({ session, signOut }) {
  const [activePage, setActivePage] = useState('Overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const [logoutError, setLogoutError] = useState('');
  const lifecycleRef = useRef({ mounted: false, requestId: 0 });
  const userId = session.user.id;
  const refresh = useCallback(async () => {
    const lifecycle = lifecycleRef.current;
    const id = ++lifecycle.requestId;
    try {
      const data = await loadData(userId);
      if (lifecycle.mounted && id === lifecycle.requestId) setState({ data, error: '', loading: false });
      return data;
    } catch (error) {
      if (lifecycle.mounted && id === lifecycle.requestId) setState({ data: null, error: error?.message || 'Could not load your workspace.', loading: false });
      throw error;
    }
  }, [userId]);

  useEffect(() => {
    const lifecycle = lifecycleRef.current;
    lifecycle.mounted = true;
    const id = ++lifecycle.requestId;
    // Start initial data fetch; only the active request can publish results.
    loadData(userId).then(
      (data) => {
        if (lifecycle.mounted && id === lifecycle.requestId) setState({ data, error: '', loading: false });
      },
      (error) => {
        if (lifecycle.mounted && id === lifecycle.requestId) setState({ data: null, error: error?.message || 'Could not load your workspace.', loading: false });
      }
    );
    return () => { lifecycle.mounted = false; lifecycle.requestId++; };
  }, [userId]);

  function navigate(page) {
    setActivePage(page);
    setMenuOpen(false);
  }
  async function retry() {
    setState({ data: null, error: '', loading: true });
    try { await refresh(); } catch { /* Error rendered in workspace. */ }
  }
  async function logout() {
    setLogoutError('');
    try { await signOut(); } catch (error) { setLogoutError(error?.message || 'Sign out failed. Try again.'); }
  }

  const displayName = state.data?.profile?.full_name?.trim() || session.user.email || 'My account';
  const initials = displayName.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('') || 'F';
  const props = { data: state.data, refresh, session };

  return (
    <div className="app-container">
      {menuOpen && <button aria-label="Close navigation" className="nav-backdrop" onClick={() => setMenuOpen(false)} />}
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand"><div className="brand-icon">F</div><span>FinSight</span></div>
        <p className="nav-label">MAIN MENU</p>
        <nav aria-label="Main navigation">
          {navigation.map(({ name, icon: Icon }) => (
            <button key={name} className={`nav-item ${activePage === name ? 'active' : ''}`}
              aria-current={activePage === name ? 'page' : undefined} onClick={() => navigate(name)}>
              <Icon size={19} /><span>{name}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <p className="sidebar-footer">FinSight © {new Date().getFullYear()}</p>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button className="mobile-menu" aria-label="Open navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Menu size={22} /></button>
          <div className="breadcrumb"><span>Pages</span><span>/</span><strong>{activePage}</strong></div>
          <div className="topbar-actions">
            <button className="icon-button" aria-label="Refresh workspace" title="Refresh workspace" onClick={retry}><RefreshCw size={19} /></button>
            <div className="profile"><div className="avatar">{initials}</div><div><strong>{displayName}</strong><span>My workspace</span></div></div>
            <button className="icon-button logout-button" aria-label="Sign out" title="Sign out" onClick={logout}><LogOut size={19} /></button>
          </div>
        </header>
        {logoutError && <div className="workspace-banner" role="alert">{logoutError}</div>}
        <section className="dashboard">
          {state.loading ? <div className="panel workspace-state" role="status">Loading your workspace…</div> :
            state.error ? <div className="panel workspace-state" role="alert"><h2>Unable to load your workspace</h2><p>{state.error}</p><button className="primary-action" onClick={retry}>Try again</button></div> :
              activePage === 'Analytics' ? <Analytics {...props} /> :
              activePage === 'Transactions' ? <Transactions {...props} /> :
              activePage === 'Wallet' ? <WalletPage {...props} /> :
              activePage === 'Customers' ? <Customers {...props} /> :
              activePage === 'Settings' ? <SettingsPage {...props} /> :
              <Overview {...props} navigate={navigate} />}
        </section>
      </main>
    </div>
  );
}

export default function App() {
  return <AuthGate>{({ session, signOut }) => <Workspace key={session.user.id} session={session} signOut={signOut} />}</AuthGate>;
}
