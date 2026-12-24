import type { AppData } from '../types';

/**
 * Sincronización sin sobrescribir: la nube solo acepta un guardado si nadie la cambió desde la
 * última lectura. Si cambió, se combinan ambos lados a partir de la última copia que tenían en común.
 */

/** Última copia que este dispositivo sabe que está en la nube. */
export interface SyncBase {
  version: string;
  data: AppData;
}

export interface CloudStore {
  pull(): Promise<{ data: AppData | null; version: string | null }>;
  /** Guarda solo si la nube sigue en `expectedVersion` (null = aún no existe). Null = conflicto. */
  push(data: AppData, expectedVersion: string | null): Promise<string | null>;
}

const MAX_ATTEMPTS = 5;
const MAX_RATE_DAYS = 365;

/** Campos que solo tienen sentido juntos: mezclarlos podría dejar 9.000 USD donde eran 9.000 Bs. */
const LINKED_FIELDS = [
  'type',
  'amount',
  'currency',
  'fee',
  'feeMethod',
  'accountId',
  'toAccountId',
  'toAmount',
  'toCurrency',
  'categoryId',
];

type Fields = Record<string, unknown>;

function isRecord(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Igualdad profunda en la que un campo `undefined` equivale a no tenerlo, como en JSON. */
function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => equal(item, b[i]));
  }
  if (isRecord(a) && isRecord(b)) {
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => equal(a[k], b[k]));
  }
  return false;
}

/** Campo que identifica a cada elemento: `id`, `code` en monedas o `date` en el historial de tasas. */
function identityField(items: unknown[]): string | null {
  return (
    ['id', 'code', 'date'].find((field) =>
      items.every((item) => isRecord(item) && typeof item[field] === 'string'),
    ) ?? null
  );
}

function mergeLists(
  base: unknown[],
  local: unknown[],
  remote: unknown[],
  preferLocal: boolean,
): unknown[] {
  const field = identityField([...base, ...local, ...remote]);
  if (!field) return preferLocal ? local : remote;
  const index = (list: unknown[]) =>
    new Map(list.map((item) => [(item as Fields)[field], item] as const));
  const before = index(base);
  const mine = index(local);
  const theirs = index(remote);

  const merged: unknown[] = [];
  for (const id of new Set([...theirs.keys(), ...mine.keys()])) {
    if (mine.has(id) && theirs.has(id)) {
      merged.push(mergeValue(before.get(id), mine.get(id), theirs.get(id), preferLocal));
      continue;
    }
    // Está en un solo lado: es nuevo, se editó tras eliminarse en el otro, o se eliminó.
    const only = mine.get(id) ?? theirs.get(id);
    if (!equal(only, before.get(id))) merged.push(only);
  }
  return merged;
}

function mergeRecords(base: Fields, local: Fields, remote: Fields, preferLocal: boolean): Fields {
  const touched = (side: Fields) => LINKED_FIELDS.some((k) => !equal(side[k], base[k]));
  const linkedConflict = touched(local) && touched(remote);
  const merged: Fields = {};
  for (const key of new Set([...Object.keys(remote), ...Object.keys(local)])) {
    merged[key] =
      linkedConflict && LINKED_FIELDS.includes(key)
        ? (preferLocal ? local : remote)[key]
        : mergeValue(base[key], local[key], remote[key], preferLocal);
  }
  return merged;
}

function mergeValue(base: unknown, local: unknown, remote: unknown, preferLocal: boolean): unknown {
  if (equal(local, remote) || equal(local, base)) return remote;
  if (equal(remote, base)) return local;
  if (Array.isArray(local) && Array.isArray(remote)) {
    return mergeLists(Array.isArray(base) ? base : [], local, remote, preferLocal);
  }
  if (isRecord(local) && isRecord(remote)) {
    return mergeRecords(isRecord(base) ? base : {}, local, remote, preferLocal);
  }
  return preferLocal ? local : remote;
}

/** Devuelve a la lista los elementos eliminados en un lado que el otro todavía usa. */
function restoreUsed<T extends { id: string }>(
  kept: T[],
  used: (string | undefined)[],
  candidates: T[],
): T[] {
  const byId = new Map(candidates.map((item) => [item.id, item]));
  for (const item of kept) byId.delete(item.id);
  const missing = [...new Set(used)].flatMap((id) => byId.get(id ?? '') ?? []);
  return missing.length > 0 ? [...kept, ...missing] : kept;
}

/** Indica si dos estados tienen el mismo contenido, sin mirar cuándo se guardaron. */
export function sameData(a: AppData, b: AppData): boolean {
  return equal({ ...a, updatedAt: '' }, { ...b, updatedAt: '' });
}

/**
 * Combina lo que cambió este dispositivo con lo que cambió la nube desde `base`. Si ambos tocaron
 * el mismo dato gana el cambio más reciente, y una edición gana sobre una eliminación.
 */
export function reconcile(
  base: AppData | null,
  local: AppData | null,
  remote: AppData | null,
): AppData | null {
  if (!local || !remote) return local ?? remote;
  const preferLocal = local.updatedAt > remote.updatedAt;
  // Sin copia común no se distingue «nuevo aquí» de «eliminado allá»: solo se unen ambos lados si
  // este dispositivo tiene cambios más recientes que la nube.
  if (!base && !preferLocal) return remote;

  const merged = mergeValue(base ?? {}, local, remote, preferLocal) as AppData;
  const { transactions, recurring, budgets } = merged;
  const sources = [base, local, remote].filter((s) => s !== null);
  return {
    ...merged,
    accounts: restoreUsed(
      merged.accounts,
      [
        ...transactions.flatMap((t) => [t.accountId, t.toAccountId]),
        ...recurring.map((r) => r.accountId),
      ],
      sources.flatMap((s) => s.accounts),
    ),
    categories: restoreUsed(
      merged.categories,
      [...transactions, ...recurring, ...budgets].map((x) => x.categoryId),
      sources.flatMap((s) => s.categories),
    ),
    rateHistory: merged.rateHistory
      ?.slice()
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
      .slice(-MAX_RATE_DAYS),
  };
}

/**
 * Lleva `local` a la nube sin perder lo que otro dispositivo haya guardado. Con `pullFirst` lee
 * la nube antes, para traer cambios ajenos aunque aquí no haya nada pendiente.
 */
export async function syncState(
  cloud: CloudStore,
  local: AppData,
  base: SyncBase | null,
  pullFirst = false,
): Promise<{ state: AppData; base: SyncBase }> {
  let state = local;
  let version = base?.version ?? null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    if (attempt > 0 || pullFirst) {
      const remote = await cloud.pull();
      state = reconcile(base?.data ?? null, local, remote.data) ?? local;
      version = remote.version;
      if (remote.data && version && sameData(state, remote.data)) {
        return { state, base: { version, data: remote.data } };
      }
    }
    const saved = await cloud.push(state, version);
    if (saved) return { state, base: { version: saved, data: state } };
  }
  throw new Error('Otro dispositivo está guardando cambios. Inténtalo de nuevo en un momento.');
}
