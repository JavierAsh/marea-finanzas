import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Account, AppData, Transaction } from '../types';
import { processRecurring } from './finance';
import { createEmptyState } from './seed';
import { clearCachedState, loadCachedState, loadSyncBase, saveCachedState } from './storage';
import { type CloudStore, reconcile, sameData, syncState } from './sync';

const tx = (id: string, patch: Partial<Transaction> = {}): Transaction => ({
  id,
  type: 'expense',
  amount: 10,
  currency: 'USD',
  accountId: 'acc',
  categoryId: 'cat-food',
  date: '2026-12-10',
  createdAt: '2026-12-10T00:00:00.000Z',
  ...patch,
});

const account = (id: string): Account => ({
  id,
  name: id,
  type: 'bank',
  currency: 'USD',
  initialBalance: 100,
  color: '#000',
  icon: 'wallet',
  includeInNetWorth: true,
  archived: false,
  createdAt: '2026-12-01T00:00:00.000Z',
});

/** Copia de `from` con cambios, como la que tendría un dispositivo tras editar. */
function edit(from: AppData, updatedAt: string, change: (d: AppData) => void): AppData {
  const next = structuredClone(from);
  change(next);
  next.updatedAt = updatedAt;
  return next;
}

const T1 = '2026-12-20T10:00:00.000Z';
const T2 = '2026-12-20T11:00:00.000Z';

function makeBase(): AppData {
  const state = createEmptyState('Ana');
  state.accounts = [account('acc')];
  state.transactions = [tx('t1'), tx('t2')];
  state.updatedAt = '2026-12-20T09:00:00.000Z';
  return state;
}

const ids = (list: { id: string }[]) => list.map((x) => x.id).sort();

describe('reconcile', () => {
  const base = makeBase();

  it('conserva lo agregado en cada dispositivo', () => {
    const local = edit(base, T1, (d) => d.transactions.push(tx('local')));
    const remote = edit(base, T2, (d) => d.transactions.push(tx('remoto')));
    expect(ids(reconcile(base, local, remote)!.transactions)).toEqual([
      'local',
      'remoto',
      't1',
      't2',
    ]);
  });

  it('respeta lo eliminado en cualquiera de los dos lados', () => {
    const local = edit(base, T1, (d) => {
      d.transactions = d.transactions.filter((t) => t.id !== 't1');
    });
    const remote = edit(base, T2, (d) => {
      d.transactions = d.transactions.filter((t) => t.id !== 't2');
    });
    expect(reconcile(base, local, remote)!.transactions).toEqual([]);
  });

  it('conserva un movimiento editado en un lado aunque el otro lo eliminara', () => {
    const local = edit(base, T1, (d) => {
      d.transactions[0].amount = 99;
    });
    const remote = edit(base, T2, (d) => {
      d.transactions = d.transactions.filter((t) => t.id !== 't1');
    });
    expect(reconcile(base, local, remote)!.transactions.find((t) => t.id === 't1')?.amount).toBe(
      99,
    );
  });

  it('combina campos distintos del mismo registro', () => {
    const local = edit(base, T1, (d) => {
      d.transactions[0].note = 'Mercado';
    });
    const remote = edit(base, T2, (d) => {
      d.transactions[0].amount = 42;
    });
    expect(reconcile(base, local, remote)!.transactions[0]).toMatchObject({
      note: 'Mercado',
      amount: 42,
    });
  });

  it('si ambos cambian el mismo campo gana el cambio más reciente', () => {
    const older = edit(base, T1, (d) => {
      d.transactions[0].amount = 1;
    });
    const newer = edit(base, T2, (d) => {
      d.transactions[0].amount = 2;
    });
    expect(reconcile(base, older, newer)!.transactions[0].amount).toBe(2);
    expect(reconcile(base, newer, older)!.transactions[0].amount).toBe(2);
  });

  it('no mezcla el monto de un lado con la moneda del otro', () => {
    const local = edit(base, T1, (d) => {
      Object.assign(d.transactions[0], { amount: 9000, currency: 'VES', note: 'En bolívares' });
    });
    const remote = edit(base, T2, (d) => {
      d.transactions[0].amount = 12;
    });
    expect(reconcile(base, local, remote)!.transactions[0]).toMatchObject({
      amount: 12,
      currency: 'USD',
      note: 'En bolívares',
    });
  });

  it('combina abonos de la misma meta hechos en dos dispositivos', () => {
    const withGoal = edit(base, base.updatedAt, (d) => {
      d.goals = [
        {
          id: 'g',
          name: 'Viaje',
          target: 500,
          currency: 'USD',
          emoji: 'target',
          color: '#000',
          contributions: [],
          createdAt: '',
        },
      ];
    });
    const local = edit(withGoal, T1, (d) => {
      d.goals[0].contributions.push({ id: 'c1', amount: 10, date: '2026-12-20' });
    });
    const remote = edit(withGoal, T2, (d) => {
      d.goals[0].contributions.push({ id: 'c2', amount: 20, date: '2026-12-20' });
    });
    expect(ids(reconcile(withGoal, local, remote)!.goals[0].contributions)).toEqual(['c1', 'c2']);
  });

  it('combina tasas por moneda y mantiene el historial ordenado por fecha', () => {
    const local = edit(base, T1, (d) => {
      d.settings.currencies.find((c) => c.code === 'VES')!.usdRate = 950;
      d.rateHistory = [{ date: '2026-12-19', rates: { VES: 940 } }];
    });
    const remote = edit(base, T2, (d) => {
      d.settings.currencies.find((c) => c.code === 'EUR')!.usdRate = 0.9;
      d.rateHistory = [{ date: '2026-12-18', rates: { VES: 930 } }];
    });
    const merged = reconcile(base, local, remote)!;
    expect(merged.settings.currencies.find((c) => c.code === 'VES')!.usdRate).toBe(950);
    expect(merged.settings.currencies.find((c) => c.code === 'EUR')!.usdRate).toBe(0.9);
    expect(merged.rateHistory!.map((r) => r.date)).toEqual(['2026-12-18', '2026-12-19']);
  });

  it('recupera la cuenta y la categoría eliminadas si el otro dispositivo las usó', () => {
    const start = edit(base, base.updatedAt, (d) => {
      d.accounts.push(account('vacía'));
    });
    const local = edit(start, T1, (d) => {
      d.accounts = d.accounts.filter((a) => a.id !== 'vacía');
      d.categories = d.categories.filter((c) => c.id !== 'cat-health');
    });
    const remote = edit(start, T2, (d) => {
      d.transactions.push(tx('nuevo', { accountId: 'vacía', categoryId: 'cat-health' }));
    });
    const merged = reconcile(start, local, remote)!;
    expect(ids(merged.accounts)).toContain('vacía');
    expect(ids(merged.categories)).toContain('cat-health');
  });

  describe('sin una copia común (primera vez tras actualizar)', () => {
    it('manda la nube si es más reciente, para no revivir lo eliminado', () => {
      const local = edit(base, T1, () => {});
      const remote = edit(base, T2, (d) => {
        d.transactions = [tx('t1')];
      });
      expect(ids(reconcile(null, local, remote)!.transactions)).toEqual(['t1']);
    });

    it('une ambos lados si el dispositivo tiene cambios más recientes', () => {
      const local = edit(base, T2, (d) => d.transactions.push(tx('local')));
      const remote = edit(base, T1, (d) => d.transactions.push(tx('remoto')));
      expect(ids(reconcile(null, local, remote)!.transactions)).toEqual([
        'local',
        'remoto',
        't1',
        't2',
      ]);
    });
  });

  it('usa el único lado disponible', () => {
    expect(reconcile(null, base, null)).toBe(base);
    expect(reconcile(null, null, base)).toBe(base);
    expect(reconcile(null, null, null)).toBeNull();
  });
});

