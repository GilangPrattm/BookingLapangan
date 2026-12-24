<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Kode Verifikasi - SportField</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a; margin: 0; padding: 0; background-color: #f6f8fb;">
    <div style="max-width: 600px; margin: 24px auto; padding: 0 16px;">
        <div style="background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0;">
            <div style="background: linear-gradient(135deg, #0b63d6, #094ea8); padding: 24px; text-align: center;">
                <h1 style="color: #ffffff; margin: 0; font-size: 24px;">SportField</h1>
                <p style="color: #e7f0ff; margin: 4px 0 0; font-size: 13px;">Booking Lapangan Badminton Online</p>
            </div>
            <div style="padding: 32px 24px;">
                <p>Halo <strong>{{ $nama }}</strong>,</p>
                <p>
                    @if ($isResend)
                        Kami menerima permintaan kirim ulang kode verifikasi akun Anda.
                    @else
                        Terima kasih telah mendaftar di <strong>SportField</strong>.
                    @endif
                    Masukkan kode OTP berikut untuk mengaktifkan akun Anda:
                </p>
                <div style="background-color: #e7f0ff; border: 2px dashed #0b63d6; border-radius: 10px; text-align: center; padding: 18px; margin: 24px 0;">
                    <span style="font-size: 32px; font-weight: bold; color: #0b63d6; letter-spacing: 6px; display: block;">{{ $otpCode }}</span>
                    <div style="font-size: 12px; color: #475569; margin-top: 6px;">Kode berlaku selama 10 menit</div>
                </div>
                <p style="font-size: 13px; color: #64748b;">Jika Anda tidak merasa meminta kode ini, silakan abaikan email ini.</p>
                <p style="margin-bottom: 0;">Salam,<br><strong>Tim SportField</strong></p>
            </div>
        </div>
        <p style="text-align: center; font-size: 12px; color: #94a3b8; margin-top: 16px;">
            &copy; {{ date('Y') }} SportField. All rights reserved.
        </p>
    </div>
</body>
</html>
