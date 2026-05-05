'use client'
import { useState } from 'react'
import { HandleSetupModal } from './handle-setup-modal'

export function HomeHandlePrompt() {
  const [open, setOpen] = useState(true)
  return <HandleSetupModal isOpen={open} onClose={() => setOpen(false)} />
}
