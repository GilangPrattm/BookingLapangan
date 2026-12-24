export interface AdminBookingListItem {
  id: number;
  kode_booking: string;
  tipe_booking: 'reguler' | 'manual' | 'member';
  user: {
    id: number;
    nama: string;
    username: string;
    no_hp: string | null;
  } | null;
  nama_lapangan: string | null;
  tanggal: string | null;
  status: string;
  payment_status: string;
  payment_method: string | null;
  dp_amount: number;
  total_amount: number;
  remaining_amount: number;
  total_sesi: number;
  created_at: string | null;
}

export interface AdminBookingDetail {
  id: number;
  kode_booking: string;
  tipe_booking: string;
  tanggal: string | null;
  status: string;
  payment_status: string;
  payment_method: string | null;
  dp_amount: number;
  total_amount: number;
  remaining_amount: number;
  alasan_penolakan: string | null;
  user: {
    id: number;
    nama: string;
    username: string;
    email: string;
    no_hp: string | null;
  } | null;
  lapangan: {
    id: number;
    nama_lapangan: string;
    tipe: string;
    harga_per_jam: number;
  } | null;
  slots: {
    id: number;
    jadwal_waktu_id: number;
    jam_display: string;
    harga: number;
    status: string;
    refund_status: string | null;
  }[];
  produk: {
    id: number;
    produk_id: number;
    nama_produk: string;
    harga_satuan: number;
    qty: number;
    subtotal: number;
  }[];
  pembayaran: {
    id: number;
    tipe: string;
    amount: number;
    method: string;
    status_verifikasi: string;
    bukti_url: string | null;
    verified_at: string | null;
  }[];
}

export interface AdminInvoiceData {
  nomor_invoice: string;
  tanggal_cetak: string;
  brand: string;
  customer: {
    nama: string;
    username: string | null;
    email: string | null;
    no_hp: string | null;
  };
  booking: {
    kode_booking: string;
    tipe_booking: string;
    tanggal_main: string | null;
    status: string;
    payment_status: string;
  };
  items: {
    deskripsi: string;
    qty: number;
    harga_satuan: number;
    subtotal: number;
  }[];
  total_sewa: number;
  total_produk: number;
  grand_total: number;
  total_dibayar: number;
  sisa_tagihan: number;
}

export interface AdminPembayaranItem {
  id: number;
  booking_id: number;
  kode_booking: string | null;
  nama_user: string | null;
  nama_lapangan: string | null;
  tipe: 'DP' | 'Pelunasan';
  amount: number;
  method: string;
  status_verifikasi: 'menunggu' | 'valid' | 'tidak_valid';
  bukti_url: string | null;
  verified_at: string | null;
  created_at: string | null;
}

export interface AdminPembatalanItem {
  id: number;
  detail_booking_id: number | null;
  nama_lapangan: string;
  tanggal_main: string | null;
  jam_main: string;
  nama_pengaju: string;
  bank_ewallet: string | null;
  nomor_rekening: string;
  atas_nama: string;
  jumlah_refund: number;
  status: 'pending' | 'approved' | 'rejected';
  keterangan: string | null;
  bukti_refund_url: string | null;
  requested_at: string | null;
  processed_at: string | null;
  processed_by: string | null;
}

export interface AdminMemberItem {
  id: number;
  kode_member: string;
  user: {
    id: number;
    nama: string;
    username: string;
    email: string;
    no_hp: string | null;
  } | null;
  lapangan: {
    id: number;
    nama_lapangan: string;
  } | null;
  durasi_bulan: number;
  tanggal_mulai: string | null;
  tanggal_berakhir: string | null;
  method: string;
  total_bayar: number;
  status: 'pending' | 'aktif' | 'nonaktif' | 'ditolak';
  alasan_penolakan: string | null;
  bukti_pembayaran_url: string | null;
  total_sesi: number;
  created_at: string | null;
}

export interface AdminMemberJadwalItem {
  id: number;
  member_id: number;
  kode_member: string | null;
  nama_user: string | null;
  nama_lapangan: string | null;
  tanggal_booking: string | null;
  jam_display: string;
  harga_per_jam_member: number;
  status: string;
}

export interface AdminKeuanganItem {
  id: number;
  tanggal: string | null;
  jenis: 'pemasukan' | 'pengeluaran';
  kategori: string;
  keterangan: string | null;
  jumlah: number;
  sumber: string | null;
  booking_id: number | null;
  pembayaran_id: number | null;
  pengeluaran_id: number | null;
  updated_by: string | null;
}

export interface AdminPengeluaranItem {
  id: number;
  tanggal: string | null;
  kategori: string;
  keterangan: string | null;
  jumlah: number;
  input_by: string | null;
  updated_by: string | null;
}

export interface AdminSaranItem {
  id: number;
  user_id: number | null;
  nama: string;
  email: string | null;
  kategori: string;
  rating: number;
  pesan: string;
  is_anonim: boolean;
  created_at: string | null;
}

export interface AdminUserItem {
  id: number;
  nama: string;
  username: string;
  email: string;
  no_hp: string | null;
  role: 'user' | 'member';
  status: string;
  is_verified: boolean;
  bookings_count: number;
  created_at: string | null;
}

export interface AdminAccountItem {
  id: number;
  nama: string;
  username: string;
  email: string;
  no_hp: string | null;
  status: 'aktif' | 'nonaktif';
  created_at: string | null;
}

export interface JamOperasionalItem {
  id: number;
  hari: string;
  jam_buka: string;
  jam_tutup: string;
}

export interface AdminJadwalWaktuItem {
  id: number;
  lapangan_id: number;
  nama_lapangan: string | null;
  jam_mulai: string;
  jam_selesai: string;
}

export interface AdminJadwalHarianItem {
  id: number;
  lapangan_id: number;
  nama_lapangan: string | null;
  tanggal: string | null;
  hari: string;
  status_hari: string;
}

export interface AdminSlotMatrixItem {
  id: number;
  jadwal_waktu_id: number;
  jam_mulai: string;
  jam_selesai: string;
  jam_display: string;
  status: 'tersedia' | 'hold' | 'dibooking';
  booking_id: number | null;
  kode_booking: string | null;
  member_jadwal_id: number | null;
  kode_member: string | null;
}

export interface AdminSyncLogItem {
  id: number;
  waktu_sinkron: string | null;
  jumlah_lapangan: number;
  jumlah_jadwal_harian: number;
  jumlah_jadwal_waktu: number;
  pesan: string;
}
