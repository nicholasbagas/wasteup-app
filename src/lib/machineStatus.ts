import type { Machine } from './types';
import { colors } from '@/theme';

/**
 * SATU sumber status mesin untuk semua layar (pin & pop-up peta, legenda, daftar, Beranda, detail mesin).
 * Urutan prioritas: Nonaktif > Perawatan > Penuh > Offline > Tersedia.
 * "Tersedia" hanya bila mesin aktif, tidak penuh, DAN online (heartbeat < 2 menit).
 */
export type MachineStatusKey = 'available' | 'offline' | 'full' | 'maintenance' | 'inactive';

export interface MachineStatus {
  key: MachineStatusKey;
  label: string;
  color: string;
  pill: 'green' | 'gray' | 'red' | 'yellow';
}

const ONLINE_WINDOW_MS = 2 * 60 * 1000;

export function isMachineOnline(m: Pick<Machine, 'last_seen_at'> & { is_online?: boolean }, now = Date.now()): boolean {
  if (typeof m.is_online === 'boolean') return m.is_online;
  return !!m.last_seen_at && now - new Date(m.last_seen_at).getTime() < ONLINE_WINDOW_MS;
}

export const MACHINE_STATUS: Record<MachineStatusKey, MachineStatus> = {
  available: { key: 'available', label: 'Tersedia', color: colors.primary, pill: 'green' },
  offline: { key: 'offline', label: 'Offline', color: colors.textFaint, pill: 'gray' },
  full: { key: 'full', label: 'Penuh', color: colors.danger, pill: 'red' },
  maintenance: { key: 'maintenance', label: 'Perawatan', color: colors.warning, pill: 'yellow' },
  inactive: { key: 'inactive', label: 'Nonaktif', color: colors.textFaint, pill: 'gray' },
};

export function machineStatus(m: Pick<Machine, 'operational_status' | 'last_seen_at'> & { is_online?: boolean }, now = Date.now()): MachineStatus {
  if (m.operational_status === 'inactive') return MACHINE_STATUS.inactive;
  if (m.operational_status === 'maintenance') return MACHINE_STATUS.maintenance;
  if (m.operational_status === 'full') return MACHINE_STATUS.full;
  if (!isMachineOnline(m, now)) return MACHINE_STATUS.offline;
  return MACHINE_STATUS.available;
}

/** Urutan legenda peta. */
export const MACHINE_LEGEND: MachineStatusKey[] = ['available', 'full', 'maintenance', 'offline'];
