// Sincronización entre dos dispositivos contra un Supabase simulado en memoria.
// Requiere un servidor de desarrollo con VITE_SUPABASE_URL=http://supabase.test (npm run dev:sync).
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const BASE_URL = (process.env.BASE_URL || 'http://localhost:5174').replace(/\/$/, '');
const USER_ID = '00000000-0000-4000-8000-000000000001';
const now = '2026-12-01T12:00:00.000Z';

const user = {
  id: USER_ID,
  aud: 'authenticated',
  role: 'authenticated',
  email: 'ana@example.com',
  app_metadata: {},
  user_metadata: {},
  created_at: now,
};
const session = {
  access_token: 'token-de-prueba',
  refresh_token: 'refresh-de-prueba',
  token_type: 'bearer',
  expires_in: 86400,
  expires_at: Math.floor(Date.now() / 1000) + 86400,
  user,
};
const initialState = {
  schemaVersion: 1,
  profile: { name: 'Ana' },
  settings: {
    baseCurrency: 'USD',
    hideBalances: false,
    autoUpdateRates: false,
    lastRatesUpdate: null,
    currencies: [
      { code: 'USD', name: 'Dólar', symbol: '$', usdRate: 1, enabled: true, decimals: 2 },
      { code: 'VES', name: 'Bolívar', symbol: 'Bs.', usdRate: 900, enabled: true, decimals: 2 },
    ],
  },
  accounts: [
    {
      id: 'acc-1',
      name: 'Zinli',
      type: 'wallet',
      currency: 'USD',
      initialBalance: 1000,
      color: '#3B82F6',
      icon: 'wallet',
      includeInNetWorth: true,
      archived: false,
      createdAt: now,
    },
  ],
  categories: [
    {
      id: 'cat-food',
      name: 'Alimentación',
      type: 'expense',
      emoji: 'shopping-cart',
      color: '#f59e0b',
    },
    { id: 'cat-salary', name: 'Salario', type: 'income', emoji: 'briefcase', color: '#10b981' },
  ],
  transactions: [
    {
      id: 'tx-viejo',
      type: 'expense',
      amount: 5,
      currency: 'USD',
      accountId: 'acc-1',
      categoryId: 'cat-food',
      date: '2026-12-01',
      note: 'Gasto viejo',
      createdAt: now,
    },
  ],
  budgets: [],
  recurring: [],
  goals: [],
  debts: [],
  updatedAt: now,
};

/** Única fila de marea_states, compartida por los dos dispositivos. */
let row = { user_id: USER_ID, data: initialState, updated_at: '2026-12-01T12:00:00+00:00' };
/** Postgres devuelve las fechas con `+00:00`; ese `+` debe llegar bien codificado en la URL. */
const save = (values) => {
  row = { ...row, ...values, updated_at: values.updated_at.replace('Z', '+00:00') };
};
/** Demora de cada guardado, para poder cambiar datos mientras uno va en camino. */
let saveDelay = 0;
const notes = () => row.data.transactions.map((t) => t.note).sort();

const reply = (route, status, body) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
    body: body === undefined ? '' : JSON.stringify(body),
  });

async function handleSupabase(route) {
  const req = route.request();
  const url = new URL(req.url());
  if (url.pathname.startsWith('/auth/v1/user')) return reply(route, 200, user);
  if (!url.pathname.startsWith('/rest/v1/marea_states')) return reply(route, 200, {});
  if (saveDelay && req.method() === 'PATCH') await new Promise((r) => setTimeout(r, saveDelay));
  const expected = url.searchParams.get('updated_at')?.replace(/^eq\./, '');
  const matches = row && (!expected || expected === row.updated_at);
  switch (req.method()) {
    case 'GET':
      return reply(route, 200, row ? [row] : []);
    case 'POST': {
      const upsert = (req.headers().prefer ?? '').includes('merge-duplicates');
      if (row && !upsert) {
        return reply(route, 409, { code: '23505', message: 'duplicate key value' });
      }
      save(req.postDataJSON());
      return reply(route, 201, [{ updated_at: row.updated_at }]);
    }
    case 'PATCH':
      if (!matches) return reply(route, 200, []);
      save(req.postDataJSON());
      return reply(route, 200, [{ updated_at: row.updated_at }]);
    default:
      return reply(route, 405, {});
  }
}

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  headless: true,
});

