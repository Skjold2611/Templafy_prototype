import type { ReactNode, RefObject } from 'react'
import { AdminSidebar } from './AdminSidebar'

interface AdminShellProps {
  children: ReactNode
  modulesRef: RefObject<HTMLButtonElement | null>
  isModulesActive: boolean
  onModulesClick: () => void
}

export function AdminShell({
  children,
  modulesRef,
  isModulesActive,
  onModulesClick,
}: AdminShellProps) {
  return (
    <div className="flex h-full w-full overflow-hidden">
      <AdminSidebar
        modulesRef={modulesRef}
        isModulesActive={isModulesActive}
        onModulesClick={onModulesClick}
      />

      <main className="relative flex-1 overflow-hidden bg-[#ececec]">
        {children}
      </main>
    </div>
  )
}
