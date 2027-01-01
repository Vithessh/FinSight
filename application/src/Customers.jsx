import { useState } from 'react';
import { Users, UserPlus, UserCheck, Search, Mail, Plus } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { createRecord, updateRecord, deleteRecord } from './lib/data';
import { customerMetrics, dateToday, formatDate } from './lib/management';
import { useManagementMutation } from './lib/useManagementMutation';
import './Customers.css';
import './Management.css';

const COLORS = ['#315B9A', '#25A47A', '#E8A94B'];

function Customers({data,refresh,session}) {
  const {customers=[],transactions=[],preferences} = data;
  const today=dateToday(preferences?.timezone);
  const {active,newThisMonth,segments,activityRate,premiumRate}=customerMetrics(customers,today);
  const [searchTerm,setSearchTerm]=useState('');
  const [statusFilter,setStatusFilter]=useState('');
  const [form,setForm]=useState(null);
  const {busy,message,setMessage,mutate}=useManagementMutation(refresh);
  const filtered=customers.filter(c=>(!statusFilter || c.status===statusFilter) && [c.id,c.name,c.email,c.category,c.status].join(' ').toLowerCase().includes(searchTerm.trim().toLowerCase()));

  function openCustomer(customer) {
    setMessage(null);
    setForm(customer?{...customer}:{name:'',email:'',category:'New',joined_on:today,status:'Active'});
  }
  function change(key,value){setForm(previous=>({...previous,[key]:value}));}
  function submit(event){
    event.preventDefault();
    mutate(async()=>{
      const values={name:form.name.trim(),email:form.email.trim(),category:form.category,joined_on:form.joined_on,status:form.status};
      if(!values.name) throw new Error('Enter a customer name.');
      if(form.id) await updateRecord('customers',form.id,values,session.user.id);
      else await createRecord('customers',values,session.user.id);
    },()=>setForm(null),form.id?'Customer updated.':'Customer added.');
  }

  return <div className="customers-page">
    <div className="customers-heading management-heading">
      <div><h1>Customers</h1><p>Manage your customer relationships and segments.</p></div>
      <button className="management-button primary" disabled={busy} onClick={()=>openCustomer()}><Plus size={16}/> Add customer</button>
    </div>
    {message && <p role={message.error?'alert':'status'} className={'management-message'+(message.error?' error':'')}>{message.text}</p>}
    {form && <form className="management-form" onSubmit={submit}>
      <h2>{form.id?'Edit customer':'New customer'}</h2>
      <div className="management-grid">
        <label className="management-field">Full name<input value={form.name} required maxLength={120} disabled={busy} onChange={e=>change('name',e.target.value)}/></label>
        <label className="management-field">Email address (optional)<input type="email" maxLength={254} value={form.email} disabled={busy} onChange={e=>change('email',e.target.value)}/></label>
        <label className="management-field">Segment<select aria-label="Segment" value={form.category} disabled={busy} onChange={e=>change('category',e.target.value)}>{['New','Regular','Premium'].map(category=><option key={category}>{category}</option>)}</select></label>
        <label className="management-field">Joined date<input type="date" required max={today} value={form.joined_on} disabled={busy} onChange={e=>change('joined_on',e.target.value)}/></label>
        <label className="management-field">Status<select aria-label="Status" value={form.status} disabled={busy} onChange={e=>change('status',e.target.value)}><option>Active</option><option>Inactive</option></select></label>
      </div>
      <div className="management-actions"><button className="management-button primary" disabled={busy}>{busy?'Saving…':'Save customer'}</button><button type="button" className="management-button" disabled={busy} onClick={()=>setForm(null)}>Cancel</button></div>
    </form>}
    <div className="customer-stats">{[['Total Customers',customers.length,Users,'blue'],['Active Customers',active,UserCheck,'green'],['New This Month',newThisMonth,UserPlus,'orange']].map(([label,count,Icon,color])=><div className="customer-stat" key={label}><div className={'customer-stat-icon '+color}><Icon size={20}/></div><span>{label}</span><h2>{count.toLocaleString('en-IN')}</h2></div>)}</div>
    <div className="customer-content">
      <div className="customer-panel"><h2>Customer Segmentation</h2>
        {customers.length ? <ResponsiveContainer width="100%" height={250}><PieChart><Pie data={segments} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} innerRadius={55} paddingAngle={4}>{segments.map((entry,index)=><Cell key={entry.name} fill={COLORS[index]}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer>:<p className="management-empty">No customers to segment yet.</p>}
        <div className="customer-legend">{segments.map((s,index)=><div key={s.name}><span className="customer-dot" style={{backgroundColor:COLORS[index]}}/>{s.name}<strong>{s.value}</strong></div>)}</div>
      </div>
      <div className="customer-panel"><h2>Customer Insights</h2>{[[activityRate+'%','Customer activity rate'],[newThisMonth,'New customers this month'],[premiumRate+'%','Premium customer segment']].map(([value,label])=><div className="customer-insight" key={label}><h3>{value}</h3><p>{label}</p></div>)}</div>
    </div>
    <div className="customer-panel customer-directory">
      <h2>Customer Directory</h2>
      <div className="management-filters"><div className="customer-search"><Search size={18}/><input aria-label="Search customers" placeholder="Search customers..." value={searchTerm} onChange={e=>setSearchTerm(e.target.value)}/></div>
        <select aria-label="Filter customer status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="">All statuses</option><option>Active</option><option>Inactive</option></select>
      </div>
      <div className="customer-table-wrapper"><table><thead><tr>{['Customer','Category','Joined Date','Status','Actions'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
        {filtered.length?filtered.map(c=><tr key={c.id}><td><strong>{c.name}</strong>{c.email&&<small><Mail size={12}/>{c.email}</small>}</td><td>{c.category}</td><td>{formatDate(c.joined_on)}</td><td><span className={'customer-status '+c.status.toLowerCase()}>{c.status}</span></td><td><div className="management-row-actions">
          <button className="management-button" disabled={busy} onClick={()=>openCustomer(c)}>Edit</button>
          <button className="management-button danger" disabled={busy} onClick={()=>{if(transactions.some(t=>t.customer_id===c.id)){setMessage({text:'This customer is linked to transactions. Unlink those transactions or mark this customer inactive instead.',error:true});return;} if(window.confirm('Delete this customer?')) mutate(()=>deleteRecord('customers',c.id,session.user.id),()=>setForm(null),'Customer deleted.');}}>Delete</button>
        </div></td></tr>):<tr><td colSpan="5" className="management-empty">{customers.length?'No matching customers.':'No customers yet.'}</td></tr>}
      </tbody></table></div>
    </div>
  </div>;
}

export default Customers;
