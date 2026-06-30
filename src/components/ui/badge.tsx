import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-brand-50 text-brand-700',
        secondary: 'bg-slate-100 text-slate-700',
        destructive: 'bg-red-50 text-red-700',
        outline: 'border border-slate-200 text-slate-600',
        // Hire-type-specific badge colours
        item: 'bg-emerald-50 text-emerald-700',
        service: 'bg-indigo-50 text-indigo-700',
        venue: 'bg-violet-50 text-violet-700',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };