/**
 * Server API lokal untuk pengembangan TANPA Supabase: handler Edge Function yang sama,
 * terhubung langsung ke Postgres lokal. Token pengguna uji: "tok-<uuid>".
 *   PGURL=postgres://postgres@localhost:54329/wu deno run -A --node-modules-dir=none --no-config supabase/tests/local_server.ts
 */
import postgres from 'npm:postgres@3';
import { handle } from '../functions/api/handler.ts';

const sql = postgres(Deno.env.get('PGURL') ?? 'postgres://postgres@localhost:54329/wu', { onnotice: () => {} });
const port = Number(Deno.env.get('PORT') ?? 54321);

function placeholder(k: string, i: number, v: unknown): string {
  const cast = v !== null && typeof v === 'object' ? '::jsonb' : '';
  return k + ' => $' + String(i + 1) + cast;
}

Deno.serve({ port }, (req) => handle(req, {
  rpc: async (fn, args) => {
    const keys = Object.keys(args);
    const call = keys.map((k, i) => placeholder(k, i, args[k])).join(', ');
    const rows = await sql.unsafe(`select * from public.${fn}(${call})`, keys.map((k) => args[k]) as any[]);
    if (rows.length === 1 && Object.keys(rows[0]).length === 1 && fn in rows[0]) return rows[0][fn];
    return rows;
  },
  getUserId: async (t) => (t.startsWith('tok-') ? t.slice(4) : null),
}));
