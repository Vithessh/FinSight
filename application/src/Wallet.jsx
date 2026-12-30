
import {
  Wallet as WalletIcon,
  TrendingUp,
  CreditCard,
  ArrowDownLeft,
  ArrowUpRight
} from 'lucide-react';

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip
} from 'recharts';

import {
  walletData,
  transactions
} from './data/financialData';

import './Wallet.css';

const balanceData = [
  {
    name: 'Available',
    value: walletData.availableBalance
  },
  {
    name: 'Reserved',
    value: walletData.reservedBalance
  }
];

const COLORS = ['#315B9A', '#E8A94B'];

const activities = transactions.slice(0, 4).map((transaction) => ({
  ...transaction,
  type: transaction.amount > 0 ? 'income' : 'expense'
}));

function Wallet() {
  return (
    <div className="wallet-page">

      <div className="wallet-heading">
        <div>
          <h1>My Wallet</h1>
          <p>Manage your balances and account activity.</p>
        </div>
      </div>

      <div className="wallet-stats">

        <div className="wallet-stat">
          <div className="wallet-stat-icon blue">
            <WalletIcon size={20} />
          </div>
          <span>Total Balance</span>
          <h2>₹{walletData.totalBalance.toLocaleString('en-IN')}</h2>
        </div>

        <div className="wallet-stat">
          <div className="wallet-stat-icon green">
            <TrendingUp size={20} />
          </div>
          <span>Available Balance</span>
          <h2>₹{walletData.availableBalance.toLocaleString('en-IN')}</h2>
        </div>

        <div className="wallet-stat">
          <div className="wallet-stat-icon orange">
            <CreditCard size={20} />
          </div>
          <span>Reserved Balance</span>
          <h2>₹{walletData.reservedBalance.toLocaleString('en-IN')}</h2>
        </div>

      </div>

      <div className="wallet-content">

        <div className="wallet-panel balance-panel">
          <h2>Balance Distribution</h2>

          <div className="wallet-chart">
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={balanceData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={65}
                  outerRadius={95}
                  paddingAngle={4}
                >
                  {balanceData.map((entry, index) => (
                    <Cell
                      key={entry.name}
                      fill={COLORS[index]}
                    />
                  ))}
                </Pie>

                <Tooltip
                  formatter={(value) =>
                    `₹${value.toLocaleString('en-IN')}`
                  }
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="wallet-legend">
            <div>
              <span className="legend-dot available-dot"></span>
              Available
              <strong>
                ₹{walletData.availableBalance.toLocaleString('en-IN')}
              </strong>
            </div>

            <div>
              <span className="legend-dot reserved-dot"></span>
              Reserved
              <strong>
                ₹{walletData.reservedBalance.toLocaleString('en-IN')}
              </strong>
            </div>
          </div>
        </div>

        <div className="wallet-panel accounts-panel">
          <h2>My Accounts</h2>

          {walletData.accounts.map((account, index) => (
            <div
              className={`account-card ${
                index === 0 ? 'primary-account' : 'secondary-account'
              }`}
              key={account.name}
            >
              <div className="account-top">
                {index === 0 ? (
                  <WalletIcon size={22} />
                ) : (
                  <CreditCard size={22} />
                )}

                <span>
                  {index === 0 ? 'PRIMARY ACCOUNT' : 'SAVINGS ACCOUNT'}
                </span>
              </div>

              <p>Available Balance</p>

              <h3>
                ₹{account.balance.toLocaleString('en-IN')}
              </h3>

              <small>Account ending {account.number}</small>
            </div>
          ))}
        </div>

      </div>

      <div className="wallet-panel wallet-activity">
        <h2>Recent Activity</h2>

        {activities.map((activity, index) => (
          <div className="wallet-activity-row" key={index}>

            <div className={`activity-icon ${activity.type}`}>
              {activity.type === 'income' ? (
                <ArrowDownLeft size={18} />
              ) : (
                <ArrowUpRight size={18} />
              )}
            </div>

            <div className="activity-details">
              <strong>{activity.name}</strong>
              <span>{activity.date}</span>
            </div>

            <strong className={`activity-amount ${activity.type}`}>
              {activity.type === 'income' ? '+' : '-'}
              ₹{activity.amount.toLocaleString('en-IN')}
            </strong>

          </div>
        ))}
      </div>

      <p className="wallet-demo-note">
        Illustrative demo data — not connected to a real bank account.
      </p>

    </div>
  );
}

export default Wallet;
