export interface ApiMeta {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
  summary?: Record<string, unknown>;
}

export interface ApiEnvelope<T> {
  message: string;
  data: T;
  meta?: ApiMeta;
}

export interface ActiveMemberSummary {
  id: number;
  kode_member: string;
  lapangan_id: number;
  durasi_bulan: number;
  tanggal_mulai: string | null;
  tanggal_berakhir: string | null;
  status: string;
}

export interface User {
  id: number;
  nama: string;
  username: string;
  email: string;
  no_hp: string | null;
  foto_profil: string | null;
  pekerjaan: string | null;
  pekerjaan_lain: string | null;
  role: 'admin' | 'member' | 'user';
  status: 'aktif' | 'nonaktif';
  is_verified: boolean;
  is_member_active: boolean;
  active_member: ActiveMemberSummary | null;
  last_login_at: string | null;
  created_at: string | null;
}

export interface WebConfig {
  total_lapangan: number;
  jam_operasional: string;
  min_dp_persen: number;
}

export interface Lapangan {
  id: number;
  nama_lapangan: string;
  tipe: string;
  harga_per_jam: number;
  harga_per_jam_member: number;
  deskripsi: string | null;
  foto: string | null;
  status: 'aktif' | 'nonaktif';
}

export interface Fasilitas {
  id: number;
  icon: string;
  nama: string;
  deskripsi: string | null;
}

export interface Testimoni {
  id: number;
  nama: string;
  peran: string;
  kategori: string;
  rating: number;
  pesan: string;
  is_anonim: boolean;
  created_at: string | null;
}

export interface Faq {
  id: number;
  pertanyaan: string;
  jawaban: string;
}

export interface Produk {
  id: number;
  nama_produk: string;
  harga: number;
  kategori: string | null;
  deskripsi: string | null;
  foto: string | null;
  status: 'aktif' | 'nonaktif';
}

export interface PublicHomeData {
  web_config: WebConfig;
  lapangans: Lapangan[];
  fasilitas: Fasilitas[];
  testimoni: Testimoni[];
  faqs: Faq[];
}

export type SlotStatus =
  | 'tersedia'
  | 'dibooking'
  | 'hold_orang_lain'
  | 'hold_saya'
  | 'lewat';

export interface CourtSlot {
  jadwal_detail_id: number;
  jadwal_waktu_id: number;
  jam_mulai: string;
  jam_selesai: string;
  jam_display: string;
  harga: number;
  status: SlotStatus;
}

export interface CourtSlotsResponse {
  lapangan: Omit<Lapangan, 'status'>;
  tanggal: string;
  mode: 'reguler' | 'member';
  min_date: string;
  max_date: string | null;
  hari_status: string;
  hari?: string;
  message: string | null;
  available_count: number;
  slots: CourtSlot[];
}

export interface HoldBookingSlot {
  detail_booking_id?: number;
  jadwal_detail_id?: number;
  jadwal_waktu_id: number;
  jam: string;
  harga: number;
}

export interface HoldBookingGroup {
  id: number;
  kode_booking: string;
  lapangan_id: number;
  nama_lapangan: string | null;
  tanggal: string;
  total_amount: number;
  status: string;
  expired_at: string | null;
  slots: HoldBookingSlot[];
}

export interface ActiveHoldResponse {
  bookings: HoldBookingGroup[];
  grand_total_sewa: number;
  dp_percentage?: number;
  hold_minutes?: number;
  expired_at: string | null;
  remaining_seconds: number;
}

export interface HoldPaymentResult {
  booking_ids: number[];
  total_sewa: number;
  total_produk: number;
  grand_total: number;
  payment_type: 'lunas' | 'dp';
  metode_pembayaran: 'qris' | 'bca' | 'mandiri';
  amount_submitted: number;
  remaining_estimate: number;
  payment_status: string;
  produk: {
    produk_id: number;
    nama_produk_snapshot: string;
    harga_satuan: number;
    qty: number;
    subtotal: number;
  }[];
}

export interface MemberHoldSlotItem {
  jadwal_detail_id: number;
  jadwal_waktu_id: number;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  jam_display: string;
}

export interface MemberActiveHold {
  lapangan_id: number | null;
  nama_lapangan: string | null;
  expired_at: string | null;
  remaining_seconds: number;
  estimated_total: number;
  slots: MemberHoldSlotItem[];
}

export interface MemberStatusResponse {
  status: 'none' | 'pending' | 'aktif';
  member: {
    id: number;
    kode_member: string;
    nama_lapangan: string | null;
    durasi_bulan: number;
    tanggal_mulai: string | null;
    tanggal_berakhir: string | null;
    status: string;
  } | null;
  hold_minutes: number;
  active_hold: MemberActiveHold;
}

