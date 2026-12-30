
// FinSight - Central Financial Dataset
// All figures are illustrative demo data.

// 1. Monthly financial records
export const monthlyData = [
  { month: 'Jan', income: 62000, expenses: 28000 },
  { month: 'Feb', income: 68000, expenses: 31000 },
  { month: 'Mar', income: 65000, expenses: 29000 },
  { month: 'Apr', income: 74000, expenses: 33000 },
  { month: 'May', income: 78000, expenses: 35000 },
  { month: 'Jun', income: 82000, expenses: 37000 },
  { month: 'Jul', income: 85000, expenses: 39000 },
  { month: 'Aug', income: 89000, expenses: 40000 },
  { month: 'Sep', income: 92000, expenses: 42000 },
  { month: 'Oct', income: 98000, expenses: 44000 },
  { month: 'Nov', income: 103000, expenses: 46000 },
  { month: 'Dec', income: 110000, expenses: 48000 }
];

// 2. Calculate monthly profit
export const financialData = monthlyData.map((item) => ({
  ...item,
  profit: item.income - item.expenses
}));

// 3. Calculate annual financial summary
export const financialSummary = financialData.reduce(
  (summary, item) => ({
    totalIncome: summary.totalIncome + item.income,
    totalExpenses: summary.totalExpenses + item.expenses,
    netProfit: summary.netProfit + item.profit
  }),
  {
    totalIncome: 0,
    totalExpenses: 0,
    netProfit: 0
  }
);

// 4. Calculate profit margin
export const profitMargin =
  financialSummary.totalIncome > 0
    ? (financialSummary.netProfit / financialSummary.totalIncome) * 100
    : 0;

// 5. Central transaction records
export const transactions = [
  {
    id: 'TXN001',
    name: 'Salary Payment',
    category: 'Income',
    date: '28 Dec 2026',
    amount: 65000,
    status: 'Completed'
  },
  {
    id: 'TXN002',
    name: 'Office Rent',
    category: 'Housing',
    date: '26 Dec 2026',
    amount: -18000,
    status: 'Completed'
  },
  {
    id: 'TXN003',
    name: 'Freelance Project',
    category: 'Income',
    date: '24 Dec 2026',
    amount: 25000,
    status: 'Pending'
  },
  {
    id: 'TXN004',
    name: 'Electricity Bill',
    category: 'Utilities',
    date: '22 Dec 2026',
    amount: -2500,
    status: 'Completed'
  },
  {
    id: 'TXN005',
    name: 'Grocery Shopping',
    category: 'Food',
    date: '20 Dec 2026',
    amount: -4200,
    status: 'Completed'
  }
];

// 6. Central wallet information
export const walletData = {
  totalBalance: 1280000,
  availableBalance: 1050000,
  reservedBalance: 230000,

  accounts: [
    {
      name: 'Primary Account',
      balance: 850000,
      number: '•••• 4582'
    },
    {
      name: 'Savings Account',
      balance: 430000,
      number: '•••• 7821'
    }
  ]
};
