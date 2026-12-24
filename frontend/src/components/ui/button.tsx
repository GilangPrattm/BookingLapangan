import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';
import { Loader2 } from 'lucide-react';

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl border border-transparent bg-clip-padding text-sm font-semibold whitespace-nowrap outline-none select-none transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 disabled:hover:translate-y-0 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg]:transition-transform [&_svg]:duration-200",
  {
    variants: {
      variant: {
        default:
          'sf-btn-shine bg-gradient-to-r from-[#0b63d6] to-[#094ea8] text-white shadow-[0_6px_18px_-6px_rgba(11,99,214,0.55)] hover:from-[#0e6ee8] hover:to-[#0b58bc] hover:shadow-[0_10px_24px_-6px_rgba(11,99,214,0.65)]',
        vip: 'sf-btn-shine bg-gradient-to-r from-[#facc15] via-[#fbbf24] to-[#f59e0b] text-slate-950 shadow-[0_6px_18px_-6px_rgba(217,119,6,0.5)] hover:brightness-105 hover:shadow-[0_10px_24px_-6px_rgba(217,119,6,0.6)]',
        outline:
          'border-slate-200 bg-white text-slate-700 shadow-xs hover:border-[#0b63d6]/40 hover:bg-[#e7f0ff]/60 hover:text-[#094ea8] hover:shadow-sm',
        secondary:
          'bg-[#e7f0ff] text-[#094ea8] hover:bg-[#d5e5ff] hover:shadow-xs',
        ghost:
          'hover:bg-[#e7f0ff]/70 hover:text-[#094ea8] hover:translate-y-0',
        destructive:
          'bg-red-50 text-red-600 border-red-200/70 hover:bg-red-600 hover:text-white hover:shadow-md hover:shadow-red-600/20',
        link: 'text-[#0b63d6] underline-offset-4 hover:underline hover:translate-y-0',
      },
      size: {
        default:
          'h-10 gap-2 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3',
        xs: "h-7 gap-1 rounded-lg px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8.5 gap-1.5 rounded-lg px-3 text-[0.82rem] [&_svg:not([class*='size-'])]:size-3.5",
        lg: 'h-11 gap-2 rounded-xl px-5 text-[0.95rem]',
        icon: 'size-9',
        'icon-xs': 'size-7 rounded-lg [&_svg:not([class*=\'size-\'])]:size-3.5',
        'icon-sm': 'size-8 rounded-lg',
        'icon-lg': 'size-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

type CustomButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    loading?: boolean;
    loadingText?: string;
  };

function Button({
  className,
  variant = 'default',
  size = 'default',
  loading = false,
  loadingText,
  disabled,
  nativeButton,
  render,
  children,
  ...props
}: CustomButtonProps) {
  const isNonButtonElement =
    render !== undefined &&
    typeof render === 'object' &&
    render !== null &&
    'type' in render &&
    (render as { type?: unknown }).type !== 'button';

  return (
    <ButtonPrimitive
      data-slot="button"
      nativeButton={nativeButton ?? (isNonButtonElement ? false : true)}
      render={render}
      disabled={disabled || loading}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className="animate-spin" />
          <span>{loadingText ?? children}</span>
        </>
      ) : (
        children
      )}
    </ButtonPrimitive>
  );
}

export { Button, buttonVariants };
