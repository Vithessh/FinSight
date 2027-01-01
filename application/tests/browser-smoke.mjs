import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const base='http://127.0.0.1:4317';
const origin='https://finsight-ui-fixture.invalid';
const key='sb_publishable_local_fixture_only';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4317','--strictPort'], {
  env:{...process.env,VITE_SUPABASE_URL:origin,VITE_SUPABASE_PUBLISHABLE_KEY:key},stdio:'pipe',
});
server.stdout.on('data', b=>process.stdout.write(b));
server.stderr.on('data', b=>process.stderr.write(b));
let browser;
const A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const users = {A:{id:A,email:'alice@example.test'},B:{id:B,email:'bob@example.test'}};
const tables = Object.fromEntries(['profiles','preferences','accounts','categories','customers','transactions'].map(t=>[t,[]]));
const today=new Date().toISOString().slice(0,10);
const b64=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
function makeSession(user){
  const now=Math.floor(Date.now()/1000);
  const u={...user,aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()};
  return {access_token:b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:u.id,exp:now+3600,iat:now,aud:'authenticated',role:'authenticated',email:u.email})+'.fixture-signature',token_type:'bearer',expires_in:3600,expires_at:now+3600,refresh_token:'fixture-refresh-'+u.id,user:u};
}
const sessionA=makeSession(users.A),sessionB=makeSession(users.B);
const authMap=new Map([[sessionA.access_token,A],[sessionB.access_token,B]]);
let count=0;
const check=async(name,fn)=>{await fn();console.log('PASS',name);count++;};
const responseHeaders={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-expose-headers':'content-range','access-control-allow-methods':'GET, POST, PATCH, DELETE, OPTIONS','content-type':'application/json'};
function json(route,data,status=200){return route.fulfill({status,headers:responseHeaders,body:JSON.stringify(data)});}
function fail(route,message,code='42501',status=403){return json(route,{message,code,details:null,hint:null},status);}
function balances(uid){
  return tables.accounts.filter(a=>a.user_id===uid).map(a=>{
    const tx=tables.transactions.filter(t=>t.user_id===uid&&t.account_id===a.id);
    const balance=a.opening_balance_minor+tx.filter(t=>t.status==='Completed').reduce((n,t)=>n+(t.kind==='income'?1:-1)*t.amount_minor,0);
    const reserved=tx.filter(t=>t.status==='Pending'&&t.kind==='expense').reduce((n,t)=>n+t.amount_minor,0);
    return {...a,balance_minor:balance,reserved_minor:reserved};
  });
}
function add(table,uid,row){const rec={id:randomUUID(),...row,user_id:uid};tables[table].push(rec);return rec;}
async function routeFixture(route){
  const req=route.request(),url=new URL(req.url()),method=req.method(),path=url.pathname;
  const headers=req.headers();
  const uid=authMap.get(headers.authorization?.replace('Bearer ',''));
  if(method==='OPTIONS')return route.fulfill({status:204,headers:responseHeaders});
  if(path==='/auth/v1/token'){
    const body=req.postDataJSON();
    if(body.email===users.A.email)return json(route,sessionA);
    if(body.email===users.B.email)return json(route,sessionB);
    return fail(route,'Invalid login credentials','invalid_credentials',400);
  }
  if(path==='/auth/v1/logout')return route.fulfill({status:204,headers:responseHeaders});
  if(path==='/auth/v1/recover')return json(route,{});
  if(path==='/auth/v1/signup')return json(route,{user:sessionA.user,session:null});
  if(path==='/auth/v1/user')return json(route,uid===A?sessionA.user:sessionB.user);
  if(!uid)return fail(route,'Not authenticated');
  if(path==='/rest/v1/rpc/seed_demo_data'){
    if(tables.accounts.some(a=>a.user_id===uid))return fail(route,'Sample data is available only for an empty workspace','P0001',400);
    const a=add('accounts',uid,{name:'Demo fixture account',kind:'primary',last_four:null,opening_balance_minor:100000});
    const c=add('categories',uid,{name:'Salary',kind:'income'});
    add('categories',uid,{name:'Food',kind:'expense'});
    add('transactions',uid,{account_id:a.id,category_id:c.id,customer_id:null,name:'Fixture salary',kind:'income',amount_minor:50000,occurred_on:today,status:'Completed'});
    return json(route,null);
  }
  const table=path.split('/').at(-1);
  if(!(table in tables)&&table!=='account_balances')return fail(route,'Unknown fixture resource','PGRST116',404);
  let matches=(table==='account_balances'?balances(uid):tables[table]).filter(x=>x.user_id===uid);
  for(const field of ['id','user_id']){
    const v=url.searchParams.get(field);
    if(v?.startsWith('eq.'))matches=matches.filter(x=>x[field]===v.slice(3));
  }
  if(method==='GET'){
    let result=matches;
    if(url.searchParams.has('offset')) result=result.slice(Number(url.searchParams.get('offset')||0));
    if(url.searchParams.has('limit')) result=result.slice(0,Number(url.searchParams.get('limit')));
    if(headers.accept?.includes('vnd.pgrst.object'))return result.length===1?json(route,result[0]):result.length===0?json(route,null):fail(route,'multiple rows','PGRST116',406);
    return json(route,result);
  }
  const body=method==='DELETE'?null:req.postDataJSON();
  let result;
  if(method==='POST'){
    const arr=Array.isArray(body)?body:[body];
    assert.ok(arr.every(r=>r.user_id===uid),'all inserts scoped to signed-in owner');
    result=arr.map(r=>{
      if((table==='profiles'||table==='preferences')&&tables[table].some(x=>x.user_id===uid)){
        const x=tables[table].find(x=>x.user_id===uid);Object.assign(x,r);return x;
      }
      return add(table,uid,r);
    });
  } else if(method==='PATCH'){
    assert.ok(matches.length===1);Object.assign(matches[0],body);result=matches;
  } else if(method==='DELETE'){
    assert.ok(matches.length===1);tables[table]=tables[table].filter(x=>x!==matches[0]);result=matches;
  } else return fail(route,'Unsupported method', 'PGRST116',405);
  return json(route,headers.accept?.includes('vnd.pgrst.object')?result[0]:result,method==='POST'?201:200);
}
try{
  for(let i=0;i<60;i++){try{if((await fetch(base)).ok)break;}catch{}await delay(250);if(i===59)throw Error('Vite failed to start');}
  browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
  await context.route(origin+'/**',routeFixture);
  const page=await context.newPage();
  const pageErrors=[];page.on('pageerror',error=>pageErrors.push(error.message));
  page.on('dialog',dialog=>dialog.accept());
  page.setDefaultTimeout(12000);
  const nav=async label=>page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:label,exact:true}).click();
  const waitText=async text=>page.getByText(text,{exact:true}).first().waitFor({state:'visible'});
  const signIn=async email=>{await page.getByLabel('Email address').fill(email);await page.getByLabel('Password',{exact:true}).fill('local-fixture-password');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByRole('heading',{name:'Overview',exact:true}).waitFor();};
  await page.goto(base);
  await check('anonymous page gates all financial screens',async()=>{await page.getByRole('heading',{name:'Welcome back'}).waitFor();assert.equal(await page.getByRole('navigation').count(),0);});
  await check('sign-in and explicit seed with real SDK request contract',async()=>{await signIn(users.A.email);await page.getByRole('button',{name:'Load sample data'}).click();await waitText('Fixture salary');});
  await check('account create and balance view',async()=>{await nav('Wallet');await page.getByRole('button',{name:'Add account'}).click();await page.getByLabel('Account name').fill('Travel fund');await page.getByLabel('Opening balance (₹)').fill('2000.25');await page.getByRole('button',{name:'Save account'}).click();await page.getByText('Travel fund · Available balance').waitFor();assert.equal(tables.accounts.find(a=>a.name==='Travel fund').opening_balance_minor,200025);});
  await check('transaction create, edit, filter and export',async()=>{
    await nav('Transactions');await page.getByRole('button',{name:'Add transaction'}).click();
    await page.getByLabel('Name',{exact:true}).fill('Train fare');await page.getByLabel('Type',{exact:true}).selectOption('expense');
    await page.getByLabel('Account',{exact:true}).selectOption({label:'Travel fund'});await page.getByLabel('Category',{exact:true}).selectOption({label:'Food'});
    await page.getByLabel('Amount (₹)').fill('125.50');await page.getByRole('button',{name:'Save transaction'}).click();
    await waitText('Train fare');let tx=tables.transactions.find(t=>t.name==='Train fare');assert.equal(tx.amount_minor,12550);
    await page.getByLabel('Search transactions').fill('Train fare');await page.getByRole('row').filter({hasText:'Train fare'}).getByRole('button',{name:'Edit'}).click();await page.getByLabel('Amount (₹)').fill('130.01');await page.getByRole('button',{name:'Save transaction'}).click();
    await waitText('Transaction updated.');assert.equal(tx.amount_minor,13001);
    const download=page.waitForEvent('download');await page.getByRole('button',{name:'Export'}).click();assert.equal((await download).suggestedFilename(),'FinSight-Transactions.csv');
  });
  await check('CSV import previews, inserts atomically and skips identical repeat',async()=>{
    await page.getByLabel('Search transactions').fill('');
    const payload={name:'demo.csv',mimeType:'text/csv',buffer:Buffer.from('Transaction ID,Transaction,Account,Category,Date,Amount (INR),Status,Customer\n,Imported fare,Travel fund,Food,'+today+',-2.55,Completed,')};
    await page.getByRole('button',{name:'Import CSV'}).click();
    await page.getByLabel('CSV file').setInputFiles(payload);
    await page.getByText('1 new records; 0 existing records skipped.',{exact:false}).waitFor();
    await page.getByRole('button',{name:'Confirm import'}).click();
    await waitText('Imported fare');
    assert.equal(tables.transactions.filter(t=>t.name==='Imported fare').length,1);
    await page.getByRole('button',{name:'Import CSV'}).click();
    await page.getByLabel('CSV file').setInputFiles(payload);
    await page.getByText('0 new records; 1 existing records skipped.',{exact:false}).waitFor();
  });
  await check('analytics period filter renders',async()=>{await nav('Analytics');await page.getByRole('heading',{name:'Financial Analytics'}).waitFor();await page.locator('select').first().selectOption('6');assert.equal(await page.getByRole('heading',{name:'Financial Analytics'}).count(),1);});
  await check('customer create and search',async()=>{await nav('Customers');await page.getByRole('button',{name:'Add customer'}).click();await page.getByLabel('Full name',{exact:true}).fill('Demo client');await page.getByRole('button',{name:'Save customer'}).click();await waitText('Demo client');await page.getByLabel('Search customers').fill('Demo client');assert.equal(tables.customers.filter(c=>c.name==='Demo client').length,1);});
  await check('profile/preferences persist through refresh',async()=>{await nav('Settings');await page.getByLabel('Full Name').fill('Alice Demo');await page.getByLabel('Timezone Preference').selectOption('UTC');await page.getByRole('button',{name:'Save Changes'}).click();await waitText('Settings saved to your account.');await page.reload();await page.getByRole('heading',{name:'Overview',exact:true}).waitFor();await nav('Settings');assert.equal(await page.getByLabel('Full Name').inputValue(),'Alice Demo');assert.equal(await page.getByLabel('Timezone Preference').inputValue(),'UTC');});
  await check('logout and second account shows no previous records',async()=>{await page.getByRole('button',{name:'Sign out'}).click();await page.getByRole('heading',{name:'Welcome back'}).waitFor();await signIn(users.B.email);await page.getByRole('button',{name:'Load sample data'}).waitFor();assert.equal(await page.getByText('Fixture salary',{exact:true}).count(),0);await nav('Transactions');await waitText('No transactions yet.');});
  await check('mobile navigation and layout',async()=>{await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Open navigation'}).click();await nav('Wallet');await page.getByRole('heading',{name:'My Wallet'}).waitFor();});
  assert.deepEqual(pageErrors,[],'No unhandled browser errors');
  console.log(count+' mocked-API browser checks passed. Real hosted auth/network is separate.');
} finally{await browser?.close();server.kill('SIGTERM');}
