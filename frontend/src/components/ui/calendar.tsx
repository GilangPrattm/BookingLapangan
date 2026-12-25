"use client"

import * as React from "react"
import { cn } from "cn"
import {
  DayPicker,
  getDefaultClassNames,
  type DayButton,
  type Locale,
} from "react-day-picker"
import { id as idLocale } from "react-day-picker/locale"

import { Button, buttonVariants } from "@/components/ui/button"
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react"

export type CalendarTone = "blue" | "vip"

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = "label",
  buttonVariant = "ghost",
  tone = "blue",
  locale = idLocale,
  formatters,
  components,
  ...props
}: React.ComponentProps<typeof DayPicker> & {
  buttonVariant?: React.ComponentProps<typeof Button>["variant"]
  tone?: CalendarTone
}) {
  const defaultClassNames = getDefaultClassNames()

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn(
        "group/calendar bg-transparent p-1 [--cell-radius:0.75rem] [--cell-size:2.35rem]",
        String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
        String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
        className
      )}
      captionLayout={captionLayout}
      locale={locale}
      formatters={{
        formatMonthDropdown: (date) =>
          date.toLocaleString(locale?.code ?? "id-ID", { month: "short" }),
        ...formatters,
      }}
      classNames={{
        root: cn("w-fit", defaultClassNames.root),
        months: cn(
          "relative flex flex-col gap-4 md:flex-row",
          defaultClassNames.months
        ),
        month: cn("relative flex w-full flex-col gap-3", defaultClassNames.month),
        nav: cn(
          "pointer-events-none absolute inset-x-0 top-0 z-10 flex w-full items-center justify-between gap-1",
          defaultClassNames.nav
        ),
        button_previous: cn(
          buttonVariants({ variant: buttonVariant }),
          "pointer-events-auto size-8 rounded-xl border border-slate-200/80 bg-white p-0 text-slate-600 shadow-2xs select-none hover:border-[#0b63d6]/40 hover:bg-[#e7f0ff]/70 hover:text-[#0b63d6] aria-disabled:pointer-events-none aria-disabled:opacity-35",
          tone === "vip" &&
            "hover:border-amber-400/60 hover:bg-amber-50 hover:text-[#b45309]",
          defaultClassNames.button_previous
        ),
        button_next: cn(
          buttonVariants({ variant: buttonVariant }),
          "pointer-events-auto size-8 rounded-xl border border-slate-200/80 bg-white p-0 text-slate-600 shadow-2xs select-none hover:border-[#0b63d6]/40 hover:bg-[#e7f0ff]/70 hover:text-[#0b63d6] aria-disabled:pointer-events-none aria-disabled:opacity-35",
          tone === "vip" &&
            "hover:border-amber-400/60 hover:bg-amber-50 hover:text-[#b45309]",
          defaultClassNames.button_next
        ),
        month_caption: cn(
          "flex h-8 w-full items-center justify-center px-9",
          defaultClassNames.month_caption
        ),
        dropdowns: cn(
          "relative z-20 flex h-8 w-full items-center justify-center gap-1.5 text-sm font-semibold",
          defaultClassNames.dropdowns
        ),
        dropdown_root: cn(
          "relative rounded-xl border border-slate-200/90 bg-slate-50/90 px-2.5 py-1 transition-colors hover:border-[#0b63d6]/40 hover:bg-[#e7f0ff]/50",
          tone === "vip" &&
            "hover:border-amber-400/60 hover:bg-amber-50/80",
          defaultClassNames.dropdown_root
        ),
        dropdown: cn(
          "absolute inset-0 cursor-pointer bg-white opacity-0",
          defaultClassNames.dropdown
        ),
        caption_label: cn(
          "font-heading font-bold text-slate-900 select-none",
          captionLayout === "label"
            ? "text-sm capitalize"
            : "flex items-center gap-1 text-xs font-bold capitalize [&>svg]:size-3.5 [&>svg]:text-slate-500",
          defaultClassNames.caption_label
        ),
        month_grid: cn("w-full border-collapse", defaultClassNames.month_grid),
        weekdays: cn("mb-1 flex", defaultClassNames.weekdays),
        weekday: cn(
          "flex-1 rounded-lg py-1 text-center text-[0.72rem] font-semibold tracking-wide text-slate-400 uppercase select-none",
          defaultClassNames.weekday
        ),
        week: cn("mt-1 flex w-full gap-0.5", defaultClassNames.week),
        week_number_header: cn(
          "w-(--cell-size) select-none",
          defaultClassNames.week_number_header
        ),
        week_number: cn(
          "text-[0.75rem] text-slate-400 select-none",
          defaultClassNames.week_number
        ),
        day: cn(
          "group/day relative aspect-square h-full w-full rounded-(--cell-radius) p-0 text-center select-none",
          defaultClassNames.day
        ),
        range_start: cn(
          "relative isolate z-0 rounded-l-(--cell-radius) bg-[#e7f0ff]",
          tone === "vip" && "bg-amber-100",
          defaultClassNames.range_start
        ),
        range_middle: cn("rounded-none", defaultClassNames.range_middle),
        range_end: cn(
          "relative isolate z-0 rounded-r-(--cell-radius) bg-[#e7f0ff]",
          tone === "vip" && "bg-amber-100",
          defaultClassNames.range_end
        ),
        today: cn(
          "rounded-(--cell-radius) font-bold",
          defaultClassNames.today
        ),
        outside: cn(
          "text-slate-300 opacity-55 aria-selected:text-slate-400",
          defaultClassNames.outside
        ),
        disabled: cn(
          "text-slate-300 opacity-40",
          defaultClassNames.disabled
        ),
        hidden: cn("invisible", defaultClassNames.hidden),
        ...classNames,
      }}
      components={{
        Root: ({ className, rootRef, ...props }) => (
          <div
            data-slot="calendar"
            ref={rootRef}
            className={cn(className)}
            {...props}
          />
        ),
        Chevron: ({ className, orientation, ...props }) => {
          if (orientation === "left") {
            return (
              <ChevronLeftIcon className={cn("size-4", className)} {...props} />
            )
          }
          if (orientation === "right") {
            return (
              <ChevronRightIcon className={cn("size-4", className)} {...props} />
            )
          }
          return (
            <ChevronDownIcon className={cn("size-3.5", className)} {...props} />
          )
        },
        DayButton: (dayButtonProps) => (
          <CalendarDayButton
            locale={locale}
            tone={tone}
            {...dayButtonProps}
          />
        ),
        WeekNumber: ({ children, ...props }) => (
          <td {...props}>
            <div className="flex size-(--cell-size) items-center justify-center text-center">
              {children}
            </div>
          </td>
        ),
        ...components,
      }}
      {...props}
    />
  )
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  locale,
  tone = "blue",
  ...props
}: React.ComponentProps<typeof DayButton> & {
  locale?: Partial<Locale>
  tone?: CalendarTone
}) {
  const defaultClassNames = getDefaultClassNames()

  const ref = React.useRef<HTMLButtonElement>(null)
  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus()
  }, [modifiers.focused])

  const isSelectedSingle =
    modifiers.selected &&
    !modifiers.range_start &&
    !modifiers.range_end &&
    !modifiers.range_middle

  const isWeekend = day.date.getDay() === 0 || day.date.getDay() === 6

  return (
    <Button
      ref={ref}
      type="button"
      variant="ghost"
      size="icon"
      data-day={day.date.toLocaleDateString(locale?.code ?? "id-ID")}
      data-selected-single={isSelectedSingle}
      data-today={modifiers.today || undefined}
      data-range-start={modifiers.range_start}
      data-range-end={modifiers.range_end}
      data-range-middle={modifiers.range_middle}
      className={cn(
        "relative isolate z-10 flex aspect-square size-auto w-full min-w-(--cell-size) flex-col items-center justify-center rounded-(--cell-radius) border-0 text-[0.82rem] leading-none font-medium text-slate-700 transition-all duration-150",
        isWeekend && !modifiers.outside && !modifiers.disabled && "text-slate-900 font-semibold",
        tone === "blue"
          ? "hover:bg-[#e7f0ff] hover:text-[#0b63d6]"
          : "hover:bg-amber-100/80 hover:text-[#b45309]",
        // Today indicator (saat tidak sedang dipilih)
        modifiers.today &&
          !isSelectedSingle &&
          (tone === "blue"
            ? "bg-[#e7f0ff]/75 font-bold text-[#0b63d6] ring-1 ring-[#0b63d6]/40"
            : "bg-amber-50 font-bold text-[#d97706] ring-1 ring-amber-400/60"),
        // Selected state
        tone === "blue"
          ? "data-[selected-single=true]:bg-gradient-to-br data-[selected-single=true]:from-[#0b63d6] data-[selected-single=true]:to-[#094ea8] data-[selected-single=true]:font-bold data-[selected-single=true]:text-white data-[selected-single=true]:shadow-md data-[selected-single=true]:shadow-blue-600/30 data-[selected-single=true]:hover:from-[#0e6ee8] data-[selected-single=true]:hover:to-[#0b58bc] data-[selected-single=true]:hover:text-white"
          : "data-[selected-single=true]:bg-gradient-to-br data-[selected-single=true]:from-[#f59e0b] data-[selected-single=true]:to-[#d97706] data-[selected-single=true]:font-bold data-[selected-single=true]:text-white data-[selected-single=true]:shadow-md data-[selected-single=true]:shadow-amber-500/30 data-[selected-single=true]:hover:brightness-105 data-[selected-single=true]:hover:text-white",
        // Range states
        "data-[range-start=true]:rounded-l-(--cell-radius) data-[range-start=true]:bg-[#0b63d6] data-[range-start=true]:text-white",
        "data-[range-end=true]:rounded-r-(--cell-radius) data-[range-end=true]:bg-[#0b63d6] data-[range-end=true]:text-white",
        "data-[range-middle=true]:rounded-none data-[range-middle=true]:bg-[#e7f0ff] data-[range-middle=true]:text-[#094ea8]",
        // Disabled state
        "disabled:cursor-not-allowed disabled:line-through disabled:opacity-35 disabled:hover:bg-transparent",
        defaultClassNames.day,
        className
      )}
      {...props}
    >
      <span>{day.date.getDate()}</span>
      {modifiers.today && (
        <span
          className={cn(
            "mt-0.5 h-1 w-1 rounded-full",
            isSelectedSingle
              ? "bg-white"
              : tone === "blue"
                ? "bg-[#0b63d6]"
                : "bg-[#d97706]"
          )}
        />
      )}
    </Button>
  )
}

export { Calendar, CalendarDayButton }
