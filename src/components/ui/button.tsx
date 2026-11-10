import type { ComponentProps } from 'react';
import { Root as Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

// Adapted from shadcn/ui Button (MIT). Provenance: docs/evidence/ui-foundation.md.
const buttonVariants = cva('button', {
  variants: {
    variant: {
      default: 'button-navy',
      gold: 'button-gold',
      outline: 'button-outline',
      destructive: 'button-danger',
    },
    size: {
      default: '',
      small: 'button-small',
    },
  },
  defaultVariants: { variant: 'default', size: 'default' },
});

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Component = asChild ? Slot : 'button';
  return (
    <Component
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
