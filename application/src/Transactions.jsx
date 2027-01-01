import { useState } from 'react';
import { Search, ArrowDownLeft, ArrowUpRight, Download, Plus, Upload } from 'lucide-react';
import { createRecord, updateRecord, deleteRecord } from './lib/data';
import { parseRupees, minorAsRupees, formatRupees, dateToday, formatDate, csvCell } from './lib/management';
import { CSV_HEADER, CSV_MAX_BYTES, CSV_LIMIT, prepareImport, downloadCsv, downloadTemplate } from './lib/transactionCsv';
import { useManagementMutation } from './lib/useManagementMutation';
import './Transactions.css';
import './Management.css';

function Transactions({ data, refresh, session }) {
  const { accounts = [], customers = [], transactions = [], categories = [], preferences } = data;
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [kindFilter, setKindFilter] = useState('');
  const [form, setForm] = useState(null);
  const [categoryForm, setCategoryForm] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importPreview, setImportPreview] = useState(null);
  const [preparing, setPreparing] = useState(false);
  const { busy, message, setMessage, mutate } = useManagementMutation(refresh);
  const categoryName = id => categories.find(c => c.id === id)?.name ?? '—';
  const accountName = id => accounts.find(a => a.id === id)?.name ?? '—';
  const customerName = id => customers.find(c => c.id === id)?.name ?? '';
  const filtered = transactions.filter(t => {
    const query = searchTerm.trim().toLowerCase();
    return (!statusFilter || t.status === statusFilter) &&
      (!kindFilter || t.kind === kindFilter) &&
      [t.name, t.id, categoryName(t.category_id), accountName(t.account_id), customerName(t.customer_id), t.occurred_on, t.status].join(' ').toLowerCase().includes(query);
  });

  function openTransaction(t) {
    setMessage(null);
    setCategoryForm(null);
    setImportOpen(false);
    if (t) {
      setForm({ ...t, amount: minorAsRupees(t.amount_minor), customer_id: t.customer_id || '' });
    } else {
      const kind = 'expense';
      setForm({ name: '', kind, account_id: accounts[0]?.id || '', category_id: categories.find(c => c.kind === kind)?.id || '',
        amount: '', occurred_on: dateToday(preferences?.timezone), status: 'Completed', customer_id: '' });
    }
  }

  function change(key, value) {
    setForm(previous => ({
      ...previous, [key]: value,
      ...(key === 'kind' ? { category_id: categories.find(c => c.kind === value)?.id || '' } : {})
    }));
  }

  async function submit(event) {
    event.preventDefault();
    await mutate(async () => {
      const values = {
        name: form.name.trim(), kind: form.kind, account_id: form.account_id,
        category_id: form.category_id, customer_id: form.customer_id || null,
        amount_minor: parseRupees(form.amount), occurred_on: form.occurred_on, status: form.status
      };
      if (!values.name) throw new Error('Enter a transaction name.');
      if (!accounts.some(a => a.id === values.account_id)) throw new Error('Choose an existing account.');
      if (!categories.some(c => c.id === values.category_id && c.kind === values.kind)) throw new Error('Choose a matching category.');
      if (form.id) await updateRecord('transactions', form.id, values, session.user.id);
      else await createRecord('transactions', values, session.user.id);
    }, () => setForm(null), form.id ? 'Transaction updated.' : 'Transaction added.');
  }

  async function submitCategory(event) {
    event.preventDefault();
    await mutate(async () => {
      const { kind, name } = categoryForm;
      const trimmed = name.trim();
      if (!trimmed) throw new Error('Enter a category name.');
      if (categories.some(c => c.kind === kind && c.name.toLowerCase() === trimmed.toLowerCase())) throw new Error('That category already exists.');
      const created = await createRecord('categories', { name: trimmed, kind }, session.user.id);
      setForm(previous => previous && previous.kind === kind ? { ...previous, category_id: created.id } : previous);
    }, () => setCategoryForm(null), 'Category added. Select it in the transaction form.');
  }

  function handleExport() {
    const header = CSV_HEADER;
    const rows = filtered.map(t => [
      t.id, t.name, accountName(t.account_id), categoryName(t.category_id), t.occurred_on,
      minorAsRupees(t.kind === 'expense' ? -BigInt(t.amount_minor) : BigInt(t.amount_minor)), t.status, customerName(t.customer_id)
    ].map((value, index) => csvCell(value, index === 5)).join(','));
    downloadCsv('FinSight-Transactions.csv',[header.join(','),...rows]);
  }

  async function readImport(event) {
    const file=event.target.files?.[0];
    setImportPreview(null);
    setMessage(null);
    if(!file) return;
    if(file.size>CSV_MAX_BYTES){setMessage({text:'CSV must be no larger than 1 MB.',error:true});return;}
    setPreparing(true);
    try {
      const preview=await prepareImport(await file.text(),data,session.user.id);
      setImportPreview(preview);
    } catch(error) {
      setMessage({text:error.message || 'Could not read CSV.',error:true});
    } finally {
      setPreparing(false);
    }
  }

  function submitImport(event) {
    event.preventDefault();
    if(!importPreview?.records.length) return;
    const count=importPreview.records.length;
    mutate(()=>createRecord('transactions',importPreview.records,session.user.id),
      ()=>{setImportPreview(null);setImportOpen(false);}, `${count} transaction${count===1?'':'s'} imported.`);
  }

  return (
    <div className="transactions-page">
      <div className="transactions-heading management-heading">
        <div><h1>Transactions</h1><p>Track and manage your financial transactions.</p></div>
        <div className="management-actions">
          <button className="management-button" onClick={handleExport} disabled={!filtered.length || busy || preparing}><Download size={16}/> Export CSV</button>
          <button className="management-button" disabled={busy || preparing} onClick={() => { setImportOpen(false); setMessage(null); setCategoryForm({ name:'', kind:form?.kind || 'expense' }); }}>Add category</button>
          <button className="management-button" disabled={busy || preparing || !accounts.length} onClick={()=>{setForm(null);setCategoryForm(null);setMessage(null);setImportPreview(null);setImportOpen(true);}}><Upload size={16}/> Import CSV</button>
          <button className="management-button primary" disabled={busy || preparing || !accounts.length} onClick={() => openTransaction()}><Plus size={16}/> Add transaction</button>
        </div>
      </div>
      {message && <p role={message.error ? 'alert' : 'status'} className={'management-message' + (message.error ? ' error' : '')}>{message.text}</p>}
      {!accounts.length && <p className="management-message">Create an account in My Wallet before recording transactions.</p>}
      {importOpen && <form className="management-form" onSubmit={submitImport}>
        <h2>Import transactions</h2>
        <p>Download the template and replace its example row. Use exact existing account, category and optional customer names. Negative INR amounts are expenses; positive amounts are income. Dates use YYYY-MM-DD. Maximum {CSV_LIMIT} rows or 1 MB. Leave Transaction ID blank for new records, or use a UUID to identify intentional repeat entries. Existing identical transactions are skipped, conflicting IDs or invalid rows reject the entire upload. No payments are made.</p>
        <div className="management-actions"><button type="button" className="management-button" onClick={downloadTemplate}>Download template</button></div>
        <div className="management-grid" style={{marginTop:14}}>
          <label className="management-field">CSV file<input type="file" accept=".csv,text/csv" disabled={busy || preparing} onChange={readImport}/></label>
        </div>
        {preparing && <p role="status">Validating CSV…</p>}
        {importPreview && <div><p role="status"><strong>{importPreview.records.length}</strong> new records; <strong>{importPreview.skipped.length}</strong> existing records skipped. Nothing has been saved yet.</p>
          {importPreview.records.length>0 && <div className="transaction-table-panel" style={{padding:12,marginBottom:14}}>
            <table><thead><tr><th>Name</th><th>Date</th><th>Amount</th><th>Status</th></tr></thead><tbody>
              {importPreview.records.slice(0,5).map(t=><tr key={t.id}><td>{t.name}</td><td>{formatDate(t.occurred_on)}</td><td>{t.kind==='expense'?'−':'+'}{formatRupees(t.amount_minor)}</td><td>{t.status}</td></tr>)}
            </tbody></table>
            {importPreview.records.length>5 && <p>First 5 of {importPreview.records.length} new records shown.</p>}
          </div>}
        </div>}
        <div className="management-actions"><button className="management-button primary" disabled={busy || preparing || !importPreview?.records.length}>{busy?'Importing…':'Confirm import'}</button><button type="button" className="management-button" disabled={busy || preparing} onClick={()=>{setImportOpen(false);setImportPreview(null);}}>Cancel</button></div>
      </form>}
      {categoryForm && <form className="management-form" onSubmit={submitCategory}>
        <h2>New category</h2>
        <div className="management-grid">
          <label className="management-field">Name<input value={categoryForm.name} required maxLength={80} onChange={e => setCategoryForm({...categoryForm, name: e.target.value})}/></label>
          <label className="management-field">Type<select aria-label="Type" value={categoryForm.kind} onChange={e => setCategoryForm({...categoryForm, kind:e.target.value})}><option value="expense">Expense</option><option value="income">Income</option></select></label>
        </div>
        <div className="management-actions"><button className="management-button primary" disabled={busy}>Save category</button><button type="button" className="management-button" disabled={busy} onClick={() => setCategoryForm(null)}>Cancel</button></div>
      </form>}
      {form && <form className="management-form" onSubmit={submit}>
        <h2>{form.id ? 'Edit transaction' : 'New transaction'}</h2>
        <div className="management-grid">
          <label className="management-field">Name<input value={form.name} required maxLength={160} disabled={busy} onChange={e => change('name', e.target.value)}/></label>
          <label className="management-field">Type<select aria-label="Type" value={form.kind} disabled={busy} onChange={e => change('kind',e.target.value)}><option value="expense">Expense</option><option value="income">Income</option></select></label>
          <label className="management-field">Account<select aria-label="Account" value={form.account_id} required disabled={busy} onChange={e => change('account_id',e.target.value)}><option value="">Choose an account</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <label className="management-field">Category<select aria-label="Category" required disabled={busy} value={form.category_id} onChange={e => change('category_id',e.target.value)}><option value="">Choose a category</option>{categories.filter(c=>c.kind===form.kind).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="management-field">Amount (₹)<input required inputMode="decimal" value={form.amount} disabled={busy} onChange={e => change('amount', e.target.value)} placeholder="0.00"/></label>
          <label className="management-field">Date<input required type="date" value={form.occurred_on} disabled={busy} onChange={e => change('occurred_on',e.target.value)}/></label>
          <label className="management-field">Status<select aria-label="Status" value={form.status} disabled={busy} onChange={e => change('status',e.target.value)}>{['Completed','Pending','Cancelled'].map(s=><option key={s}>{s}</option>)}</select></label>
          <label className="management-field">Customer (optional)<select aria-label="Customer (optional)" value={form.customer_id} disabled={busy} onChange={e => change('customer_id',e.target.value)}><option value="">None</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        </div>
        {!categories.some(c => c.kind === form.kind) && <p>Create an {form.kind} category first using the Add category button.</p>}
        <div className="management-actions"><button className="management-button primary" disabled={busy}>{busy ? 'Saving…':'Save transaction'}</button><button type="button" className="management-button" disabled={busy} onClick={()=>setForm(null)}>Cancel</button></div>
      </form>}
      <div className="transaction-stats">
        {[['Total Transactions',transactions.length],['Completed',transactions.filter(t=>t.status==='Completed').length],['Pending',transactions.filter(t=>t.status==='Pending').length]].map(([label,count])=><div className="transaction-stat" key={label}><span>{label}</span><h2>{count.toLocaleString('en-IN')}</h2></div>)}
      </div>
      <div className="transaction-table-panel">
        <h2>Transactions</h2>
        <div className="management-filters">
          <div className="transaction-search"><Search size={18}/><input aria-label="Search transactions" placeholder="Search transactions..." value={searchTerm} onChange={e=>setSearchTerm(e.target.value)}/></div>
          <select aria-label="Filter transaction status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="">All statuses</option>{['Completed','Pending','Cancelled'].map(s=><option key={s}>{s}</option>)}</select>
          <select aria-label="Filter transaction type" value={kindFilter} onChange={e=>setKindFilter(e.target.value)}><option value="">All types</option><option value="income">Income</option><option value="expense">Expense</option></select>
        </div>
        <table>
          <thead><tr>{['Transaction','Category','Date','Amount','Status','Actions'].map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{filtered.length ? filtered.map(t=><tr key={t.id}>
            <td><strong>{t.name}</strong><small>{accountName(t.account_id)}</small>{t.customer_id && <small>{customerName(t.customer_id)}</small>}</td>
            <td>{categoryName(t.category_id)}</td><td>{formatDate(t.occurred_on)}</td>
            <td className={t.kind==='income'?'income-amount':'expense-amount'}>{t.kind==='income'?<ArrowDownLeft size={15}/>:<ArrowUpRight size={15}/>} {t.kind==='income'?'+':'−'}{formatRupees(t.amount_minor)}</td>
            <td><span className={'transaction-status '+t.status.toLowerCase()}>{t.status}</span></td>
            <td><div className="management-row-actions"><button className="management-button" disabled={busy} onClick={()=>openTransaction(t)}>Edit</button><button className="management-button danger" disabled={busy} onClick={()=>{if(window.confirm('Delete this transaction? Account totals will be recalculated.')) mutate(()=>deleteRecord('transactions',t.id,session.user.id),()=>setForm(null),'Transaction deleted.');}}>Delete</button></div></td>
          </tr>):<tr><td className="management-empty" colSpan="6">{transactions.length?'No matching transactions.':'No transactions yet.'}</td></tr>}</tbody>
        </table>
      </div>
    </div>
  );
}

export default Transactions;
