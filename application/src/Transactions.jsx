
import { useState } from 'react';

import { transactions } from './data/financialData';

import {
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  Download
} from 'lucide-react';

import './Transactions.css';

function Transactions() {
  const [searchTerm, setSearchTerm] = useState('');

  // Automatically calculate transaction statistics
  const totalTransactions = transactions.length;

  const completedTransactions = transactions.filter(
    (transaction) => transaction.status === 'Completed'
  ).length;

  const pendingTransactions = transactions.filter(
    (transaction) => transaction.status === 'Pending'
  ).length;

  // Search transactions
  const filteredTransactions = transactions.filter((transaction) =>
    `${transaction.id} ${transaction.name} ${transaction.category} ${transaction.status}`
      .toLowerCase()
      .includes(searchTerm.toLowerCase())
  );

  // Export filtered transactions as CSV
  const handleExport = () => {
    const headers = [
      'Transaction ID',
      'Transaction',
      'Category',
      'Date',
      'Amount',
      'Status'
    ];

    const rows = filteredTransactions.map((transaction) => [
      transaction.id,
      transaction.name,
      transaction.category,
      transaction.date,
      transaction.amount,
      transaction.status
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map((row) =>
        row.map((value) =>
          `"${String(value).replace(/"/g, '""')}"`
        ).join(',')
      )
    ].join('\n');

    const blob = new Blob(
      ['\uFEFF' + csvContent],
      { type: 'text/csv;charset=utf-8;' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'FinSight-Transactions.csv';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  return (
    <div className="transactions-page">

      <div className="transactions-heading">
        <div>
          <h1>Transactions</h1>
          <p>Track and manage your financial transactions.</p>
        </div>

        <button
          className="export-button"
          onClick={handleExport}
        >
          <Download size={17} />
          Export
        </button>
      </div>

      <div className="transaction-stats">

        <div className="transaction-stat">
          <span>Total Transactions</span>
          <h2>{totalTransactions.toLocaleString('en-IN')}</h2>
        </div>

        <div className="transaction-stat">
          <span>Completed</span>
          <h2>{completedTransactions.toLocaleString('en-IN')}</h2>
        </div>

        <div className="transaction-stat">
          <span>Pending</span>
          <h2>{pendingTransactions.toLocaleString('en-IN')}</h2>
        </div>

      </div>

      <div className="transaction-table-panel">

        <h2>Recent Transactions</h2>

        <div className="transaction-search">
          <Search size={18} />

          <input
            type="text"
            placeholder="Search transactions..."
            value={searchTerm}
            onChange={(event) =>
              setSearchTerm(event.target.value)
            }
          />
        </div>

        <table>
          <thead>
            <tr>
              <th>Transaction</th>
              <th>Category</th>
              <th>Date</th>
              <th>Amount</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {filteredTransactions.length > 0 ? (
              filteredTransactions.map((transaction) => (
                <tr key={transaction.id}>

                  <td>
                    <strong>{transaction.name}</strong>
                    <small>{transaction.id}</small>
                  </td>

                  <td>{transaction.category}</td>

                  <td>{transaction.date}</td>

                  <td className={
                    transaction.amount > 0
                      ? 'income-amount'
                      : 'expense-amount'
                  }>
                    {transaction.amount > 0 ? (
                      <ArrowDownLeft size={15} />
                    ) : (
                      <ArrowUpRight size={15} />
                    )}

                    ₹{Math.abs(transaction.amount).toLocaleString('en-IN')}
                  </td>

                  <td>
                    <span
                      className={`transaction-status ${transaction.status.toLowerCase()}`}
                    >
                      {transaction.status}
                    </span>
                  </td>

                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="5" style={{ textAlign: 'center', padding: '25px' }}>
                  No matching transactions found.
                </td>
              </tr>
            )}
          </tbody>
        </table>

      </div>

      <p className="transaction-demo-note">
        Illustrative transaction data for demonstration purposes.
      </p>

    </div>
  );
}

export default Transactions;
