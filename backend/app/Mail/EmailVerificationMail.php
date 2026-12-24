<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class EmailVerificationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $nama,
        public string $verifyUrl,
        public bool $isResend = false,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->isResend
                ? 'Link Verifikasi Baru Akun SportField'
                : 'Verifikasi Email Akun SportField Anda',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.verify-email',
        );
    }
}
