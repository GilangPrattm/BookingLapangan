<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OtpVerificationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $nama,
        public string $otpCode,
        public bool $isResend = false,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->isResend
                ? 'Kode Verifikasi Baru - SportField'
                : 'Kode Verifikasi Akun - SportField',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.otp',
        );
    }
}
