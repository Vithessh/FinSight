
import Analytics from './Analytics';
import Transactions from './Transactions';
import WalletPage from './Wallet';
import Customers from './Customers';
import SettingsPage from './Settings';

import {
  financialData,
  financialSummary,
  profitMargin,
  transactions
} from './data/financialData';

import { useState } from 'react';

import {
  LayoutDashboard,
  ChartNoAxesCombined,
  ArrowLeftRight,
  Wallet,
  Users,
  Settings,
  Bell,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  IndianRupee,
  Menu
} from 'lucide-react';

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell
} from 'recharts';

import './App.css';

const expenseTotals = transactions.reduce((totals, transaction) => {
  if (transaction.amount < 0) {
    const category = transaction.category;

    totals[category] =
      (totals[category] || 0) + Math.abs(transaction.amount);
  }

  return totals;
}, {});

const totalRecordedExpenses = Object.values(expenseTotals).reduce(
  (total, amount) => total + amount,
  0
);

const expenseData = Object.entries(expenseTotals).map(([name, value]) => ({
  name,
  value,
  percentage: totalRecordedExpenses > 0
    ? Number(((value / totalRecordedExpenses) * 100).toFixed(1))
    : 0
}));
const navigation = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Analytics', icon: ChartNoAxesCombined },
  { name: 'Transactions', icon: ArrowLeftRight },
  { name: 'Wallet', icon: Wallet },
  { name: 'Customers', icon: Users },
  { name: 'Settings', icon: Settings }
];