export interface UserDashboardResponse {
  is_member_active: boolean;
  active_member: {
    id: number;
    kode_member: string;
    nama_lapangan: string | null;
    durasi_bulan: number;
    tanggal_mulai: string | null;
    tanggal_berakhir: string | null;
    status: string;
  } | null;
  stats: {
    total_order: number;
    jadwal_aktif: number;
    total_durasi_jam: number;
    total_pengeluaran: number;
  };
  activity_chart: { bulan: string; total: number }[];
  next_booking: {
    id: number;
    kode_booking: string;
    nama_lapangan: string | null;
    tanggal: string;
    jam_mulai: string;
    jam_selesai: string;
    status: string;
    payment_status: string;
  } | null;
  favorite_fields: {
    lapangan_id: number;
    nama_lapangan: string | null;
    tipe: string | null;
    total_booking: number;
  }[];
}

export interface RegularBookingSessionItem {
  detail_booking_id: number;
  booking_id: number;
  kode_booking: string;
  lapangan_id: number;
  nama_lapangan: string | null;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  jam_display: string;
  harga_sesi: number;
  status_sesi: 'aktif' | 'dibatalkan';
  status_booking: string;
  payment_status: string;
  total_amount: number;
  dp_amount: number;
  remaining_amount: number;
  sudah_ubah: boolean;
  status_pembatalan: 'pending' | 'approved' | 'rejected' | null;
  can_reschedule: boolean;
  can_cancel: boolean;
  refund_estimate: number;
}

export interface RegularBookingDetailResponse {
  id: number;
  kode_booking: string;
  pemesan: string | null;
  nama_lapangan: string | null;
  tanggal: string;
  status_booking: string;
  payment_status: string;
  payment_method: string | null;
  total_amount: number;
  dp_amount: number;
  remaining_amount: number;
  alasan_penolakan: string | null;
  qr_payload: string | null;
  slots: {
    detail_booking_id: number;
    jam_display: string;
    harga: number;
    status: string;
    refund: {
      id: number;
      status: string;
      jumlah_refund: number;
      keterangan: string | null;
      bukti_refund_url: string | null;
    } | null;
  }[];
  produk: {
    nama_produk: string;
    harga_satuan: number;
    qty: number;
    subtotal: number;
  }[];
  pembayarans: {
    id: number;
    tipe: string;
    amount: number;
    method: string;
    status_verifikasi: string;
    bukti_url: string | null;
  }[];
}

export interface MemberHistorySummary {
  id: number;
  kode_member: string;
  lapangan_id: number;
  nama_lapangan: string | null;
  durasi_bulan: number;
  tanggal_mulai: string | null;
  tanggal_berakhir: string | null;
  total_bayar: number;
  status: 'pending' | 'aktif' | 'nonaktif' | 'ditolak';
  alasan_penolakan: string | null;
  total_sesi: number;
  used_reschedule: number;
  sisa_ubah: number;
}

export interface MemberDetailResponse {
  id: number;
  kode_member: string;
  pemesan: string | null;
  lapangan_id: number;
  nama_lapangan: string | null;
  durasi_bulan: number;
  tanggal_mulai: string | null;
  tanggal_berakhir: string | null;
  total_bayar: number;
  status: 'pending' | 'aktif' | 'nonaktif' | 'ditolak';
  alasan_penolakan: string | null;
  used_reschedule: number;
  sisa_ubah: number;
  qr_payload: string | null;
  jadwal_list: {
    member_jadwal_id: number;
    tanggal: string;
    jam_mulai: string;
    jam_selesai: string;
    jam_display: string;
    status: string;
  }[];
}

export interface AdminNotificationCounts {
  pending_pembayaran: number;
  pending_pembatalan: number;
  pending_member: number;
  total_pending: number;
}

export interface AdminDashboardResponse {
  kpi: {
    total_lapangan: number;
    total_user: number;
    total_member_aktif: number;
    booking_hari_ini: number;
    pemasukan_bulan_ini: number;
    pengeluaran_bulan_ini: number;
    saldo_bulan_ini: number;
  };
  notifications: AdminNotificationCounts;
  charts: {
    tahun: number;
    booking_bulanan: { bulan: string; total: number }[];
    keuangan_bulanan: {
      bulan: string;
      pemasukan: number;
      pengeluaran: number;
      saldo: number;
    }[];
    status_pie: { status: string; total: number }[];
  };
  recent_bookings: {
    id: number;
    kode_booking: string;
    nama_user: string;
    nama_lapangan: string | null;
    tanggal: string | null;
    status: string;
    payment_status: string;
    total_amount: number;
  }[];
}
