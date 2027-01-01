import { createClient } from '@supabase/supabase-js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const env=process.env;
const url=env.VITE_SUPABASE_URL, key=env.VITE_SUPABASE_PUBLISHABLE_KEY;
const pairs=['A','B'].map(letter=>({email:env['FINSIGHT_QA_'+letter+'_EMAIL'],password:env['FINSIGHT_QA_'+letter+'_PASSWORD']}));
if(!url||!key?.startsWith('sb_publishable_')||pairs.some(a=>!a.email||!a.password)||pairs[0].email===pairs[1].email) throw Error('Set project URL, publishable key and two distinct disposable QA account credentials in environment. Never use real user accounts.');
const makeClient=()=>createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const clients=pairs.map(makeClient), anon=makeClient();
const tables=['profiles','preferences','accounts','categories','customers','transactions','account_balances'];
const ids=[], cleanup=[];
const run=async(promise)=>{const r=await promise;if(r.error)throw Error(r.error.code+': '+r.error.message);return r.data;};
let checks=0;
async function check(name,fn){await fn();console.log('PASS',name);checks++;}
async function insert(client,table,values){const row=await run(client.from(table).insert(values).select().single());cleanup.push({client,table,id:row.id||row.user_id,pk:row.id?'id':'user_id'});return row;}
try{
  await check('public key valid and live anonymous table grants deny all financial data',async()=>{for(const table of tables){const r=await anon.from(table).select('user_id').limit(1);assert.equal(r.error?.code,'42501',table);}});
  await check('two independent confirmed logins and empty test workspaces',async()=>{
    for(let i=0;i<2;i++){
      const r=await run(clients[i].auth.signInWithPassword(pairs[i]));
      ids.push(r.user.id);
      assert.ok(r.session);
      for(const t of tables)assert.equal((await run(clients[i].from(t).select('user_id').limit(1))).length,0,'Refusing to modify nonempty QA workspace: '+t);
    }
    assert.notEqual(ids[0],ids[1]);
  });
  const [a,b]=clients,[uidA,uidB]=ids;
  const marker='FinSight QA '+randomUUID().slice(0,8);
  let account,category,expense,customer,tx,otherAccount,otherCategory;
  await check('authenticated writes and exact decimal amounts',async()=>{
    await insert(a,'profiles',{full_name:marker});
    await insert(a,'preferences',{timezone:'UTC'});
    account=await insert(a,'accounts',{name:marker,opening_balance_minor:10000});
    category=await insert(a,'categories',{name:marker+' income',kind:'income'});
    expense=await insert(a,'categories',{name:marker+' expense',kind:'expense'});
    customer=await insert(a,'customers',{name:marker,email:'qa@example.test'});
    tx=await insert(a,'transactions',{account_id:account.id,category_id:category.id,customer_id:customer.id,name:marker,kind:'income',amount_minor:12345,occurred_on:'2027-01-01',status:'Completed'});
    assert.equal(tx.user_id,uidA); assert.equal(Number(tx.amount_minor),12345);
    await insert(a,'transactions',{account_id:account.id,category_id:expense.id,name:marker+' pending',kind:'expense',amount_minor:500,occurred_on:'2027-01-01',status:'Pending'});
    const ledger=await run(a.from('account_balances').select('*').eq('id',account.id).single());
    assert.equal(Number(ledger.balance_minor),22345); assert.equal(Number(ledger.reserved_minor),500);
  });
  await check('second account sees zero rows from first account on all tables',async()=>{
    for(const t of tables)assert.equal((await run(b.from(t).select('user_id').eq('user_id',uidA).limit(1))).length,0,t);
    const update=await run(b.from('transactions').update({name:'Blocked update'}).eq('id',tx.id).select('id'));assert.equal(update.length,0);
    const deletion=await run(b.from('transactions').delete().eq('id',tx.id).select('id'));assert.equal(deletion.length,0);
    assert.equal((await b.from('accounts').insert({user_id:uidA,name:'Blocked spoof'})).error?.code,'42501');
  });
  await check('cross-user references rejected by actual Postgres constraints',async()=>{
    otherAccount=await insert(b,'accounts',{name:marker+' other'});
    otherCategory=await insert(b,'categories',{name:marker+' other income',kind:'income'});
    const body={account_id:otherAccount.id,category_id:otherCategory.id,kind:'income',name:'Blocked ref',amount_minor:100,occurred_on:'2027-01-01'};
    for(const fields of [{account_id:account.id},{category_id:category.id},{customer_id:customer.id}]){
      const res=await b.from('transactions').insert({...body,...fields});assert.equal(res.error?.code,'23503');
    }
    assert.equal((await b.from('accounts').update({user_id:uidA}).eq('id',otherAccount.id)).error?.code,'42501');
    assert.equal((await run(a.from('accounts').select('id').eq('user_id',uidB))).length,0);
  });
  await check('transaction edit adjusts wallet and invalid amounts are rejected',async()=>{
    await run(a.from('transactions').update({amount_minor:20000}).eq('id',tx.id));
    const row=await run(a.from('account_balances').select('*').eq('id',account.id).single());assert.equal(Number(row.balance_minor),30000);
    assert.equal((await a.from('transactions').update({amount_minor:0}).eq('id',tx.id)).error?.code,'23514');
    assert.equal((await a.from('accounts').delete().eq('id',account.id)).error?.code,'23503');
  });
  console.log(checks+' live API checks passed.');
} finally{
  let cleanupFailed=false;
  // Delete only records created by this script; keep user accounts for dashboard/admin cleanup.
  for(const row of cleanup.reverse()){
    const r=await row.client.from(row.table).delete().eq(row.pk,row.id).select(row.pk);
    if(r.error||r.data.length!==1){cleanupFailed=true;console.error('Cleanup needs review:',row.table,row.id);}
  }
  for(const client of clients)await client.auth.signOut();
  if(cleanupFailed)process.exitCode=1;
}