async function openDevice(name) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    serviceWorkers: 'block',
  });
  const device = { name, offline: false, page: null };
  await context.route('https://ve.dolarapi.com/**', (route) => route.abort());
  await context.route('http://supabase.test/**', (route) =>
    device.offline ? route.abort() : handleSupabase(route),
  );
  await context.addInitScript((value) => {
    localStorage.setItem('sb-supabase-auth-token', value);
    localStorage.setItem('marea:guide:welcome-seen', '1');
    localStorage.setItem('marea:guide:seen-sections', '["transactions"]');
  }, JSON.stringify(session));
  device.page = await context.newPage();
  await device.page.goto(`${BASE_URL}/transactions`, { waitUntil: 'networkidle' });
  await device.page.getByText('Gasto viejo').waitFor();
  return device;
}

async function addExpense({ page }, note) {
  await page.getByRole('button', { name: 'Nuevo movimiento' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Monto', { exact: true }).fill('10');
  await dialog.getByRole('button', { name: /Alimentación/ }).click();
  await dialog.getByPlaceholder('Ej. Mercado semanal').fill(note);
  await dialog.getByRole('button', { name: 'Guardar movimiento' }).click();
  await dialog.waitFor({ state: 'hidden' });
}

/** Lo que dispara el navegador al volver a la pestaña o a la app instalada. */
const resume = ({ page }) =>
  page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

async function eventually(check, message, timeout = 5000) {
  const deadline = Date.now() + timeout;
  while (!check()) {
    assert.ok(Date.now() < deadline, `${message}. En la nube: ${JSON.stringify(notes())}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}
const inCloud = (note) => eventually(() => notes().includes(note), `Falta «${note}»`);

let failed = 0;
const step = async (name, fn) => {
  try {
    await fn();
    console.log(`✅ ${name}`);
  } catch (err) {
    failed++;
    console.log(`❌ ${name}\n   ${err.message.split('\n')[0]}`);
  }
};

const [phone, laptop] = await Promise.all([openDevice('teléfono'), openDevice('laptop')]);

await step('Un dispositivo con datos viejos no borra lo que registró el otro', async () => {
  await addExpense(laptop, 'Desde la laptop');
  await inCloud('Desde la laptop');
  await addExpense(phone, 'Desde el teléfono');
  await inCloud('Desde el teléfono');
  await inCloud('Desde la laptop');
  await phone.page.getByText('Desde la laptop').waitFor({ timeout: 5000 });
});

await step('Al volver a la app aparece lo registrado en el otro dispositivo', async () => {
  await resume(laptop);
  await laptop.page.getByText('Desde el teléfono').waitFor({ timeout: 5000 });
});

await step('Los cambios sin conexión se combinan al reconectar', async () => {
  phone.offline = true;
  await addExpense(phone, 'Sin conexión');
  await addExpense(laptop, 'Mientras tanto');
  await inCloud('Mientras tanto');
  phone.offline = false;
  await phone.page.evaluate(() => window.dispatchEvent(new Event('online')));
  await inCloud('Sin conexión');
  await inCloud('Mientras tanto');
});

await step('Los cambios sin conexión sobreviven a cerrar y reabrir la app', async () => {
  phone.offline = true;
  await addExpense(phone, 'Antes de cerrar');
  await addExpense(laptop, 'Con la app cerrada');
  await inCloud('Con la app cerrada');
  phone.offline = false;
  await phone.page.reload({ waitUntil: 'networkidle' });
  await inCloud('Antes de cerrar');
  await inCloud('Con la app cerrada');
});

await step('Lo eliminado en un dispositivo no reaparece desde el otro', async () => {
  await laptop.page.getByText('Gasto viejo').click();
  await laptop.page
    .getByRole('dialog')
    .getByRole('button', { name: 'Eliminar movimiento' })
    .click();
  await laptop.page.getByRole('button', { name: 'Sí, eliminar' }).click();
  await eventually(() => !notes().includes('Gasto viejo'), 'No se eliminó «Gasto viejo»');
  await addExpense(phone, 'Después de eliminar');
  await inCloud('Después de eliminar');
  assert.ok(!notes().includes('Gasto viejo'), 'Reapareció «Gasto viejo»');
  await phone.page.getByText('Gasto viejo').waitFor({ state: 'detached', timeout: 5000 });
});

await step('Lo registrado durante un guardado en curso también llega a la nube', async () => {
  await resume(laptop);
  saveDelay = 1500;
  await addExpense(phone, 'Guardado lento');
  await phone.page.waitForTimeout(900);
  await addExpense(phone, 'Durante el guardado');
  await addExpense(laptop, 'A la vez en la laptop');
  await eventually(
    () =>
      ['Guardado lento', 'Durante el guardado', 'A la vez en la laptop'].every((n) =>
        notes().includes(n),
      ),
    'Falta un movimiento',
    15000,
  );
  saveDelay = 0;
  assert.equal(new Set(notes()).size, notes().length, 'Hay movimientos duplicados');
});

await browser.close();
process.exit(failed > 0 ? 1 : 0);
