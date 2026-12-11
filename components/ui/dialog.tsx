'use client'

import { Dialog } from 'radix-ui'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

export function Modal({ title, description, children, open, onClose }: { title: string; description?: string; children: ReactNode; open: boolean; onClose: () => void }) {
  return <Dialog.Root open={open} onOpenChange={value => { if (!value) onClose() }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content" aria-describedby={description ? 'dialog-description' : undefined}>
        <div className="dialog-handle" />
        <div className="dialog-head"><Dialog.Title>{title}</Dialog.Title><Dialog.Close className="icon-button" aria-label="Kapat"><X size={20} /></Dialog.Close></div>
        {description && <Dialog.Description id="dialog-description" className="muted">{description}</Dialog.Description>}
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