describe('sameData', () => {
  it('ignora la fecha de actualización, el orden de claves y los campos vacíos', () => {
    const a = makeBase();
    const b = JSON.parse(JSON.stringify(a)) as AppData;
    b.updatedAt = T2;
    b.transactions[0] = { ...b.transactions[0], note: undefined };
    b.profile = Object.fromEntries(Object.entries(b.profile).reverse()) as AppData['profile'];
    expect(sameData(a, b)).toBe(true);
    b.transactions[0].amount = 11;
    expect(sameData(a, b)).toBe(false);
  });
});

/** Fila compartida con la misma regla que Postgres: solo guarda si la versión coincide. */
class FakeCloud implements CloudStore {
  data: AppData | null = null;
  version: string | null = null;
  pushes = 0;
  beforePush: (() => void) | null = null;

  write(data: AppData) {
    this.data = structuredClone(data);
    this.version = `v${Number(this.version?.slice(1) ?? 0) + 1}`;
    return this.version;
  }
  async pull() {
    return { data: structuredClone(this.data), version: this.version };
  }
  async push(data: AppData, expected: string | null) {
    this.pushes++;
    this.beforePush?.();
    if (expected !== this.version) return null;
    return this.write(data);
  }
}

describe('syncState', () => {
  let cloud: FakeCloud;
  let start: AppData;
  let version: string;

  beforeEach(() => {
    cloud = new FakeCloud();
    start = makeBase();
    version = cloud.write(start);
  });

  it('guarda directo si nadie más cambió la nube', async () => {
    const local = edit(start, T1, (d) => d.transactions.push(tx('local')));
    const result = await syncState(cloud, local, { version, data: start });
    expect(cloud.pushes).toBe(1);
    expect(ids(cloud.data!.transactions)).toContain('local');
    expect(result.base).toEqual({ version: cloud.version, data: local });
  });

  it('combina en vez de sobrescribir cuando otro dispositivo guardó antes', async () => {
    cloud.write(edit(start, T1, (d) => d.transactions.push(tx('remoto'))));
    const local = edit(start, T2, (d) => d.transactions.push(tx('local')));
    const result = await syncState(cloud, local, { version, data: start });
    expect(ids(cloud.data!.transactions)).toEqual(['local', 'remoto', 't1', 't2']);
    expect(ids(result.state.transactions)).toEqual(['local', 'remoto', 't1', 't2']);
  });

  it('reintenta si otro dispositivo guarda entre la lectura y la escritura', async () => {
    let interruptions = 2;
    cloud.beforePush = () => {
      if (interruptions-- > 0) {
        const id = `intruso-${interruptions}`;
        cloud.write(edit(cloud.data!, T1, (d) => d.transactions.push(tx(id))));
      }
    };
    const local = edit(start, T2, (d) => d.transactions.push(tx('local')));
    await syncState(cloud, local, { version, data: start });
    expect(ids(cloud.data!.transactions)).toEqual(['intruso-0', 'intruso-1', 'local', 't1', 't2']);
  });

  it('avisa si no logra guardar tras varios intentos', async () => {
    cloud.push = async () => null;
    const local = edit(start, T2, (d) => d.transactions.push(tx('local')));
    await expect(syncState(cloud, local, { version, data: start })).rejects.toThrow(/dispositivo/);
  });

  it('al refrescar trae lo remoto sin escribir si no hay cambios propios', async () => {
    cloud.write(edit(start, T1, (d) => d.transactions.push(tx('remoto'))));
    const result = await syncState(cloud, start, { version, data: start }, true);
    expect(ids(result.state.transactions)).toContain('remoto');
    expect(result.base.version).toBe(cloud.version);
    expect(cloud.pushes).toBe(0);
  });

  it('crea la fila en la nube si no existe', async () => {
    const empty = new FakeCloud();
    await syncState(empty, start, null);
    expect(empty.data).toEqual(start);
  });

  it('no pisa una fila existente si el dispositivo no conoce su versión', async () => {
    const local = edit(start, T2, (d) => d.transactions.push(tx('local')));
    cloud.write(edit(start, T1, (d) => d.transactions.push(tx('remoto'))));
    await syncState(cloud, local, null);
    expect(ids(cloud.data!.transactions)).toEqual(['local', 'remoto', 't1', 't2']);
  });
});

