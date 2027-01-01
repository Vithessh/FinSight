// Real hosted smoke for fresh, disposable QA users. No secret keys or real data.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { createClient } from '@supabase/supabase-js';
const env=process.env;
const url=env.VITE_SUPABASE_URL,key=env.VITE_SUPABASE_PUBLISHABLE_KEY;
const pairs=['A','B'].map(suffix=>({email:env['FINSIGHT_QA_'+suffix+'_EMAIL'],password:env['FINSIGHT_QA_'+suffix+'_PASSWORD']}));
if(!url||!key?.startsWith('sb_publishable_')||pairs.some(p=>!p.email||!p.password)||pairs[0].email===pairs[1].email)throw Error('Set environment for two confirmed disposable QA users.');
const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
let browser,server,uid,seeded=false;
const base='http://127.0.0.1:4318';
const tables=['transactions','customers','categories','accounts','profiles','preferences'];
try{
  const login=await client.auth.signInWithPassword(pairs[0]);if(login.error) throw login.error;uid=login.data.user.id;
  for(const t of tables){const r=await client.from(t).select('user_id').limit(1);if(r.error||r.data.length)throw Error('Require empty QA workspace: '+t);}
  server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4318','--strictPort'],{env,stdio:'pipe'});server.stdout.on('data',b=>process.stdout.write(b));server.stderr.on('data',b=>process.stderr.write(b));
  for(let i=0;i<80;i++){try{if((await fetch(base)).ok)break;}catch{}await delay(200);if(i===79)throw Error('Vite failed to start');}
  browser=await chromium.launch({headless:true,executablePath:env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined,proxy:env.HTTPS_PROXY?{server:env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}:undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  page.on('requestfailed',r=>{if(r.url().startsWith(url)) console.log('Hosted request failed:',new URL(r.url()).pathname,r.failure()?.errorText);});
  if(env.FINSIGHT_QA_NODE_NETWORK_BRIDGE==='1'){
    console.log('QA network bridge enabled: Chromium requests use Node HTTPS transport and real hosted responses (no mocked database).');
    await page.route(url+'/**',async route=>{
      const req=route.request(), target=new URL(req.url());
      if(target.origin!==new URL(url).origin) return route.abort();
      const headers=new Headers(req.headers());
      for(const name of ['host','connection','content-length','accept-encoding'])headers.delete(name);
      const reply=await fetch(target,{method:req.method(),headers,body:['GET','HEAD','OPTIONS'].includes(req.method())?undefined:req.postDataBuffer(),redirect:'error'});
      const responseHeaders=Object.fromEntries(reply.headers);
      delete responseHeaders['content-encoding'];delete responseHeaders['content-length'];delete responseHeaders['transfer-encoding'];
      await route.fulfill({status:reply.status,headers:responseHeaders,body:Buffer.from(await reply.arrayBuffer())});
    });
  }

  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(30000);
  const nav=async label=>page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:label,exact:true}).click();
  const signIn=async ({email,password})=>{await page.getByRole('heading',{name:'Welcome back'}).waitFor();await page.getByLabel('Email address').fill(email);await page.getByLabel('Password',{exact:true}).fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).click();try{await page.getByRole('heading',{name:'Overview',exact:true}).waitFor({timeout:15000});}catch(error){console.log('Sign-in UI status:',await page.getByRole('alert').allTextContents());throw error;}};
  await page.goto(base);await signIn(pairs[0]);console.log('PASS real browser login');
  // Seed only after a verified empty test workspace. Always try to clean up once the command is sent.
  await page.getByRole('button',{name:'Load sample data'}).waitFor();seeded=true;
  await page.getByRole('button',{name:'Load sample data'}).click();await page.getByRole('button',{name:'Load sample data'}).waitFor({state:'hidden'});
  await nav('Transactions');await page.getByRole('heading',{name:'Transactions',exact:true}).first().waitFor();await page.getByText('Demo pending bill',{exact:true}).waitFor();
  assert.equal((await client.from('transactions').select('id')).data.length,49);console.log('PASS real SDK RPC seeded 49 transactions and UI read them');
  await page.getByRole('button',{name:'Add transaction'}).click();await page.getByLabel('Name',{exact:true}).fill('QA browser expense');
  await page.getByLabel('Type',{exact:true}).selectOption('expense');await page.getByLabel('Account',{exact:true}).selectOption({label:'Demo primary'});
  await page.getByLabel('Category',{exact:true}).selectOption({label:'Food'});await page.getByLabel('Amount (₹)').fill('25.50');await page.getByRole('button',{name:'Save transaction'}).click();
  await page.getByText('QA browser expense',{exact:true}).waitFor();
  const row=await client.from('transactions').select('amount_minor').eq('name','QA browser expense').single();assert.equal(Number(row.data.amount_minor),2550);console.log('PASS real UI insert persisted exact paise');
  await page.getByRole('row').filter({hasText:'QA browser expense'}).getByRole('button',{name:'Delete'}).click();await page.getByText('Transaction deleted.',{exact:true}).waitFor();
  assert.equal((await client.from('transactions').select('id').eq('name','QA browser expense')).data.length,0);console.log('PASS real UI delete persisted');
  await page.getByRole('button',{name:'Sign out'}).click();await signIn(pairs[1]);await page.getByRole('button',{name:'Load sample data'}).waitFor();await nav('Transactions');await page.getByText('No transactions yet.',{exact:true}).waitFor();await page.getByRole('button',{name:'Sign out'}).click();console.log('PASS real account switch isolates demo data');
  assert.deepEqual(errors,[]);console.log('5 live hosted browser checks passed.');
}finally{
  await browser?.close();server?.kill('SIGTERM');
  if(seeded&&uid){for(const table of tables){const r=await client.from(table).delete().eq('user_id',uid);if(r.error){console.error('Cleanup needs review:',table,r.error.code);process.exitCode=1;}}}
  await client.auth.signOut();
}
