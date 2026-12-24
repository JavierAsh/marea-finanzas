import type { AppData, ThemeMode } from '../types';
import { LEGACY_STORAGE_PREFIX, LEGACY_THEME_KEY, STORAGE_PREFIX, THEME_KEY } from './constants';
import { normalizeAppData } from './seed';
import type { SyncBase } from './sync';

export function stateCacheKey(userId?: string | null): string {
  return `${STORAGE_PREFIX}state:${userId ?? 'local'}`;
}

function syncBaseKey(userId?: string | null): string {
  return `${STORAGE_PREFIX}base:${userId ?? 'local'}`;
}

function legacyStateCacheKey(userId?: string | null): string {
  return `${LEGACY_STORAGE_PREFIX}state:${userId ?? 'local'}`;
}

export function loadCachedState(userId?: string | null): AppData | null {
  try {
    const raw = localStorage.getItem(stateCacheKey(userId));
    if (raw) return normalizeAppData(JSON.parse(raw));

    // Migración automática desde las claves de la marca anterior (Faro).
    const legacyRaw = localStorage.getItem(legacyStateCacheKey(userId));
    if (!legacyRaw) return null;
    const migrated = normalizeAppData(JSON.parse(legacyRaw));
    if (migrated) {
      localStorage.setItem(stateCacheKey(userId), JSON.stringify(migrated));
      localStorage.removeItem(legacyStateCacheKey(userId));
    }
    return migrated;
  } catch {
    return null;
  }
}

/**
 * Guarda el estado junto con la copia de la nube de la que partió. Van siempre a la par: una copia
 * que no corresponde al estado haría pasar por eliminado lo que solo falta aquí.
 */
export function saveCachedState(
  userId: string | null | undefined,
  data: AppData,
  base: SyncBase | null = null,
): void {
  const state = JSON.stringify(data);
  try {
    localStorage.setItem(stateCacheKey(userId), state);
    if (base) localStorage.setItem(syncBaseKey(userId), JSON.stringify(base));
    else localStorage.removeItem(syncBaseKey(userId));
  } catch {
    // Sin espacio para ambos: se conserva el estado, que es lo que no se puede recuperar.
    try {
      localStorage.removeItem(syncBaseKey(userId));
      localStorage.setItem(stateCacheKey(userId), state);
    } catch {
      // Sin espacio o modo privado: seguimos sin caché local
    }
  }
}

export function loadSyncBase(userId: string): SyncBase | null {
  try {
    const raw = JSON.parse(localStorage.getItem(syncBaseKey(userId)) ?? 'null');
    const data = normalizeAppData(raw?.data);
    return data && typeof raw.version === 'string' ? { version: raw.version, data } : null;
  } catch {
    return null;
  }
}

export function clearCachedState(userId?: string | null): void {
  try {
    localStorage.removeItem(stateCacheKey(userId));
    localStorage.removeItem(syncBaseKey(userId));
    localStorage.removeItem(legacyStateCacheKey(userId));
  } catch {
    // ignorar
  }
}

export function loadTheme(): ThemeMode {
  try {
    const t = localStorage.getItem(THEME_KEY) ?? localStorage.getItem(LEGACY_THEME_KEY);
    if (t === 'light' || t === 'dark' || t === 'system') return t;
  } catch {
    // ignorar
  }
  return 'system';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
    localStorage.removeItem(LEGACY_THEME_KEY);
  } catch {
    // ignorar
  }
}
