import { API_BASE, UI_PREVIEW, isConfigured } from './config';
import { previewApi } from './preview/client';
import { supabase } from './supabase';

export interface ApiResult<T = any> {
  ok: boolean;
  status: number;
  code?: string;
  message?: string;
  data?: T;
}

/** Memanggil Edge Function `api` dengan JWT pengguna. Tidak pernah mengirim secret. */
export async function callApi<T = any>(path: string, body: unknown): Promise<ApiResult<T>> {
  if (UI_PREVIEW) return previewApi(path, body) as Promise<ApiResult<T>>;
  if (!isConfigured) return { ok: false, status: 0, code: 'NOT_CONFIGURED', message: 'Server WasteUp belum dikonfigurasi.' };
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { ok: false, status: 401, code: 'UNAUTHORIZED', message: 'Silakan masuk lagi.' };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.ok === false) {
      return { ok: false, status: res.status, code: json.code, message: json.message ?? 'Permintaan gagal.', data: json as T };
    }
    return { ok: true, status: res.status, data: json as T };
  } catch {
    return { ok: false, status: 0, code: 'NETWORK', message: 'Tidak ada koneksi ke server. Periksa internet kamu.' };
  }
}
