export interface Profile {
  id: string;
  full_name: string;
  username: string | null;
  email: string | null;
  avatar_url: string | null;
  notify_push: boolean;
  /** false = tidak tampil di papan peringkat (diatur sendiri di Pengaturan). */
  show_on_leaderboard?: boolean;
  created_at: string;
}
export interface Wallet {
  user_id: string;
  balance: number;
  total_earned: number;
  total_spent: number;
  total_bottles: number;
  total_weight_g: number;
  updated_at: string;
}
export interface Machine {
  id: string;
  machine_code: string;
  machine_name: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  online_status: string;
  last_seen_at: string | null;
  fill_percentage: number;
  operational_status: 'active' | 'full' | 'maintenance' | 'inactive';
  firmware_version: string | null;
  is_online?: boolean;
}
export interface SessionRow {
  id: string;
  user_id: string | null;
  machine_id: string;
  origin: 'app' | 'anonymous';
  session_status: 'pending' | 'active' | 'ended' | 'expired';
  started_at: string;
  activated_at: string | null;
  ended_at: string | null;
  end_reason: string | null;
  last_activity_at: string;
  total_bottles: number;
  total_rejected: number;
  total_weight: number;
  total_volume: number;
  total_points: number;
}
export interface Deposit {
  id: string;
  local_id: string;
  session_id: string;
  user_id: string | null;
  machine_id: string;
  barcode: string | null;
  product_id: string | null;
  material: string | null;
  volume_ml: number | null;
  weight_g: number | null;
  weight_used_g: number | null;
  diameter_mm: number | null;
  barcode_read: boolean;
  barcode_factor: number;
  campaign_multiplier: number;
  metal_detected: boolean;
  accepted: boolean;
  rejection_code: string | null;
  rejection_reason: string | null;
  points: number;
  status: 'pending' | 'success' | 'rejected' | 'awaiting_sync';
  flagged: boolean;
  flag_reason: string | null;
  measured_at: string | null;
  created_at: string;
  machines?: { machine_name: string; machine_code: string } | null;
  products?: { product_name: string } | null;
}
export interface LedgerRow {
  id: string;
  user_id: string;
  transaction_type: 'deposit' | 'claim' | 'admin_adjustment' | 'redeem' | 'redeem_refund';
  reference_id: string;
  points_change: number;
  balance_after: number;
  note: string | null;
  created_at: string;
  /** Nomor urut yang selalu naik; pemecah urutan bila created_at sama (satu struk = satu transaksi DB). */
  seq?: number;
}
/** Baris view wallet_activity: kredit setoran digabung per struk/sesi; transaksi lain satu baris. */
export interface WalletActivity {
  group_key: string;
  user_id: string;
  kind: 'deposit' | 'admin_adjustment' | 'redeem' | 'redeem_refund';
  session_id: string | null;
  points: number;
  bottles: number;
  created_at: string;
  last_seq: number;
  balance_after: number;
  reference_id: string;
  note: string | null;
  machine_name: string | null;
}

export type RewardCategory = 'ewallet' | 'voucher' | 'other';
export interface Reward {
  id: string;
  category: RewardCategory;
  provider: string;
  title: string;
  nominal_rp: number;
  cost_points: number;
  target_kind: 'phone' | 'email';
  brand_color: string;
  image_url: string | null;
  description: string;
  stock: number | null;
  active_status: boolean;
  sort_order: number;
}
export interface Redemption {
  id: string;
  user_id: string;
  reward_id: string;
  reward_snapshot: { category: RewardCategory; provider: string; title: string; nominal_rp: number; cost_points: number; brand_color: string; target_kind: 'phone' | 'email' };
  points: number;
  target: string;
  status: 'processing' | 'completed' | 'rejected';
  voucher_code: string | null;
  admin_note: string | null;
  processed_at: string | null;
  created_at: string;
}

export type PickupStatus = 'waiting' | 'assigned' | 'ready' | 'cancelled';
export interface PickupRequest {
  id: string;
  code: string;
  user_id: string;
  address: string;
  address_note: string | null;
  phone: string;
  time_slot: 'morning' | 'afternoon';
  status: PickupStatus;
  officer_name: string | null;
  verified_weight_kg: number | null;
  officer_note: string | null;
  cancel_reason: string | null;
  cancelled_by: 'user' | 'admin' | null;
  assigned_at: string | null;
  picked_up_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Hasil RPC leaderboard (supabase/migrations/20261211000000_feedback.sql). */
export type LeaderPeriod = 'month' | 'all';
export interface LeaderRow { rank: number; name: string; bottles: number; weight_g: number; me: boolean }
export interface LeaderboardData {
  period: LeaderPeriod;
  since: string | null;
  top: LeaderRow[];
  me: { rank: number | null; bottles: number; weight_g: number; show: boolean };
  impact: { bottles: number; machine_weight_g: number; pickup_kg: number; pickups: number };
  community: { bottles: number; machine_weight_g: number; pickup_kg: number; contributors: number };
}
/** Hasil RPC admin_impact_report: angka agregat per bulan (WIB). */
export interface ImpactReport {
  month_start: string; month_end: string;
  registered_users: number; active_users: number; regular_users: number;
  bottles: number; visits: number; anonymous_bottles: number;
  avg_visits_per_active: number | null; avg_bottles_per_active: number | null;
  machine_weight_kg: number; pickup_kg: number; pickups_done: number;
  redeemers: number; returned_after_redeem: number;
}
