-- Kategori hadiah ketiga "Hadiah lain" (makalah, prinsip Penukaran fleksibel: e-wallet, voucher, DAN hadiah lain).
-- Hanya data katalog: alur redeem_reward, potong poin, dan proses manual admin tetap sama.
-- Tujuan pengiriman tetap 'phone' (mis. pulsa) atau 'email' (mis. bukti donasi).
alter table public.rewards drop constraint if exists rewards_category_check;
alter table public.rewards add constraint rewards_category_check check (category in ('ewallet','voucher','other'));
