import * as React from 'react'
import { Slot } from 'radix-ui'
import { cn } from '@/lib/utils'

type ButtonProps = React.ComponentProps<'button'> & { asChild?: boolean; variant?: 'default' | 'outline' | 'ghost' }

export function Button({ asChild, variant = 'default', className, ...props }: ButtonProps) {
  const Component = asChild ? Slot.Root : 'button'
  return <Component className={cn('button', 'button-' + variant, className)} {...props} />
}
