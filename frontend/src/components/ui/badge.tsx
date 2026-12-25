import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface-1)] px-2.5 text-[11.5px] font-medium tracking-[0.01em] text-[var(--text-primary)] shadow-thumb transition-[background-color,color] duration-150 ease-out',
  {
    variants: {
      variant: {
        default: '',
        secondary: 'text-[var(--text-secondary)]',
        success: '',
        warning: '',
        destructive: '',
        outline: 'text-[var(--text-muted)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

const DOT_COLOR_BY_VARIANT: Record<NonNullable<VariantProps<typeof badgeVariants>['variant']>, string> = {
  default: 'bg-[#5b6cff]',
  success: 'bg-[#22c55e]',
  warning: 'bg-[#f59e0b]',
  destructive: 'bg-[#ef4444]',
  secondary: 'bg-[#94a3b8]',
  outline: 'bg-[#94a3b8]',
};

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, children, ...props }: BadgeProps) {
  const dotColor = DOT_COLOR_BY_VARIANT[variant ?? 'default'];
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props}>
      <span aria-hidden="true" className={cn('h-1.5 w-1.5 shrink-0 rounded-full', dotColor)} />
      {children}
    </div>
  );
}

export { Badge, badgeVariants };
