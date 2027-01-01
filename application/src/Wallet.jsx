import { useState } from 'react';
import { Wallet as WalletIcon, TrendingUp, CreditCard, ArrowDownLeft, ArrowUpRight, Plus } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { createRecord, updateRecord, deleteRecord } from './lib/data';
import { parseRupees, minorAsRupees, formatRupees, formatDate, accountTotals } from './lib/management';
import { useManagementMutation } from './lib/useManagementMutation';
import './Wallet.css';
import './Management.css';

const COLORS = ['#315B9A', '#E8A94B'];

function Wallet({ data, refresh, session }) {
  const { accounts = [], transactions = [] } = data;
  const { balance, reserved, available } = accountTotals(accounts);
  const balanceData = [
    { name:'Available', value:Number(available)/100 },
    { name:'Reserved', value:Number(reserved)/100 }
  ];
  const activities = [...transactions].sort((a,b)=>b.occurred_on.localeCompare(a.occurred_on) || b.id.localeCompare(a.id)).slice(0,4);
  const [form, setForm] = useState(null);
  const { busy, message, setMessage, mutate } = useManagementMutation(refresh);

  function openAccount(account) {
    setMessage(null);
    setForm(account ? { ...account, last_four:account.last_four || '', opening:minorAsRupees(account.opening_balance_minor) } : { name:'', kind:'primary', last_four:'', opening:'0.00' });
  }
  function change(key,value) {
    setForm(previous=>({...previous,[key]:value}));
  }
  function submit(event) {
    event.preventDefault();
    mutate(async()=>{
      const values={name:form.name.trim(),kind:form.kind,last_four:form.last_four.trim() || null,opening_balance_minor:parseRupees(form.opening,{allowNegative:true,allowZero:true})};
      if(!values.name) throw new Error('Enter an account name.');
      if(values.last_four && !/^\d{4}$/.test(values.last_four)) throw new Error('Enter exactly the last four digits, or leave blank.');
      if(form.id) await updateRecord('accounts',form.id,values,session.user.id);
      else await createRecord('accounts',values,session.user.id);
    },()=>setForm(null),form.id?'Account updated.':'Account added.');
  }

  return <div className="wallet-page">
    <div className="wallet-heading management-heading">
      <div><h1>My Wallet</h1><p>Manage your recorded balances and account activity.</p></div>
      <button className="management-button primary" disabled={busy} onClick={()=>openAccount()}><Plus size={16}/> Add account</button>
    </div>
    {message && <p role={message.error?'alert':'status'} className={'management-message'+(message.error?' error':'')}>{message.text}</p>}
    {form && <form className="management-form" onSubmit={submit}>
      <h2>{form.id?'Edit account':'New account'}</h2>
      <p>Opening balance is your manually recorded starting balance, before logged transactions. No bank connection or payment is involved.</p>
      <div className="management-grid">
        <label className="management-field">Account name<input value={form.name} required maxLength={100} disabled={busy} onChange={e=>change('name',e.target.value)}/></label>
        <label className="management-field">Account type<select aria-label="Account type" value={form.kind} disabled={busy} onChange={e=>change('kind',e.target.value)}>{['primary','savings','cash','other'].map(k=><option key={k} value={k}>{k[0].toUpperCase()+k.slice(1)}</option>)}</select></label>
        <label className="management-field">Last four digits (optional)<input inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={form.last_four} disabled={busy} onChange={e=>change('last_four',e.target.value)}/></label>
        <label className="management-field">Opening balance (₹)<input value={form.opening} required inputMode="decimal" disabled={busy} onChange={e=>change('opening',e.target.value)}/></label>
      </div>
      <div className="management-actions"><button className="management-button primary" disabled={busy}>{busy?'Saving…':'Save account'}</button><button className="management-button" type="button" disabled={busy} onClick={()=>setForm(null)}>Cancel</button></div>
    </form>}
    <div className="wallet-stats">
      {[[ 'Total Balance',balance,WalletIcon,'blue'],['Available Balance',available,TrendingUp,'green'],['Reserved Balance',reserved,CreditCard,'orange']].map(([label,value,Icon,color])=><div className="wallet-stat" key={label}><div className={'wallet-stat-icon '+color}><Icon size={20}/></div><span>{label}</span><h2>{formatRupees(value)}</h2></div>)}
    </div>
    <div className="wallet-content">
      <div className="wallet-panel balance-panel">
        <h2>Balance Distribution</h2>
        <div className="wallet-chart">
          {available >= 0n && balance > 0n && <ResponsiveContainer width="100%" height={240}><PieChart><Pie data={balanceData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={65} outerRadius={95} paddingAngle={4}>{balanceData.map((entry,index)=><Cell key={entry.name} fill={COLORS[index]}/>)}</Pie><Tooltip formatter={value=>Number(value).toLocaleString('en-IN',{style:'currency',currency:'INR'})}/></PieChart></ResponsiveContainer>}
          {available < 0n && <p className="management-message error">Available balance is negative. Pending outgoing transactions exceed the recorded balance.</p>}
          {balance === 0n && available === 0n && <p className="management-empty">No balance recorded yet.</p>}
        </div>
        <div className="wallet-legend"><div><span className="legend-dot available-dot"/> Available <strong>{formatRupees(available)}</strong></div><div><span className="legend-dot reserved-dot"/> Reserved <strong>{formatRupees(reserved)}</strong></div></div>
      </div>
      <div className="wallet-panel accounts-panel">
        <h2>My Accounts</h2>
        {accounts.length ? accounts.map(account=><div className={'account-card '+(account.kind==='primary'?'primary-account':'secondary-account')} key={account.id}>
          <div className="account-top">{account.kind==='primary'?<WalletIcon size={22}/>:<CreditCard size={22}/>}<span>{account.kind.toUpperCase()} ACCOUNT</span></div>
          <p>{account.name} · Available balance</p>
          <h3>{formatRupees(BigInt(account.balance_minor)-BigInt(account.reserved_minor))}</h3>
          <small>{account.last_four?'Account ending •••• '+account.last_four:'Manually tracked account'} · Posted {formatRupees(account.balance_minor)}</small>
          <div className="management-actions"><button className="management-button" disabled={busy} onClick={()=>openAccount(account)}>Edit</button>
            <button className="management-button danger" disabled={busy} onClick={()=>{if(transactions.some(t=>t.account_id===account.id)){setMessage({text:'This account has transactions. Remove those records before deleting the account.',error:true});return;} if(window.confirm('Delete this account?')) mutate(()=>deleteRecord('accounts',account.id,session.user.id),()=>setForm(null),'Account deleted.');}}>Delete</button></div>
        </div>):<p className="management-empty">No accounts yet. Add an account to begin recording transactions.</p>}
      </div>
    </div>
    <div className="wallet-panel wallet-activity"><h2>Recent Activity</h2>
      {activities.length ? activities.map(t=><div className="wallet-activity-row" key={t.id}>
        <div className={'activity-icon '+t.kind}>{t.kind==='income'?<ArrowDownLeft size={18}/>:<ArrowUpRight size={18}/>}</div>
        <div className="activity-details"><strong>{t.name}</strong><span>{formatDate(t.occurred_on)} · {t.status}</span></div>
        <strong className={'activity-amount '+t.kind}>{t.kind==='income'?'+':'−'}{formatRupees(t.amount_minor)}</strong>
      </div>):<p className="management-empty">No transaction activity yet.</p>}
    </div>
    <p className="wallet-demo-note">Balances are calculated from your recorded data, not connected to real bank accounts. Completed transactions change posted balances; pending outgoing amounts are reserved.</p>
  </div>;
}

export default Wallet;
