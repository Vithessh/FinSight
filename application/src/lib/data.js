import { supabase } from './supabase.js';

const writableFields = {
  profiles: ['full_name', 'phone'],
  preferences: ['timezone'],
  accounts: ['name', 'kind', 'last_four', 'opening_balance_minor'],
  categories: ['name', 'kind'],
  customers: ['name', 'email', 'category', 'joined_on', 'status'],
  transactions: ['account_id', 'category_id', 'customer_id', 'name', 'kind', 'amount_minor', 'occurred_on', 'status'],
};

const ownerKey = (table) => ['profiles', 'preferences'].includes(table) ? 'user_id' : 'id';
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function assertTable(table) {
  if (!own(writableFields, table)) throw new Error('Unsupported record type.');
}

function payload(table, values) {
  assertTable(table);
  return Object.fromEntries(writableFields[table].filter((field) => own(values, field)).map((field) => [field, values[field]]));
}

function checked(result, operation) {
  if (!result.error) return result.data;
  const { code, message } = result.error;
  if (code === '23503') throw new Error('This record is linked to other records, or a selected record no longer exists.');
  if (code === '23505') throw new Error('A matching record already exists.');
  if (code === '23514' || code === '22P02' || code === '23502') throw new Error('One or more values are invalid. Check the form and try again.');
  if (code === '42501' || code === 'PGRST301') throw new Error('You do not have permission to perform this action. Sign in again.');
  if (code === 'PGRST116') throw new Error('The record was not found in this account. Refresh and try again.');
  throw new Error(`${operation}: ${message || 'Unexpected database error.'}`);
}

// All writes use the signed-in user's identity. RLS and ownership foreign keys
// remain the security boundary, not these client-side filters.
export function createDataClient(client) {
  async function currentUser(expectedUserId) {
    if (!client) throw new Error('Supabase is not configured.');
    const { data, error } = await client.auth.getSession();
    if (error) throw new Error(error.message);
    const id = data.session?.user?.id;
    if (!id || (expectedUserId && expectedUserId !== id)) throw new Error('Your session changed. Please sign in again.');
    return id;
  }

  async function allRows(table, uid, order = 'id', ascending = true) {
    const rows = [];
    const pageSize = 200;
    // Fetch beyond the Data API's default page limit, with stable tie-breaking.
    for (let offset = 0; ; ) {
      let q = client.from(table).select('*').eq('user_id', uid).order(order, { ascending });
      if (order !== 'id') q = q.order('id', { ascending: true });
      const page = checked(await q.range(offset, offset + pageSize - 1), `Unable to load ${table}`);
      if (!page.length) return rows;
      rows.push(...page);
      offset += page.length;
    }
  }

  async function loadData(expectedUserId) {
    const uid = await currentUser(expectedUserId);
    const [profile, preferences, accounts, categories, customers, transactions] = await Promise.all([
      client.from('profiles').select('*').eq('user_id', uid).maybeSingle().then((r) => checked(r, 'Unable to load profile')),
      client.from('preferences').select('*').eq('user_id', uid).maybeSingle().then((r) => checked(r, 'Unable to load preferences')),
      allRows('account_balances', uid, 'name'),
      allRows('categories', uid, 'name'),
      allRows('customers', uid, 'joined_on', false),
      allRows('transactions', uid, 'occurred_on', false),
    ]);
    await currentUser(uid);
    return { profile, preferences, accounts, categories, customers, transactions };
  }

  async function createRecord(table, values, expectedUserId) {
    assertTable(table);
    const uid = await currentUser(expectedUserId);
    const isBatch = Array.isArray(values);
    if (isBatch && (values.length < 1 || values.length > 1000)) throw new Error('Import between 1 and 1,000 records at a time.');
    const row = (value) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid record.');
      const body = { ...payload(table, value), user_id: uid };
      if (ownerKey(table) === 'id' && value.id) body.id = value.id;
      return body;
    };
    const body = isBatch ? values.map(row) : row(values);
    const query = client.from(table).insert(body, { defaultToNull: false }).select();
    const result = checked(await (isBatch ? query : query.single()), `Unable to create ${table} record`);
    await currentUser(uid);
    return result;
  }

  async function updateRecord(table, id, values, expectedUserId) {
    assertTable(table);
    const uid = await currentUser(expectedUserId);
    const result = checked(await client.from(table).update(payload(table, values))
      .eq('user_id', uid).eq(ownerKey(table), id).select().single(), `Unable to update ${table} record`);
    await currentUser(uid);
    return result;
  }

  async function deleteRecord(table, id, expectedUserId) {
    assertTable(table);
    const uid = await currentUser(expectedUserId);
    const result = checked(await client.from(table).delete().eq('user_id', uid)
      .eq(ownerKey(table), id).select().single(), `Unable to delete ${table} record`);
    await currentUser(uid);
    return result;
  }

  async function saveOwned(table, values, expectedUserId) {
    const uid = await currentUser(expectedUserId);
    const result = checked(await client.from(table).upsert(
      { ...payload(table, values), user_id: uid }, { onConflict: 'user_id' }
    ).select().single(), `Unable to save ${table}`);
    await currentUser(uid);
    return result;
  }

  async function seedDemoData(expectedUserId) {
    const uid = await currentUser(expectedUserId);
    const result = checked(await client.rpc('seed_demo_data'), 'Unable to create demonstration data');
    await currentUser(uid);
    return result;
  }

  return {
    loadData, createRecord, updateRecord, deleteRecord, seedDemoData,
    saveProfile: (values, expectedUserId) => saveOwned('profiles', values, expectedUserId),
    savePreferences: (values, expectedUserId) => saveOwned('preferences', values, expectedUserId),
  };
}

export const { loadData, createRecord, updateRecord, deleteRecord, saveProfile, savePreferences, seedDemoData } = createDataClient(supabase);
