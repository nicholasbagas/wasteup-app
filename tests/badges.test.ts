/// <reference types="jest" />
/** Unit test lencana pencapaian (tampilan saja, tidak mengubah poin). */
import { computeBadges, longestWeekStreak, weekIndexWIB } from '../src/lib/badges';

describe('weekIndexWIB', () => {
  it('minggu dimulai Senin 00.00 WIB', () => {
    // Minggu 6 Des 2026 23.59 WIB vs Senin 7 Des 2026 00.00 WIB
    expect(weekIndexWIB('2026-12-06T16:59:00Z')).toBe(weekIndexWIB('2026-11-30T00:00:00+07:00'));
    expect(weekIndexWIB('2026-12-06T17:00:00Z')).toBe(weekIndexWIB('2026-11-30T00:00:00+07:00') + 1);
  });
});

describe('longestWeekStreak', () => {
  it('kosong = 0', () => expect(longestWeekStreak([])).toBe(0));
  it('banyak setoran di minggu yang sama = 1', () => {
    expect(longestWeekStreak(['2026-12-07T03:00:00Z', '2026-12-08T03:00:00Z', '2026-12-10T03:00:00Z'])).toBe(1);
  });
  it('4 minggu berturut-turut walau urutan acak', () => {
    expect(longestWeekStreak(['2026-12-28T03:00:00Z', '2026-12-07T03:00:00Z', '2026-12-21T03:00:00Z', '2026-12-14T03:00:00Z'])).toBe(4);
  });
  it('minggu yang bolong memutus rangkaian', () => {
    expect(longestWeekStreak(['2026-12-07T03:00:00Z', '2026-12-14T03:00:00Z', '2026-12-28T03:00:00Z'])).toBe(2);
  });
});

describe('computeBadges', () => {
  it('pengguna baru belum punya lencana', () => {
    const b = computeBadges({ acceptedDeposits: [], completedRedemptions: 0 });
    expect(b.every((x) => !x.earned)).toBe(true);
    expect(b.find((x) => x.key === 'b10')!.progressText).toBe('0/10 botol');
  });
  it('12 botol + 1 penukaran selesai', () => {
    const deps = Array.from({ length: 12 }, () => ({ created_at: '2026-12-07T03:00:00Z' }));
    const b = Object.fromEntries(computeBadges({ acceptedDeposits: deps, completedRedemptions: 1 }).map((x) => [x.key, x]));
    expect(b.first.earned && b.b10.earned && b.redeem1.earned).toBe(true);
    expect(b.b100.earned).toBe(false);
    expect(b.b100.progressText).toBe('12/100 botol');
    expect(b.streak4.progressText).toBe('1/4 minggu');
  });
});
