import { parseRupees, csvCell } from './management.js';

export const CSV_HEADER = ['Transaction ID','Transaction','Account','Category','Date','Amount (INR)','Status','Customer'];
export const CSV_LIMIT = 250;
export const CSV_MAX_BYTES = 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fields = ['name','account_id','category_id','customer_id','kind','amount_minor','occurred_on','status'];

export function parseCsv(text) {
  const source = String(text).replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], cell = '', quoted = false, closed = false;
  function endCell() { row.push(cell); cell = ''; closed = false; }
  function endRow() { endCell(); if (row.some(value => value.trim() !== '')) rows.push(row); row = []; }
  for(let i=0; i<source.length; i++){
    const ch=source[i];
    if(quoted){
      if(ch==='"'){
        if(source[i+1]==='"'){cell+='"';i++;}
        else {quoted=false;closed=true;}
      } else cell+=ch;
      continue;
    }
    if(ch===','){endCell();continue;}
    if(ch==='\r' || ch==='\n'){if(ch==='\r' && source[i+1]==='\n') i++;endRow();continue;}
    if(closed) throw new Error('Invalid CSV: unexpected text after a closing quote.');
    if(ch==='"'){
      if(cell) throw new Error('Invalid CSV: unexpected quote in an unquoted field.');
      quoted=true;
    } else cell+=ch;
  }
  if(quoted) throw new Error('Invalid CSV: missing closing quote.');
  if(cell || row.length || closed) endRow();
  return rows;
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0,10) === value;
}

function findUnique(rows, name, label) {
  const matches = rows.filter(item => item.name.toLowerCase() === name.toLowerCase());
  if(matches.length!==1) throw new Error(matches.length ? `${label} "${name}" is ambiguous; rename duplicate records first.` : `${label} "${name}" does not exist. Create it first.`);
  return matches[0].id;
}

function fingerprint(values) {
  return JSON.stringify(fields.map(field => field === 'amount_minor' ? Number(values[field]) : (values[field] ?? null)));
}

async function deterministicId(ownerId, values) {
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([ownerId, fingerprint(values)]))));
  digest[6] = (digest[6] & 0x0f) | 0x80; // Custom UUID v8 deterministic namespace.
  digest[8] = (digest[8] & 0x3f) | 0x80;
  const hex = [...digest.slice(0,16)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}

/** Validate every row before any database call. Existing identical IDs are skipped; collisions are errors. */
export async function prepareImport(text, data, ownerId) {
  if (!ownerId) throw new Error('Sign in before importing.');
  if(new TextEncoder().encode(text).length > CSV_MAX_BYTES) throw new Error('CSV must be no larger than 1 MB.');
  const rows = parseCsv(text);
  const header=rows.shift();
  if(!header || header.length!==CSV_HEADER.length || !CSV_HEADER.every((name,i)=>header[i].trim()===name)) throw new Error('CSV headers must match the provided template.');
  if(!rows.length || rows.length>CSV_LIMIT) throw new Error(`CSV must contain 1–${CSV_LIMIT} records.`);
  const knownById=new Map(data.transactions.map(t=>[t.id.toLowerCase(),t]));
  const knownFingerprints=new Set(data.transactions.map(fingerprint));
  const seenIds=new Set(), seenFingerprints=new Set(), records=[], skipped=[];
  for(let i=0;i<rows.length;i++){
    try {
      if(rows[i].length!==CSV_HEADER.length) throw new Error('Incorrect column count.');
      const [idText,name,account,category,date,amount,status,customer]=rows[i].map(v=>v.trim());
      if(idText && !UUID.test(idText)) throw new Error('Transaction ID must be a UUID or blank.');
      if(!name || name.length>160) throw new Error('Transaction name must contain 1–160 characters.');
      if(!validDate(date)) throw new Error('Date must be a valid YYYY-MM-DD date.');
      if(!['Completed','Pending','Cancelled'].includes(status)) throw new Error('Status must be Completed, Pending or Cancelled.');
      const signed=parseRupees(amount,{allowNegative:true});
      const kind=signed<0?'expense':'income';
      const values={
        name,account_id:findUnique(data.accounts,account,'Account'),
        category_id:findUnique(data.categories.filter(c=>c.kind===kind),category,'Category'),
        customer_id:customer?findUnique(data.customers,customer,'Customer'):null,
        kind,amount_minor:Math.abs(signed),occurred_on:date,status
      };
      const key=fingerprint(values);
      const id=idText.toLowerCase() || await deterministicId(ownerId,values);
      if(seenIds.has(id)) throw new Error('Duplicate transaction ID or identical blank-ID record in this CSV.');
      if(!idText && seenFingerprints.has(key)) throw new Error('Identical transaction already appears in this CSV; supply distinct IDs for intentional duplicates.');
      seenIds.add(id);seenFingerprints.add(key);
      const existing=knownById.get(id);
      if(existing){
        if(fingerprint(existing)!==key) throw new Error('Transaction ID already exists with different values; no rows imported.');
        skipped.push({row:i+2,reason:'Existing identical transaction'});
      } else if(!idText && knownFingerprints.has(key)){
        skipped.push({row:i+2,reason:'Existing identical transaction'});
      } else records.push({...values,id});
    }catch(error){throw new Error(`Row ${i+2}: ${error.message}`, {cause:error});}
  }
  return {records,skipped};
}

export function downloadCsv(filename, lines) {
  const blob=new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;link.download=filename;
  document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function downloadTemplate() {
  downloadCsv('FinSight-Import-Template.csv',[CSV_HEADER.join(','),['','Example expense','Your account name','Your expense category','2027-01-01','-10.50','Completed',''].map((value,i)=>csvCell(value,i===5)).join(',')]);
}
