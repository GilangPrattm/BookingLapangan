<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Verifikasi Email Akun SportField</title>
</head>
<body style="font-family: Arial, sans-serif; background-color: #f4f7fb; padding: 24px; color: #0f172a;">
    <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 14px; padding: 32px; border: 1px solid #dbeafe;">
        <h2 style="margin-top: 0; color: #0056b3;">SportField Badminton</h2>
        <p>Halo <strong>{{ $nama }}</strong>,</p>
        <p>
            {{ $isResend ? 'Berikut link verifikasi baru untuk mengaktifkan akun SportField Anda:' : 'Terima kasih telah mendaftar di SportField! Klik tombol di bawah ini untuk memverifikasi alamat email dan mengaktifkan akun Anda secara otomatis:' }}
        </p>

        <div style="text-align: center; margin: 28px 0;">
            <a href="{{ $verifyUrl }}"
               style="display: inline-block; background-color: #0056b3; color: #ffffff; text-decoration: none; font-weight: bold; padding: 14px 28px; border-radius: 10px; font-size: 15px;">
                Verifikasi Email Sekarang
            </a>
        </div>

        <p style="font-size: 13px; color: #475569;">
            Jika tombol di atas tidak berfungsi, salin dan tempel tautan berikut ke browser Anda:
        </p>
        <p style="font-size: 12px; color: #0056b3; word-break: break-all; background: #eff6ff; padding: 10px 12px; border-radius: 8px;">
            {{ $verifyUrl }}
        </p>

        <p style="font-size: 14px; color: #475569;">
            Link verifikasi ini berlaku selama <strong>60 menit</strong>. Abaikan email ini jika Anda tidak merasa mendaftar di SportField.
        </p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;">
        <p style="font-size: 12px; color: #94a3b8; margin-bottom: 0;">SportField Arena — Sistem Booking Lapangan Badminton</p>
    </div>
</body>
</html>
