'use client';

import Image from 'next/image';
import { cn } from 'cn';

interface SportFieldLogoProps {
  variant?: 'default' | 'light' | 'vip';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showTagline?: boolean;
  iconOnly?: boolean;
}

export function SportFieldLogo({
  variant = 'default',
  size = 'md',
  className,
  showTagline = false,
  iconOnly = false,
}: SportFieldLogoProps) {
  const iconBoxClasses = cn(
    'relative shrink-0 overflow-hidden rounded-2xl bg-white transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover/logo:scale-108 group-hover/logo:-rotate-6 shadow-md',
    size === 'sm' && 'h-9 w-9',
    size === 'md' && 'h-10 w-10',
    size === 'lg' && 'h-12 w-12',
    variant === 'default' && 'ring-1 ring-[#0b63d6]/25 shadow-blue-600/15',
    variant === 'light' && 'ring-2 ring-white/40 shadow-black/15',
    variant === 'vip' && 'ring-2 ring-[#facc15] shadow-amber-500/30'
  );

  const textSize =
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <span
      className={cn(
        'group/logo inline-flex items-center gap-2.5 select-none',
        className
      )}
    >
      <span className={iconBoxClasses}>
        <Image
          src="/logo.jpeg"
          alt="Logo SportField"
          fill
          sizes="48px"
          priority
          className="object-contain p-0.5 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover/logo:rotate-6"
        />
      </span>

      {!iconOnly && (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              'font-heading font-extrabold tracking-tight',
              textSize,
              variant === 'light' ? 'text-white' : 'text-slate-900'
            )}
          >
            Sport
            <span
              className={cn(
                variant === 'light'
                  ? 'text-[#facc15]'
                  : variant === 'vip'
                    ? 'text-[#d97706]'
                    : 'text-[#0b63d6]'
              )}
            >
              Field
            </span>
          </span>
          {showTagline && (
            <span
              className={cn(
                'mt-0.5 text-[10px] font-medium tracking-wider uppercase',
                variant === 'light' ? 'text-blue-100/80' : 'text-slate-400'
              )}
            >
              Badminton Arena
            </span>
          )}
        </span>
      )}
    </span>
  );
}
