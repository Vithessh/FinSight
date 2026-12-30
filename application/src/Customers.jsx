import { useState } from 'react';
import {
  Users,
  UserPlus,
  UserCheck,
  Search,
  Mail
} from 'lucide-react';

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip
} from 'recharts';

import './Customers.css';

const customerSegments = [
  { name: 'Regular', value: 420 },
  { name: 'Premium', value: 260 },
  { name: 'New', value: 176 }
];

const COLORS = ['#315B9A', '#25A47A', '#E8A94B'];

const customers = [
  {
    id: 'CUS001',
    name: 'Rahul Sharma',
    email: 'rahul@example.com',
    category: 'Premium',
    joined: '12 Dec 2026',
    status: 'Active'
  },
  {
    id: 'CUS002',
    name: 'Priya Reddy',
    email: 'priya@example.com',
    category: 'Regular',
    joined: '08 Dec 2026',
    status: 'Active'
  },
  {
    id: 'CUS003',
    name: 'Arjun Kumar',
    email: 'arjun@example.com',
    category: 'New',
    joined: '05 Dec 2026',
    status: 'Active'
  },
  {
    id: 'CUS004',
    name: 'Sneha Patel',
    email: 'sneha@example.com',
    category: 'Premium',
    joined: '01 Dec 2026',
    status: 'Inactive'
  },
  {
    id: 'CUS005',
    name: 'Kiran Rao',
    email: 'kiran@example.com',
    category: 'Regular',
    joined: '28 Nov 2026',
    status: 'Active'
  }
];

function Customers() {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredCustomers = customers.filter((customer) =>
    `${customer.id} ${customer.name} ${customer.email} ${customer.category} ${customer.status}`
      .toLowerCase()
      .includes(searchTerm.toLowerCase())
  );

  return (
    <div className="customers-page">

      <div className="customers-heading">
        <div>
          <h1>Customers</h1>
          <p>Manage your customer relationships and segments.</p>
        </div>
      </div>

      <div className="customer-stats">

        <div className="customer-stat">
          <div className="customer-stat-icon blue">
            <Users size={20} />
          </div>
          <span>Total Customers</span>
          <h2>856</h2>
        </div>

        <div className="customer-stat">
          <div className="customer-stat-icon green">
            <UserCheck size={20} />
          </div>
          <span>Active Customers</span>
          <h2>724</h2>
        </div>

        <div className="customer-stat">
          <div className="customer-stat-icon orange">
            <UserPlus size={20} />
          </div>
          <span>New Customers</span>
          <h2>48</h2>
        </div>

      </div>

      <div className="customer-content">

        <div className="customer-panel">
          <h2>Customer Segmentation</h2>

          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={customerSegments}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={90}
                innerRadius={55}
                paddingAngle={4}
              >
                {customerSegments.map((entry, index) => (
                  <Cell
                    key={entry.name}
                    fill={COLORS[index]}
                  />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>

          <div className="customer-legend">
            {customerSegments.map((segment, index) => (
              <div key={segment.name}>
                <span
                  className="customer-dot"
                  style={{ backgroundColor: COLORS[index] }}
                />
                <span>{segment.name}</span>
                <strong>{segment.value}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="customer-panel">
          <h2>Customer Insights</h2>

          <div className="customer-insight">
            <h3>84.6%</h3>
            <p>Customer activity rate</p>
          </div>

          <div className="customer-insight">
            <h3>48</h3>
            <p>New customers this month</p>
          </div>

          <div className="customer-insight">
            <h3>30.4%</h3>
            <p>Premium customer segment</p>
          </div>
        </div>

      </div>

      <div className="customer-panel customer-directory">
        <h2>Customer Directory</h2>

        <div className="customer-search">
          <Search size={18} />
          <input
            placeholder="Search customers..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </div>

        <div className="customer-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Category</th>
                <th>Joined Date</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
             {filteredCustomers.map((customer) => (
                <tr key={customer.id}>
                  <td>
                    <strong>{customer.name}</strong>
                    <small>
                      <Mail size={12} />
                      {customer.email}
                    </small>
                  </td>

                  <td>{customer.category}</td>
                  <td>{customer.joined}</td>

                  <td>
                    <span className={`customer-status ${customer.status.toLowerCase()}`}>
                      {customer.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="customer-demo-note">
        Illustrative customer data for demonstration purposes.
      </p>

    </div>
  );
}

export default Customers;
