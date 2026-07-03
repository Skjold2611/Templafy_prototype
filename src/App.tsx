import { useRef, useState } from 'react'
import { AdminShell } from './components/AdminShell'
import { ModuleAccessDialog } from './components/ModuleAccessDialog'
import { ModulesPageBackground } from './components/ModulesPageBackground'

function App() {
  const modulesRef = useRef<HTMLButtonElement>(null)
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <AdminShell
        modulesRef={modulesRef}
        isModulesActive={isOpen}
        onModulesClick={() => setIsOpen((open) => !open)}
      >
        <ModulesPageBackground dimmed={isOpen} />
      </AdminShell>

      <ModuleAccessDialog
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSave={(addedIds) => {
          console.log('Saved access for:', addedIds)
        }}
      />
    </>
  )
}

export default App