function App() {
  const [activePage, setActivePage] = useState('Overview');
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="app-container">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-icon">F</div>
          <span>FinSight</span>
        </div>

        <p className="nav-label">MAIN MENU</p>

        <nav>
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                className={`nav-item ${activePage === item.name ? 'active' : ''}`}
                onClick={() => {
                  setActivePage(item.name);
                  setMenuOpen(false);
                }}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">?</div>
            <strong>Need help?</strong>
            <p>Contact our support team.</p>
            <button>Get Support</button>
          </div>

          <p className="sidebar-footer">FinSight © 2026</p>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button
            className="mobile-menu"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Menu size={22} />
          </button>

          <div className="breadcrumb">
            <span>Pages</span>
            <span>/</span>
            <strong>{activePage}</strong>
          </div>

          <div className="topbar-actions">
            <div className="search-box">
              <Search size={17} />
              <input placeholder="Search..." />
            </div>

            <button className="icon-button">
              <Bell size={19} />
            </button>

            <div className="profile">
              <div className="avatar">JD</div>
              <div>
                <strong>John Doe</strong>
                <span>Administrator</span>
              </div>
            </div>
          </div>
        </header>

        {activePage === 'Analytics' ? (
          <section className="dashboard">
            <Analytics />
          </section>
        ) : activePage === 'Transactions' ? (
          <section className="dashboard">
            <Transactions />
          </section>
        ) : activePage === 'Wallet' ? (
          <section className="dashboard">
            <WalletPage />
          </section>
        ) : activePage === 'Customers' ? (
          <section className="dashboard">
            <Customers />
          </section>
        ) : activePage === 'Settings' ? (
          <section className="dashboard">
            <SettingsPage />
          </section>
        ) : (
          <section className="dashboard">
            <div className="page-heading">
              <div>
                <p className="eyebrow">FINANCIAL OVERVIEW</p>
                <h1>{activePage}</h1>
                <p className="subtitle">
                  Welcome back! Here's your financial summary.
                </p>
              </div>

              <button className="date-button">
                Last 12 months⌄
              </button>
            </div>

            <div className="demo-notice">
              Demo dashboard · All financial figures are illustrative.
            </div>

            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-top">
                  <span>Total Revenue</span>
                  <div className="stat-icon purple">
                    <IndianRupee size={19} />
                  </div>
                </div>

                <h2>
                  ₹{financialSummary.totalIncome.toLocaleString('en-IN')}
                </h2>

                <p className="positive">
                  <ArrowUpRight size={16} /> 12.8%
                  <span>vs last period</span>
                </p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Total Expenses</span>
                  <div className="stat-icon orange">
                    <ArrowDownRight size={19} />
                  </div>
                </div>

                <h2>
                  ₹{financialSummary.totalExpenses.toLocaleString('en-IN')}
                </h2>

                <p className="negative">
                  <ArrowUpRight size={16} /> 4.2%
                  <span>vs last period</span>
                </p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Net Profit</span>
                  <div className="stat-icon green">
                    <ChartNoAxesCombined size={19} />
                  </div>
                </div>

                <h2>
                  ₹{financialSummary.netProfit.toLocaleString('en-IN')}
                </h2>

                <p className="positive">
                  <ArrowUpRight size={16} /> 18.6%
                  <span>vs last period</span>
                </p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Profit Margin</span>
                  <div className="stat-icon blue">
                    <Wallet size={19} />
                  </div>
                </div>

                <h2>{profitMargin.toFixed(2)}%</h2>

                <p className="positive">
                  <ArrowUpRight size={16} /> 3.5%
                  <span>vs last period</span>
                </p>
              </div>
            </div>

            <div className="charts-grid">
              <div className="panel revenue-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Revenue Overview</h3>
                    <p>Monthly revenue performance</p>
                  </div>

                  <span className="chart-legend">
                    <i /> Revenue
                  </span>
                </div>

                <div className="chart-area">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={financialData}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#edf0f5"
                      />

                      <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#8992a5', fontSize: 12 }}
                      />

                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#8992a5', fontSize: 12 }}
                      />

                      <Tooltip
                        formatter={(value) =>
                          `₹${value.toLocaleString('en-IN')}`
                        }
                      />

                      <Line
                        type="monotone"
                        dataKey="income"
                        stroke="#635bdb"
                        strokeWidth={3}
                        dot={false}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="panel expense-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Expense Breakdown</h3>
                    <p>Spending by category</p>
                  </div>
                </div>

                <div className="donut-area">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={expenseData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={65}
                        outerRadius={90}
                        paddingAngle={4}
                      >
                        {expenseData.map((entry, index) => (
                          <Cell
                            key={entry.name}
                            fill={[
                              '#635bdb',
                              '#f4a261',
                              '#35b99a',
                              '#65a5e8'
                            ][index]}
                          />
                        ))}
                      </Pie>

                      <Tooltip
                        formatter={(value) =>
                          `₹${Number(value).toLocaleString('en-IN')}`
                        }
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="expense-legend">
                  {expenseData.map((item, index) => (
                    <div key={item.name}>
                      <span>
                        <i
                          style={{
                            background: [
                              '#635bdb',
                              '#f4a261',
                              '#35b99a',
                              '#65a5e8'
                            ][index]
                          }}
                        />
                        {item.name}
                      </span>

                      <strong>{item.percentage}%</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="panel transactions-panel">
              <div className="panel-heading">
                <div>
                  <h3>Recent Transactions</h3>
                  <p>Your latest financial activity</p>
                </div>

                <button
                  className="view-all"
                  onClick={() => setActivePage('Transactions')}
                >
                  View all →
                </button>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>TRANSACTION</th>
                      <th>CATEGORY</th>
                      <th>DATE</th>
                      <th>AMOUNT</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>

                  <tbody>
                    {transactions.slice(0, 4).map((transaction) => (
                      <tr key={transaction.id}>
                        <td>
                          <strong>{transaction.name}</strong>
                        </td>

                        <td>{transaction.category}</td>

                        <td>{transaction.date}</td>

                        <td
                          className={
                            transaction.amount > 0
                              ? 'amount-positive'
                              : 'amount-negative'
                          }
                        >
                          {transaction.amount > 0 ? '+' : '-'}
                          ₹{Math.abs(transaction.amount).toLocaleString('en-IN')}
                        </td>

                        <td>
                          <span
                            className={`status ${transaction.status.toLowerCase()}`}
                          >
                            {transaction.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <p className="page-footer">
              FinSight Financial Dashboard · Illustrative demo data only
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;
