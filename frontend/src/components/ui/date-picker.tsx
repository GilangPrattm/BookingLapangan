'use client';

import * as React from 'react';
import {
  addDays,
  addMonths,
  addYears,
  differenceInCalendarDays,
  format,
  isAfter,
  isBefore,
  isValid,
  parse,
  startOfDay,
  subYears,
} from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { cn } from 'cn';
import { CalendarDays, ChevronDown, X } from 'lucide-react';
import type { Matcher } from 'react-day-picker';
import { Button } from '@/components/ui/button';
import { Calendar, type CalendarTone } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

function parseIsoDateLocal(value?: string | null): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }
  const parsed = parse(value, 'yyyy-MM-dd', new Date());
  return isValid(parsed) ? startOfDay(parsed) : undefined;
}

function toIsoDateLocal(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  disabled?: boolean;
  clearable?: boolean;
  tone?: CalendarTone;
  size?: 'sm' | 'default';
  displayFormat?: 'short' | 'long';
  align?: 'start' | 'center' | 'end';
  captionLayout?: 'label' | 'dropdown';
  showQuickActions?: boolean;
  className?: string;
  'aria-label'?: string;
}

export function DatePicker({
  id,
  value,
  onChange,
  min,
  max,
  placeholder = 'Pilih tanggal...',
  disabled = false,
  clearable = false,
  tone = 'blue',
  size = 'default',
  displayFormat = 'long',
  align = 'start',
  captionLayout,
  showQuickActions = true,
  className,
  'aria-label': ariaLabel,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);

  const selectedDate = React.useMemo(() => parseIsoDateLocal(value), [value]);
  const minDate = React.useMemo(() => parseIsoDateLocal(min), [min]);
  const maxDate = React.useMemo(() => parseIsoDateLocal(max), [max]);

  const today = React.useMemo(() => startOfDay(new Date()), []);
  const tomorrow = React.useMemo(() => addDays(today, 1), [today]);

  // Sinkronkan bulan yang tampil tepat saat popover dibuka (hindari setState di useEffect)
  const [month, setMonth] = React.useState<Date>(
    () => selectedDate ?? minDate ?? today
  );

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setMonth(selectedDate ?? minDate ?? today);
    }
    setOpen(nextOpen);
  };

  const disabledMatchers = React.useMemo<Matcher[]>(() => {
    const list: Matcher[] = [];
    if (minDate) list.push({ before: minDate });
    if (maxDate) list.push({ after: maxDate });
    return list;
  }, [minDate, maxDate]);

  const isDateAllowed = React.useCallback(
    (date: Date) => {
      const normalized = startOfDay(date);
      if (minDate && isBefore(normalized, minDate)) return false;
      if (maxDate && isAfter(normalized, maxDate)) return false;
      return true;
    },
    [minDate, maxDate]
  );

  const todayAllowed = isDateAllowed(today);
  const tomorrowAllowed = isDateAllowed(tomorrow);

  // Otomatis pakai label bersih jika rentang tanggal sempit (<= 45 hari),
  // dan pakai dropdown bulan+tahun jika rentang lebar atau bebas.
  const effectiveCaptionLayout = React.useMemo(() => {
    if (captionLayout) return captionLayout;
    if (minDate && maxDate) {
      const diff = differenceInCalendarDays(maxDate, minDate);
      if (diff <= 45) return 'label';
    }
    return 'dropdown';
  }, [captionLayout, minDate, maxDate]);

  const startMonth = React.useMemo(
    () => minDate ?? subYears(today, 3),
    [minDate, today]
  );
  const endMonth = React.useMemo(
    () => maxDate ?? addMonths(addYears(today, 2), 11),
    [maxDate, today]
  );

  const formattedDisplay = React.useMemo(() => {
    if (!selectedDate) return null;
    if (displayFormat === 'short') {
      return format(selectedDate, 'dd MMM yyyy', { locale: idLocale });
    }
    return format(selectedDate, 'EEE, dd MMM yyyy', { locale: idLocale });
  }, [selectedDate, displayFormat]);

  const handleSelect = (picked: Date | undefined) => {
    if (!picked) {
      if (clearable) {
        onChange('');
        setOpen(false);
      }
      return;
    }
    onChange(toIsoDateLocal(picked));
    setOpen(false);
  };

  const handleQuickPick = (target: Date) => {
    if (!isDateAllowed(target)) return;
    onChange(toIsoDateLocal(target));
    setMonth(target);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <div className={cn('relative inline-flex w-full items-center', className)}>
        <PopoverTrigger
          id={id}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel ?? placeholder}
          className={cn(
            'group/dp flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border bg-white text-left transition-all duration-200 outline-none select-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-55',
            size === 'sm' ? 'h-9 px-2.5 text-xs' : 'h-10 px-3 text-sm',
            tone === 'blue'
              ? 'border-slate-200 hover:border-[#0b63d6]/50 hover:bg-[#f8fbff] focus-visible:border-[#0b63d6] focus-visible:ring-3 focus-visible:ring-[#0b63d6]/15 data-popup-open:border-[#0b63d6] data-popup-open:ring-3 data-popup-open:ring-[#0b63d6]/15'
              : 'border-amber-200/90 hover:border-[#d97706]/60 hover:bg-amber-50/40 focus-visible:border-[#d97706] focus-visible:ring-3 focus-visible:ring-amber-500/20 data-popup-open:border-[#d97706] data-popup-open:ring-3 data-popup-open:ring-amber-500/20',
            clearable && value ? 'pr-8' : ''
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            <span
              className={cn(
                'flex shrink-0 items-center justify-center rounded-lg transition-colors',
                size === 'sm' ? 'h-6 w-6' : 'h-6.5 w-6.5',
                tone === 'blue'
                  ? 'bg-[#e7f0ff] text-[#0b63d6] group-hover/dp:bg-[#0b63d6] group-hover/dp:text-white'
                  : 'bg-amber-100 text-[#d97706] group-hover/dp:bg-[#d97706] group-hover/dp:text-white'
              )}
            >
              <CalendarDays className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
            </span>
            <span
              className={cn(
                'truncate font-medium',
                formattedDisplay ? 'text-slate-800' : 'text-slate-400'
              )}
            >
              {formattedDisplay ?? placeholder}
            </span>
          </span>

          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-200 group-data-popup-open/dp:rotate-180',
              tone === 'blue'
                ? 'group-hover/dp:text-[#0b63d6]'
                : 'group-hover/dp:text-[#d97706]'
            )}
          />
        </PopoverTrigger>

        {clearable && value && !disabled && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            aria-label="Hapus tanggal"
            className="absolute right-7.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      <PopoverContent align={align} sideOffset={6} className="w-auto p-3">
        {/* Header Ringkas */}
        <div
          className={cn(
            'flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-xs',
            tone === 'blue'
              ? 'bg-[#f4f8ff] text-[#094ea8]'
              : 'bg-amber-50/90 text-[#92400e]'
          )}
        >
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-wider uppercase opacity-70">
              Tanggal Dipilih
            </p>
            <p className="truncate font-heading text-xs font-bold">
              {selectedDate
                ? format(selectedDate, 'EEEE, dd MMMM yyyy', {
                    locale: idLocale,
                  })
                : 'Belum dipilih'}
            </p>
          </div>
          {minDate && maxDate && (
            <span
              className={cn(
                'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                tone === 'blue'
                  ? 'bg-white text-[#0b63d6] ring-1 ring-blue-200/70'
                  : 'bg-white text-[#b45309] ring-1 ring-amber-200'
              )}
            >
              Terbatas
            </span>
          )}
        </div>

        <Calendar
          mode="single"
          tone={tone}
          selected={selectedDate}
          onSelect={handleSelect}
          month={month}
          onMonthChange={setMonth}
          disabled={disabledMatchers}
          captionLayout={effectiveCaptionLayout}
          startMonth={startMonth}
          endMonth={endMonth}
          fixedWeeks
        />

        {showQuickActions && (todayAllowed || tomorrowAllowed || (clearable && value)) && (
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
            <div className="flex items-center gap-1.5">
              {todayAllowed && (
                <Button
                  type="button"
                  size="xs"
                  variant={tone === 'vip' ? 'outline' : 'secondary'}
                  className={cn(
                    'rounded-lg text-[11px]',
                    tone === 'vip' &&
                      'border-amber-200 bg-amber-50 text-[#b45309] hover:border-amber-300 hover:bg-amber-100'
                  )}
                  onClick={() => handleQuickPick(today)}
                >
                  Hari Ini
                </Button>
              )}
              {tomorrowAllowed && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  className="rounded-lg text-[11px]"
                  onClick={() => handleQuickPick(tomorrow)}
                >
                  Besok
                </Button>
              )}
            </div>

            {clearable && value && (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className="rounded-lg text-[11px] text-slate-500 hover:text-red-600"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
              >
                Reset
              </Button>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
