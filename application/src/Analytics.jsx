import { useState } from 'react';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';

import {
  TrendingUp,
  TrendingDown,
  IndianRupee,
  Lightbulb
} from 'lucide-react';

import './Analytics.css';

import {
  analyzeLedger, dateInTimezone, formatDate, formatMinor, formatChartAxis,
  minor, marginBasisPoints, formatScaled
} from './lib/finance';

function Analytics({ data }) {
  const [monthCount, setMonthCount] = useState(12);
  const today = dateInTimezone(data.preferences?.timezone ?? 'Asia/Kolkata');
  const { bounds, current: financialSummary, series: financialData, expenses } =
    analyzeLedger(data.transactions, data.categories, monthCount, today);
  const margin = marginBasisPoints(financialSummary);
  const positiveMonths = financialData.filter((row) => minor(row.profitMinor) > 0n).length;
  const activeMonths = financialData.filter((row) => row.count > 0).length;
  const topExpense = expenses[0];
  return (
    <section className="analytics-page">

      <div className="analytics-heading">
        <div>
          <p className="analytics-eyebrow">FINANCIAL PERFORMANCE</p>
          <h1>Financial Analytics</h1>
          <p>Monitor your income, expenses and profitability.</p>
        </div>

        <select className="analytics-filter" aria-label="Analytics period" value={monthCount} onChange={(event) => setMonthCount(Number(event.target.value))}>
          <option value={12}>Last 12 months</option>
          <option value={6}>Last 6 months</option>
        </select>
      </div>

      <div className="analytics-demo">
        Completed transactions · {formatDate(bounds.start)} to {formatDate(bounds.end)} · INR
      </div>

      <div className="analytics-stats">

        <div className="analytics-card">
          <div className="analytics-card-top">
            <span>Total Income</span>
            <div className="analytics-icon income-icon">
              <TrendingUp size={19} />
            </div>
          </div>
          <h2>{formatMinor(financialSummary.totalIncome)}</h2>
          <span className="analytics-positive">Recorded income</span>
        </div>

        <div className="analytics-card">
          <div className="analytics-card-top">
            <span>Total Expenses</span>
            <div className="analytics-icon expense-icon">
              <TrendingDown size={19} />
            </div>
          </div>
          <h2>{formatMinor(financialSummary.totalExpenses)}</h2>
          <span className="analytics-neutral">Recorded expenses</span>
        </div>

        <div className="analytics-card">
          <div className="analytics-card-top">
            <span>Net Profit</span>
            <div className="analytics-icon profit-icon">
              <IndianRupee size={19} />
            </div>
          </div>
          <h2>{formatMinor(financialSummary.netProfit)}</h2>
          <span className="analytics-neutral">Income after expenses</span>
        </div>

      </div>

      <div className="analytics-chart-grid">

        <div className="analytics-panel">
          <div className="analytics-panel-heading">
            <div>
              <h3>Income vs Expenses</h3>
              <p>Monthly financial comparison</p>
            </div>
          </div>

          <div className="analytics-chart">
            {financialSummary.count === 0 ? <div className="analytics-empty">No completed transactions in this period.</div> :
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={financialData} barGap={5}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#edf0f5"
                />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#8992a5', fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#8992a5', fontSize: 11 }}
                  tickFormatter={formatChartAxis}
                />
                <Tooltip formatter={(_value, _name, item) => formatMinor(
                  item.payload[item.dataKey + 'Minor']
                )} />
                <Legend />
                <Bar
                  dataKey="income"
                  name="Income"
                  fill="#635bdb"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="expenses"
                  name="Expenses"
                  fill="#f4a261"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>}
          </div>
        </div>

        <div className="analytics-panel">
          <div className="analytics-panel-heading">
            <div>
              <h3>Monthly Profit Trend</h3>
              <p>Monthly income less expenses</p>
            </div>
          </div>

          <div className="analytics-chart">
            {financialSummary.count === 0 ? <div className="analytics-empty">No completed transactions in this period.</div> :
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
                  tick={{ fill: '#8992a5', fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#8992a5', fontSize: 11 }}
                  tickFormatter={formatChartAxis}
                />
                <Tooltip formatter={(_value, _name, item) => formatMinor(
                  item.payload[item.dataKey + 'Minor']
                )} />
                <Line
                  type="monotone"
                  dataKey="profit"
                  name="Net Profit"
                  stroke="#32ae88"
                  strokeWidth={3}
                  dot={false}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>}
          </div>
        </div>

      </div>

      <div className="analytics-insights">
        <div className="insight-heading">
          <div className="insight-icon">
            <Lightbulb size={20} />
          </div>
          <div>
            <h3>Financial Insights</h3>
            <p>Calculated from completed records in the selected period</p>
          </div>
        </div>

        <div className="insight-items">
          <div className="insight-item">
            <span className="insight-dot green-dot" />
            <div>
              <strong>{financialSummary.netProfit > 0n ? 'Positive net income' : financialSummary.netProfit < 0n ? 'Net loss' : 'Break-even'}</strong>
              <p>{financialSummary.count === 0 ? 'No completed records yet.' : margin === null ? 'Profit margin is undefined without income.' : 'Net profit margin is ' + formatScaled(margin) + '%.'}</p>
            </div>
          </div>

          <div className="insight-item">
            <span className="insight-dot purple-dot" />
            <div>
              <strong>Profitable months</strong>
              <p>{activeMonths === 0 ? 'Record transactions to see this comparison.' : positiveMonths + ' of ' + activeMonths + ' months with activity had positive net income.'}</p>
            </div>
          </div>

          <div className="insight-item">
            <span className="insight-dot orange-dot" />
            <div>
              <strong>Leading expense category</strong>
              <p>{topExpense ? topExpense.name + ' accounts for ' + topExpense.percentage + '% of completed expenses (' + formatMinor(topExpense.amountMinor) + ').' : 'No completed expenses in this period.'}</p>
            </div>
          </div>
        </div>
      </div>

    </section>
  );
}

export default Analytics;