describe('recurrentes en dos dispositivos', () => {
  const withRecurring = () =>
    edit(makeBase(), '2026-12-20T09:00:00.000Z', (d) => {
      d.recurring = [
        {
          id: 'internet',
          name: 'Internet',
          type: 'expense',
          accountId: 'acc',
          amount: 30,
          currency: 'USD',
          frequency: 'monthly',
          nextDate: '2026-12-20',
          anchorDay: 20,
          autoPost: true,
          active: true,
          createdAt: '',
        },
      ];
    });

  it('el mismo cobro automático no se duplica al combinar', () => {
    const start = withRecurring();
    const a = processRecurring(start, '2026-12-20').data;
    const b = processRecurring(start, '2026-12-20').data;
    const posted = reconcile(start, a, b)!.transactions.filter((t) => t.recurringId);
    expect(posted).toHaveLength(1);
  });

  it('un dispositivo atrasado no vuelve a registrar un cobro que ya existe', () => {
    const start = withRecurring();
    const done = processRecurring(start, '2026-12-20').data;
    const behind = edit(done, T2, (d) => {
      d.recurring[0].nextDate = '2026-12-20';
    });
    const again = processRecurring(behind, '2026-12-20');
    expect(again.created).toBe(0);
    expect(again.data.transactions.filter((t) => t.recurringId)).toHaveLength(1);
    expect(again.data.recurring[0].nextDate).toBe('2027-01-20');
  });
});

describe('caché local con copia sincronizada', () => {
  let store: Map<string, string>;
  let quota: number;

  beforeEach(() => {
    store = new Map();
    quota = Number.POSITIVE_INFINITY;
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        let used = v.length;
        for (const [key, value] of store) if (key !== k) used += value.length;
        if (used > quota) throw new Error('QuotaExceededError');
        store.set(k, v);
      },
      removeItem: (k: string) => void store.delete(k),
    });
    return () => vi.unstubAllGlobals();
  });

  it('guarda y recupera la copia junto con el estado', () => {
    const data = makeBase();
    saveCachedState('u', data, { version: 'v1', data });
    expect(loadSyncBase('u')?.version).toBe('v1');
    expect(ids(loadSyncBase('u')!.data.transactions)).toEqual(['t1', 't2']);
    clearCachedState('u');
    expect(loadSyncBase('u')).toBeNull();
  });

  it('nunca deja una copia que no corresponde al estado guardado', () => {
    const data = makeBase();
    saveCachedState('u', data, { version: 'v1', data });
    saveCachedState('u', data, null);
    expect(loadSyncBase('u')).toBeNull();
  });

  it('sin espacio para ambos prioriza el estado del usuario', () => {
    const data = makeBase();
    quota = JSON.stringify(data).length + 10;
    saveCachedState('u', data, { version: 'v1', data });
    expect(ids(loadCachedState('u')!.transactions)).toEqual(['t1', 't2']);
    expect(loadSyncBase('u')).toBeNull();
  });
});
