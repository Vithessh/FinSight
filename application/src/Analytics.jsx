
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
  financialData,
  financialSummary
} from './data/financialData';

function Analytics() {
  return (
    <section className="analytics-page">

      <div className="analytics-heading">
        <div>
          <p className="analytics-eyebrow">FINANCIAL PERFORMANCE</p>
          <h1>Financial Analytics</h1>
          <p>Monitor your income, expenses and profitability.</p>
        </div>

        <select className="analytics-filter" defaultValue="year">
          <option value="year">Last 12 months</option>
          <option value="six">Last 6 months</option>
        </select>
      </div>

      <div className="analytics-demo">
        Illustrative financial data · Figures are for demonstration only.
      </div>

      <div className="analytics-stats">

        <div className="analytics-card">
          <div className="analytics-card-top">
            <span>Total Income</span>
            <div className="analytics-icon income-icon">
              <TrendingUp size={19} />
            </div>
          </div>
          <h2>₹{financialSummary.totalIncome.toLocaleString('en-IN')}</h2>
          <span className="analytics-positive">Income generated</span>
        </div>

        <div className="analytics-card">
          <div className="analytics-card-top">
            <span>Total Expenses</span>
            <div className="analytics-icon expense-icon">
              <TrendingDown size={19} />
            </div>
          </div>
          <h2>₹{financialSummary.totalExpenses.toLocaleString('en-IN')}</h2>
          <span className="analytics-neutral">Operating expenditure</span>
        </div>

        <div className="analytics-card">
          <div className="analytics-card-top">
            <span>Net Profit</span>
            <div className="analytics-icon profit-icon">
              <IndianRupee size={19} />
            </div>
          </div>
          <h2>₹{financialSummary.netProfit.toLocaleString('en-IN')}</h2>
          <span className="analytics-positive">Income after expenses</span>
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
                />
                <Tooltip
                  formatter={(value) =>
                    `₹${value.toLocaleString('en-IN')}`
                  }
                />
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
            </ResponsiveContainer>
          </div>
        </div>

        <div className="analytics-panel">
          <div className="analytics-panel-heading">
            <div>
              <h3>Monthly Profit Trend</h3>
              <p>Profit growth throughout the year</p>
            </div>
          </div>

          <div className="analytics-chart">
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
                />
                <Tooltip
                  formatter={(value) =>
                    `₹${value.toLocaleString('en-IN')}`
                  }
                />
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
            </ResponsiveContainer>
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
            <p>Observations from the illustrative data</p>
          </div>
        </div>

        <div className="insight-items">
          <div className="insight-item">
            <span className="insight-dot green-dot" />
            <div>
              <strong>Positive profitability</strong>
              <p>Income exceeds expenses across all 12 displayed months.</p>
            </div>
          </div>

          <div className="insight-item">
            <span className="insight-dot purple-dot" />
            <div>
              <strong>Growing income trend</strong>
              <p>Monthly income increases from January through December.</p>
            </div>
          </div>

          <div className="insight-item">
            <span className="insight-dot orange-dot" />
            <div>
              <strong>Monitor expenditure</strong>
              <p>Review spending regularly to maintain profitability.</p>
            </div>
          </div>
        </div>
      </div>

    </section>
  );
}

export default Analytics;
