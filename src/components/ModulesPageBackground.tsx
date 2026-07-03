const MODULE_CARDS = [
  { title: 'ProductivityPlus', subtitle: 'Presentation tools', accent: 'from-[#2756fe] to-[#0e37ca]' },
  { title: 'Library', subtitle: 'Asset management', accent: 'from-[#6366f1] to-[#4338ca]' },
  { title: 'Email signatures', subtitle: 'Brand consistency', accent: 'from-[#0ea5e9] to-[#0284c7]' },
  { title: 'AI Assistant', subtitle: 'Smart content', accent: 'from-[#8b5cf6] to-[#6d28d9]' },
  { title: 'Integrations', subtitle: 'Connect your stack', accent: 'from-[#14b8a6] to-[#0f766e]' },
  { title: 'Resources', subtitle: 'Templates & files', accent: 'from-[#f59e0b] to-[#d97706]' },
]

export function ModulesPageBackground({ dimmed = false }: { dimmed?: boolean }) {
  return (
    <div
      className={`absolute inset-0 overflow-auto transition-all duration-500 ${
        dimmed ? 'scale-[0.99] opacity-50 blur-[1px]' : 'opacity-100'
      }`}
    >
      <div className="px-10 py-8">
        <h1 className="mb-6 text-[28px] font-bold text-[#2d2d2d]">Modules</h1>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {MODULE_CARDS.map((card) => (
            <div
              key={card.title}
              className="overflow-hidden rounded-2xl bg-white shadow-[0_4px_20px_rgba(0,0,0,0.08)]"
            >
              <div className={`h-28 bg-gradient-to-br ${card.accent}`} />
              <div className="p-5">
                <p className="text-lg font-bold text-[#2d2d2d]">{card.title}</p>
                <p className="text-sm text-[#666]">{card.subtitle}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
