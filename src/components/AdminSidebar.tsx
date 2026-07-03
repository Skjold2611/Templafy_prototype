import type { RefObject } from 'react'
import {
  Bot,
  Boxes,
  ChevronDown,
  ChevronsLeft,
  FileText,
  FolderOpen,
  Home,
  Layers,
  Mail,
  Plug,
  Sparkles,
  UserCircle,
  Users,
  Wrench,
  Zap,
} from 'lucide-react'

interface AdminSidebarProps {
  modulesRef: RefObject<HTMLButtonElement | null>
  isModulesActive: boolean
  onModulesClick: () => void
}

const ADMIN_ITEMS = [
  { label: 'Home', icon: Home },
  { label: 'Account', icon: UserCircle },
  { label: 'Users', icon: Users },
  { label: 'Modules', icon: Layers, id: 'modules' as const },
  { label: 'Spaces', icon: Boxes },
  { label: 'Library configuration', icon: Wrench },
  { label: 'Library insights', icon: Sparkles },
  { label: 'AI Agents', icon: Bot },
]

const MODULE_ITEMS = [
  { label: 'Libraries', icon: FolderOpen },
  { label: 'Email signatures', icon: Mail },
  { label: 'Productivity', icon: Zap },
  { label: 'AI Assistant', icon: Bot },
  { label: 'Integrations', icon: Plug },
  { label: 'Resources', icon: FileText },
  { label: 'Office add-ins', icon: Boxes },
]

function SidebarItem({
  label,
  icon: Icon,
  active = false,
  disabled = true,
  buttonRef,
  onClick,
}: {
  label: string
  icon: typeof Home
  active?: boolean
  disabled?: boolean
  buttonRef?: RefObject<HTMLButtonElement | null>
  onClick?: () => void
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`relative flex w-full items-center gap-3 px-5 py-2.5 text-left text-[15px] transition-colors duration-200 ${
        active
          ? 'bg-white/10 text-white'
          : disabled
            ? 'cursor-default text-white/55'
            : 'cursor-pointer text-white/75 hover:bg-white/5 hover:text-white'
      }`}
    >
      {active && (
        <span className="absolute top-1 bottom-1 left-0 w-[3px] rounded-r-full bg-brand" />
      )}
      <Icon className="size-[18px] shrink-0 opacity-90" strokeWidth={1.75} />
      <span className="truncate">{label}</span>
    </button>
  )
}

export function AdminSidebar({
  modulesRef,
  isModulesActive,
  onModulesClick,
}: AdminSidebarProps) {
  return (
      <aside
        aria-label="Admin navigation"
        className="relative z-[60] flex h-full w-[327px] shrink-0 flex-col bg-[#303030] text-white shadow-[2px_0_16px_rgba(0,0,0,0.12)]"
      >
      <div className="border-b border-white/10 px-5 py-5">
        <button
          type="button"
          disabled
          className="flex w-full cursor-default items-center justify-between text-left"
        >
          <div>
            <p className="text-[15px] font-semibold text-white">Design Team</p>
            <p className="text-[13px] text-white/45">designteam.templafy.com</p>
          </div>
          <ChevronDown className="size-4 text-white/45" strokeWidth={2} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-3" aria-label="Administration">
        <p className="px-5 pb-2 text-[11px] font-semibold tracking-[0.08em] text-white/35 uppercase">
          Administration
        </p>
        {ADMIN_ITEMS.map((item) => (
          <SidebarItem
            key={item.label}
            label={item.label}
            icon={item.icon}
            active={item.id === 'modules' && isModulesActive}
            disabled={item.id !== 'modules'}
            buttonRef={item.id === 'modules' ? modulesRef : undefined}
            onClick={item.id === 'modules' ? onModulesClick : undefined}
          />
        ))}

        <div className="my-3 border-t border-white/10" />

        <p className="px-5 pb-2 text-[11px] font-semibold tracking-[0.08em] text-white/35 uppercase">
          Modules
        </p>
        {MODULE_ITEMS.map((item) => (
          <SidebarItem
            key={item.label}
            label={item.label}
            icon={item.icon}
            disabled
          />
        ))}
      </nav>

      <div className="flex items-center justify-between border-t border-white/10 px-5 py-4">
        <span className="text-[22px] font-bold tracking-tight text-white">
          templafy
        </span>
        <button
          type="button"
          disabled
          aria-hidden="true"
          className="cursor-default text-white/45"
        >
          <ChevronsLeft className="size-5" strokeWidth={2} />
        </button>
      </div>
    </aside>
  )
}
