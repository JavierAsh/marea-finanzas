import type { AppData } from '../types';
import { normalizeAppData } from './seed';
import { supabase } from './supabase';
import type { CloudStore } from './sync';

function translateError(message: string, code?: string): string {
  const lower = message.toLowerCase();
  if (code === '42P01' || (lower.includes('relation') && lower.includes('does not exist'))) {
    return 'La tabla "marea_states" no existe en Supabase. Ejecuta el archivo supabase/schema.sql en el SQL Editor.';
  }
  if (code === '42501' || lower.includes('row-level security')) {
    return 'Las políticas de seguridad (RLS) de Supabase bloquearon la operación. Revisa las políticas de marea_states.';
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return 'No se pudo conectar con Supabase. Revisa tu conexión a Internet.';
  }
  if (lower.includes('invalid api key') || lower.includes('no api key')) {
    return 'La URL o la anon key de Supabase no son válidas. Revisa tu archivo .env.';
  }
  return message;
}

/** La columna `updated_at` hace de versión: cambia en cada guardado, de cualquier dispositivo. */
async function pullCloudState(userId: string): ReturnType<CloudStore['pull']> {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const { data, error } = await supabase
    .from('marea_states')
    .select('data, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw new Error(translateError(error.message, error.code));
  if (!data) return { data: null, version: null };
  return { data: normalizeAppData(data.data), version: data.updated_at as string };
}

async function pushCloudState(
  userId: string,
  state: AppData,
  expectedVersion: string | null,
): ReturnType<CloudStore['push']> {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const table = supabase.from('marea_states');
  const row = { data: state, updated_at: new Date().toISOString() };
  const { data, error } = await (expectedVersion === null
    ? table.insert({ user_id: userId, ...row })
    : table.update(row).eq('user_id', userId).eq('updated_at', expectedVersion)
  )
    .select('updated_at')
    .maybeSingle();

  // Otro dispositivo creó la fila primero.
  if (error?.code === '23505') return null;
  if (error) throw new Error(translateError(error.message, error.code));
  return (data?.updated_at as string | undefined) ?? null;
}

export function cloudStoreFor(userId: string): CloudStore {
  return {
    pull: () => pullCloudState(userId),
    push: (state, expectedVersion) => pushCloudState(userId, state, expectedVersion),
  };
}

export async function deleteCloudState(userId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const { error } = await supabase.from('marea_states').delete().eq('user_id', userId);
  if (error) throw new Error(translateError(error.message, error.code));
}
