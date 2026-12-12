/**
 * Lencana pencapaian (prinsip "Pengakuan sosial" di makalah WasteUp).
 * Murni tampilan: dihitung dari setoran yang DITERIMA mesin dan penukaran yang SELESAI milik pengguna sendiri.
 * Tidak menambah poin dan tidak mengubah saldo.
 */

export type BadgeKey = 'first' | 'b10' | 'b100' | 'streak4' | 'redeem1';

export interface Badge {
  key: BadgeKey;
  title: string;
  desc: string;
  icon: string;
  earned: boolean;
  /** Kemajuan 0..1 untuk lencana yang belum didapat. */
  progress: number;
  /** Teks kemajuan, mis. "7/10 botol". */
  progressText: string;
}

/** Senin pukul 00.00 WIB minggu itu, sebagai nomor minggu (hari sejak epoch ÷ 7). */
export function weekIndexWIB(iso: string): number {
  const wib = new Date(new Date(iso).getTime() + 7 * 3600_000);
  const day = Math.floor(wib.getTime() / 86_400_000); // hari sejak 1970-01-01 (Kamis)
  // 1970-01-01 adalah Kamis; geser supaya minggu dimulai hari Senin.
  return Math.floor((day + 3) / 7);
}

/** Rangkaian minggu berturut-turut terpanjang yang punya minimal satu setoran diterima. */
export function longestWeekStreak(dates: string[]): number {
  const weeks = Array.from(new Set(dates.map(weekIndexWIB))).sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < weeks.length; i++) {
    run = i > 0 && weeks[i] === weeks[i - 1] + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

export function computeBadges(input: {
  acceptedDeposits: { created_at: string }[];
  completedRedemptions: number;
}): Badge[] {
  const n = input.acceptedDeposits.length;
  const streak = longestWeekStreak(input.acceptedDeposits.map((d) => d.created_at));
  const count = (target: number, unit: string) => ({
    earned: n >= target, progress: Math.min(1, n / target), progressText: `${Math.min(n, target)}/${target} ${unit}`,
  });
  return [
    { key: 'first', title: 'Setoran pertama', desc: 'Botol pertamamu diterima mesin.', icon: 'leaf', ...count(1, 'botol') },
    { key: 'b10', title: 'Pemilah rajin', desc: '10 botol diterima mesin.', icon: 'water', ...count(10, 'botol') },
    { key: 'b100', title: 'Pahlawan botol', desc: '100 botol diterima mesin.', icon: 'ribbon', ...count(100, 'botol') },
    {
      key: 'streak4', title: '4 minggu berturut-turut', desc: 'Setor minimal sekali setiap minggu selama 4 minggu.', icon: 'flame',
      earned: streak >= 4, progress: Math.min(1, streak / 4), progressText: `${Math.min(streak, 4)}/4 minggu`,
    },
    {
      key: 'redeem1', title: 'Tukar pertama', desc: 'Penukaran poin pertamamu selesai diproses.', icon: 'gift',
      earned: input.completedRedemptions >= 1, progress: Math.min(1, input.completedRedemptions), progressText: `${Math.min(input.completedRedemptions, 1)}/1 penukaran`,
    },
  ];
}
