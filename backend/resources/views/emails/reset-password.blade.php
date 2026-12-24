<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Reset Password - SportField</title>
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
                <p>Kami menerima permintaan untuk mereset password akun SportField Anda. Klik tombol di bawah ini untuk membuat password baru:</p>
                <div style="text-align: center; margin: 28px 0;">
                    <a href="{{ $resetUrl }}" style="background-color: #0b63d6; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: bold; display: inline-block;">
                        Reset Password
                    </a>
                </div>
                <p style="font-size: 13px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px;">
                    Link ini hanya berlaku selama <strong>10 menit</strong>. Jika Anda tidak meminta reset password, abaikan email ini.
                </p>
                <p style="margin-bottom: 0;">Salam,<br><strong>Tim SportField</strong></p>
            </div>
        </div>
        <p style="text-align: center; font-size: 12px; color: #94a3b8; margin-top: 16px;">
            &copy; {{ date('Y') }} SportField. All rights reserved.
        </p>
    </div>
</body>
</html>
