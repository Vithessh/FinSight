import { readFileSync } from 'node:fs';
import { readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const a = '10000000-0000-4000-8000-000000000001';
const b = '10000000-0000-4000-8000-000000000002';
const cat = '20000000-0000-4000-8000-000000000001';
const expense = '20000000-0000-4000-8000-000000000002';
const bc = '20000000-0000-4000-8000-000000000003';
const cust = '30000000-0000-4000-8000-000000000001';
const t = '40000000-0000-4000-8000-000000000001';
const migrationDir = new URL('../migrations/', import.meta.url);
let count = 0;
async function test(name, run) { await run(); count++; console.log('PASS', name); }
async function as(uid, role='authenticated') {
  await db.exec("reset role; set role "+role+"; select set_config('request.jwt.claim.sub','"+(uid||'')+"',false)");
}
const rows = async (sql, params=[]) => (await db.query(sql, params)).rows;
const scalar = async (sql, params=[]) => Object.values((await rows(sql,params))[0])[0];
async function rejects(sql, params=[]) { await assert.rejects(db.query(sql,params)); }
try {
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    insert into auth.users values ('${A}'),('${B}'),('${C}');
  `);
  for(const filename of readdirSync(migrationDir).filter(f=>f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(new URL(filename,migrationDir),'utf8'));
  }
  await test('migrations create all six RLS tables and invoker view', async ()=>{
    assert.equal(Number(await scalar("select count(*) from pg_class where relrowsecurity and relnamespace='public'::regnamespace")),6);
    assert.match(String(await scalar("select array_to_string(reloptions,',') from pg_class where relname='account_balances'")),/security_invoker=true/);
  });
  await as(A);
  await test('owner can create profile, preferences, accounts and categories', async()=>{
    await db.query('insert into profiles(full_name) values ($1)',['Alice']);
    await db.exec("insert into preferences default values");
    await db.query("insert into accounts(id,name,opening_balance_minor) values($1,'Alice Cash',10000)",[a]);
    await db.query("insert into categories(id,name,kind) values($1,'Salary','income'),($2,'Food','expense')",[cat,expense]);
    await db.query("insert into customers(id,name,email) values($1,'Example Customer','synthetic@example.test')",[cust]);
    assert.equal(await scalar('select user_id from profiles'),A);
  });
  await test('completed ledger, pending reservation and cancelled exclusion',async()=>{
    await db.query("insert into transactions(id,account_id,category_id,kind,name,amount_minor,occurred_on,status,customer_id) values($1,$2,$3,'income','Paid',5000,'2026-12-01','Completed',$4)",[t,a,cat,cust]);
    await db.query("insert into transactions(account_id,category_id,kind,name,amount_minor,occurred_on,status) values($1,$2,'expense','Paid expense',1000,'2026-12-02','Completed'),($1,$2,'expense','Pending expense',2000,'2026-12-03','Pending'),($1,$2,'expense','Cancelled expense',9000,'2026-12-04','Cancelled')",[a,expense]);
    const view=(await rows('select balance_minor,reserved_minor from account_balances'))[0];
    assert.equal(Number(view.balance_minor),14000); assert.equal(Number(view.reserved_minor),2000);
  });
  await test('reject invalid cents and wrong category direction',async()=>{
    await rejects("insert into transactions(account_id,category_id,kind,name,amount_minor,occurred_on) values($1,$2,'income','Invalid',0,current_date)",[a,cat]);
    await rejects("insert into transactions(account_id,category_id,kind,name,amount_minor,occurred_on) values($1,$2,'expense','Invalid',1,current_date)",[a,cat]);
  });
  await as(B);
  await test('another owner cannot read any A rows or balance view',async()=>{
    for(const table of ['profiles','preferences','accounts','categories','customers','transactions','account_balances']) assert.equal(Number(await scalar('select count(*) from '+table)),0,table);
  });
  await test('another owner cannot mutate or spoof owner',async()=>{
    assert.equal((await db.query("update transactions set name='Hijack' where id=$1 returning id",[t])).rows.length,0);
    assert.equal((await db.query('delete from transactions where id=$1 returning id',[t])).rows.length,0);
    await rejects("insert into accounts(user_id,name) values($1,'Spoof')",[A]);
  });
  await test('cross-owner account, category, and customer FK references blocked',async()=>{
    await db.query("insert into accounts(id,name) values($1,'Bob Cash')",[b]);
    await db.query("insert into categories(id,name,kind) values($1,'Bob Salary','income')",[bc]);
    await rejects("insert into transactions(account_id,category_id,kind,name,amount_minor,occurred_on) values($1,$2,'income','Foreign account',10,current_date)",[a,bc]);
    await rejects("insert into transactions(account_id,category_id,kind,name,amount_minor,occurred_on) values($1,$2,'income','Foreign category',10,current_date)",[b,cat]);
    await rejects("insert into transactions(account_id,category_id,kind,name,amount_minor,occurred_on,customer_id) values($1,$2,'income','Foreign customer',10,current_date,$3)",[b,bc,cust]);
    await rejects('update accounts set user_id=$1 where id=$2',[A,b]);
  });
  await as(C);
  await test('explicit demo seed is scoped, atomic and cannot duplicate',async()=>{
    await db.query('select seed_demo_data()');
    assert.equal(Number(await scalar('select count(*) from transactions')),49);
    assert.equal(Number(await scalar('select count(*) from accounts')),2);
    assert.equal(Number(await scalar('select count(*) from customers')),4);
    await rejects('select seed_demo_data()');
    assert.equal(Number(await scalar('select count(*) from transactions')),49);
  });
  await as(null,'anon');
  await test('unauthenticated queries and inserts denied',async()=>{
    for(const table of ['profiles','preferences','accounts','categories','customers','transactions','account_balances']) await rejects('select * from '+table);
    await rejects("insert into accounts(name) values('Unauthenticated')");
    await rejects('select seed_demo_data()');
  });
  await as(A);
  await test('transaction edits/deletes recalculate balance; linked account deletion restricted',async()=>{
    await rejects('delete from accounts where id=$1',[a]);
    await db.query('update transactions set amount_minor=7000 where id=$1',[t]);
    assert.equal(Number(await scalar('select balance_minor from account_balances')),16000);
    await db.query('delete from transactions where id=$1',[t]);
    assert.equal(Number(await scalar('select balance_minor from account_balances')),9000);
  });
  await db.exec('reset role');
  await test('auth account deletion cascades owned rows',async()=>{
    await db.query('delete from auth.users where id=$1',[C]);
    for (const t of ['profiles','preferences','accounts','categories','customers','transactions']) assert.equal(Number(await scalar('select count(*) from '+t+' where user_id=$1',[C])),0);
  });
  console.log(count+' schema checks passed (local PostgreSQL WASM; hosted Supabase REST/auth still needs live testing).');
} finally { await db.close(); }
