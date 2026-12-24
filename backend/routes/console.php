<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Tugas terjadwal otomatis SportField (F-SYS-01)
Schedule::command('bookings:release-expired')->everyMinute()->withoutOverlapping();
Schedule::command('bookings:complete-past')->hourly()->withoutOverlapping();
Schedule::command('members:deactivate-expired')->dailyAt('00:05')->withoutOverlapping();
Schedule::command('schedules:sync --days=150')->dailyAt('01:00')->withoutOverlapping();
