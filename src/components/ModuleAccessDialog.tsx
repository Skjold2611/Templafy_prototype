import type { ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { LayoutGroup, AnimatePresence, motion, useSpring } from 'framer-motion'
import {
  ArrowRightCircle,
  Check,
  Search,
  X,
  XCircle,
} from 'lucide-react'

const SIDEBAR_WIDTH = 327

const SLIDE_FROM_MENU_MARGIN = `calc(-50vw + ${SIDEBAR_WIDTH / 2}px)`

const SAVE_CONFIRM_DELAY = 1000

const SLIDE_TRANSITION = {
  type: 'spring' as const,
  stiffness: 260,
  damping: 28,
  mass: 0.9,
}

const CARD_FLY_TRANSITION = {
  type: 'spring' as const,
  stiffness: 120,
  damping: 16,
  mass: 1.2,
}

const CARD_MORPH_DELAY = 180

const CARD_MORPH_TRANSITION = {
  duration: 0.18,
  ease: [0.22, 1, 0.36, 1] as const,
}

const CARD_LAYOUT_TRANSITION = {
  type: 'spring' as const,
  stiffness: 260,
  damping: 26,
  mass: 0.9,
}

interface FlyRect {
  left: number
  top: number
  width: number
  height: number
}

interface FlyAnimation {
  group: AccessGroup
  sourceVariant: 'not-added' | 'added'
  targetVariant: 'not-added' | 'added'
  displayVariant: 'not-added' | 'added'
  from: FlyRect
  phase: 'morph' | 'fly'
}

function toBoxFlyRect(rect: DOMRectReadOnly, boxRect: DOMRectReadOnly): FlyRect {
  return {
    left: rect.left - boxRect.left,
    top: rect.top - boxRect.top,
    width: rect.width,
    height: rect.height,
  }
}

function measureCardRect(id: string, boxRect: DOMRectReadOnly) {
  const element = document.querySelector(
    `[data-group-card="${id}"]`,
  ) as HTMLElement | null

  return element
    ? toBoxFlyRect(element.getBoundingClientRect(), boxRect)
    : null
}

const CARD_LIST_GAP = 16

function sortGroups(groups: AccessGroup[]) {
  return [...groups].sort((a, b) => a.name.localeCompare(b.name, 'da'))
}

function filterGroupsBySearch(groups: AccessGroup[], search: string) {
  return groups.filter((group) =>
    group.name.toLowerCase().includes(search.toLowerCase()),
  )
}

function computeTargetRect(
  group: AccessGroup,
  targetVariant: 'not-added' | 'added',
  cardRect: FlyRect,
  notAdded: AccessGroup[],
  added: AccessGroup[],
  search: string,
  boxRect: DOMRectReadOnly,
): FlyRect | null {
  const nextNotAdded =
    targetVariant === 'not-added'
      ? [...notAdded, group]
      : notAdded.filter((item) => item.id !== group.id)
  const nextAdded =
    targetVariant === 'added'
      ? [...added, group]
      : added.filter((item) => item.id !== group.id)

  const targetGroups = sortGroups(
    filterGroupsBySearch(
      targetVariant === 'added' ? nextAdded : nextNotAdded,
      search,
    ),
  )

  const index = targetGroups.findIndex((item) => item.id === group.id)
  if (index === -1) return null

  const column = document.querySelector(
    `[data-access-column="${targetVariant === 'added' ? 'added' : 'not-added'}"]`,
  )
  const list = column?.querySelector('[data-access-list]') as HTMLElement | null
  if (!list) return null

  const listRect = list.getBoundingClientRect()
  const contentTop = index * (cardRect.height + CARD_LIST_GAP)

  return {
    left: listRect.left - boxRect.left,
    top: listRect.top + contentTop - list.scrollTop - boxRect.top,
    width: listRect.width,
    height: cardRect.height,
  }
}

export interface AccessGroup {
  id: string
  name: string
  count: number
}

interface ModuleAccessDialogProps {
  isOpen?: boolean
  onClose?: () => void
  onSave?: (addedIds: string[]) => void
}

interface DialogSnapshot {
  moduleActive: boolean
  notAdded: AccessGroup[]
  added: AccessGroup[]
}

function cloneGroups(groups: AccessGroup[]) {
  return groups.map((group) => ({ ...group }))
}

function createSnapshot(
  moduleActive: boolean,
  notAdded: AccessGroup[],
  added: AccessGroup[],
): DialogSnapshot {
  return {
    moduleActive,
    notAdded: cloneGroups(notAdded),
    added: cloneGroups(added),
  }
}

const INITIAL_NOT_ADDED: AccessGroup[] = [
  { id: 'copenhageners', name: 'Copenhageners', count: 0 },
  { id: 'everyone-1', name: 'Everyone', count: 511 },
  { id: 'internal', name: 'Internal', count: 500 },
  { id: 'company', name: 'Company', count: 500 },
]

const INITIAL_ADDED: AccessGroup[] = [
  { id: 'partners', name: 'Partners', count: 11 },
]

const INITIAL_SNAPSHOT = createSnapshot(true, INITIAL_NOT_ADDED, INITIAL_ADDED)

export function ModuleAccessDialog({
  isOpen = true,
  onClose,
  onSave,
}: ModuleAccessDialogProps) {
  const [flyAnimation, setFlyAnimation] = useState<FlyAnimation | null>(null)
  const [flyTarget, setFlyTarget] = useState<FlyRect | null>(null)
  const flyFrameRef = useRef<number | null>(null)
  const flyTimeoutRef = useRef<number | null>(null)
  const flyTargetRef = useRef<FlyRect | null>(null)
  const accessBoxRef = useRef<HTMLDivElement>(null)
  flyTargetRef.current = flyTarget
  const [saveFeedback, setSaveFeedback] = useState(false)
  const [savedSnapshot, setSavedSnapshot] =
    useState<DialogSnapshot>(INITIAL_SNAPSHOT)
  const [moduleActive, setModuleActive] = useState(
    INITIAL_SNAPSHOT.moduleActive,
  )
  const [search, setSearch] = useState('')
  const [notAdded, setNotAdded] = useState<AccessGroup[]>(
    INITIAL_SNAPSHOT.notAdded,
  )
  const [added, setAdded] = useState<AccessGroup[]>(INITIAL_SNAPSHOT.added)
  const saveTimeoutRef = useRef<number | null>(null)
  const savedSnapshotRef = useRef(savedSnapshot)
  savedSnapshotRef.current = savedSnapshot

  const restoreFromSaved = useCallback((snapshot: DialogSnapshot) => {
    setModuleActive(snapshot.moduleActive)
    setNotAdded(cloneGroups(snapshot.notAdded))
    setAdded(cloneGroups(snapshot.added))
    setSearch('')
  }, [])

  const filterGroups = (groups: AccessGroup[]) =>
    groups.filter((group) =>
      group.name.toLowerCase().includes(search.toLowerCase()),
    )

  const filteredNotAdded = useMemo(
    () =>
      filterGroups(notAdded).sort((a, b) =>
        a.name.localeCompare(b.name, 'da'),
      ),
    [notAdded, search],
  )
  const filteredAdded = useMemo(
    () =>
      filterGroups(added).sort((a, b) => a.name.localeCompare(b.name, 'da')),
    [added, search],
  )

  const notAddedMemberTotal = useMemo(
    () => notAdded.reduce((sum, group) => sum + group.count, 0),
    [notAdded],
  )
  const addedMemberTotal = useMemo(
    () => added.reduce((sum, group) => sum + group.count, 0),
    [added],
  )

  const completeFly = useCallback(() => {
    if (flyFrameRef.current !== null) {
      window.cancelAnimationFrame(flyFrameRef.current)
      flyFrameRef.current = null
    }

    if (flyTimeoutRef.current !== null) {
      window.clearTimeout(flyTimeoutRef.current)
      flyTimeoutRef.current = null
    }

    setFlyAnimation(null)
    setFlyTarget(null)
  }, [])

  const scheduleFlyToTarget = useCallback(
    (groupId: string, attempt = 0) => {
      const boxRect = accessBoxRef.current?.getBoundingClientRect()
      if (!boxRect) {
        completeFly()
        return
      }

      const targetRect = measureCardRect(groupId, boxRect)

      if (targetRect) {
        flyFrameRef.current = window.requestAnimationFrame(() => {
          setFlyTarget(targetRect)
        })
        return
      }

      if (attempt >= 20) {
        completeFly()
        return
      }

      flyFrameRef.current = window.requestAnimationFrame(() => {
        scheduleFlyToTarget(groupId, attempt + 1)
      })
    },
    [completeFly],
  )

  const startFlyToTarget = useCallback(
    (
      group: AccessGroup,
      targetVariant: 'not-added' | 'added',
      from: FlyRect,
    ) => {
      const boxRect = accessBoxRef.current?.getBoundingClientRect()
      if (!boxRect) {
        completeFly()
        return
      }

      const predictedTarget = computeTargetRect(
        group,
        targetVariant,
        from,
        notAdded,
        added,
        search,
        boxRect,
      )

      flushSync(() => {
        setFlyAnimation((current) =>
          current
            ? {
                ...current,
                phase: 'fly',
              }
            : null,
        )

        if (targetVariant === 'added') {
          setNotAdded((prev) => prev.filter((item) => item.id !== group.id))
          setAdded((prev) => [...prev, group])
          return
        }

        setAdded((prev) => prev.filter((item) => item.id !== group.id))
        setNotAdded((prev) => [...prev, group])
      })

      const measuredTarget = measureCardRect(group.id, boxRect) ?? predictedTarget
      if (measuredTarget) {
        flyFrameRef.current = window.requestAnimationFrame(() => {
          setFlyTarget(measuredTarget)
        })
        return
      }

      scheduleFlyToTarget(group.id)
    },
    [added, notAdded, scheduleFlyToTarget, search],
  )

  const beginMove = (
    group: AccessGroup,
    element: HTMLElement,
    sourceVariant: 'not-added' | 'added',
    targetVariant: 'not-added' | 'added',
  ) => {
    if (flyAnimation) return

    const boxRect = accessBoxRef.current?.getBoundingClientRect()
    if (!boxRect) return

    const from = toBoxFlyRect(element.getBoundingClientRect(), boxRect)

    flushSync(() => {
      setFlyTarget(null)
      setFlyAnimation({
        group,
        sourceVariant,
        targetVariant,
        displayVariant: sourceVariant,
        from,
        phase: 'morph',
      })
    })

    flyTimeoutRef.current = window.setTimeout(() => {
      flushSync(() => {
        setFlyAnimation((current) =>
          current
            ? {
                ...current,
                displayVariant: targetVariant,
              }
            : null,
        )
      })

      flyTimeoutRef.current = window.setTimeout(() => {
        startFlyToTarget(group, targetVariant, from)
      }, CARD_MORPH_TRANSITION.duration * 1000 + 60)
    }, CARD_MORPH_DELAY)
  }

  const handleAdd = (group: AccessGroup, element: HTMLElement) => {
    beginMove(group, element, 'not-added', 'added')
  }

  const handleRemove = (group: AccessGroup, element: HTMLElement) => {
    beginMove(group, element, 'added', 'not-added')
  }

  const handleSave = () => {
    if (saveFeedback) return

    const nextSnapshot = createSnapshot(moduleActive, notAdded, added)
    setSavedSnapshot(nextSnapshot)
    setSaveFeedback(true)
    onSave?.(nextSnapshot.added.map((group) => group.id))

    if (saveTimeoutRef.current !== null) {
      window.clearTimeout(saveTimeoutRef.current)
    }

    saveTimeoutRef.current = window.setTimeout(() => {
      onClose?.()
    }, SAVE_CONFIRM_DELAY)
  }

  const handleDiscardAndClose = () => {
    if (saveTimeoutRef.current !== null) {
      window.clearTimeout(saveTimeoutRef.current)
      saveTimeoutRef.current = null
    }

    setSaveFeedback(false)
    restoreFromSaved(savedSnapshot)
    onClose?.()
  }

  useEffect(() => {
    if (isOpen) {
      restoreFromSaved(savedSnapshotRef.current)
      setSaveFeedback(false)
      return
    }

    completeFly()
  }, [isOpen, restoreFromSaved, completeFly])

  useEffect(() => {
    return () => {
      if (flyFrameRef.current !== null) {
        window.cancelAnimationFrame(flyFrameRef.current)
      }

      if (flyTimeoutRef.current !== null) {
        window.clearTimeout(flyTimeoutRef.current)
      }

      if (saveTimeoutRef.current !== null) {
        window.clearTimeout(saveTimeoutRef.current)
      }
    }
  }, [])

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.button
            type="button"
            aria-label="Close dialog backdrop"
            className="fixed inset-0 z-[45] bg-[#4a4a4a]/30 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={SLIDE_TRANSITION}
            onClick={handleDiscardAndClose}
          />

          <div className="pointer-events-none fixed inset-0 z-[50] flex items-center justify-center overflow-hidden p-6">
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="module-access-title"
              initial={{ opacity: 0, marginLeft: SLIDE_FROM_MENU_MARGIN }}
              animate={{ opacity: 1, marginLeft: 0 }}
              exit={{ opacity: 0, marginLeft: SLIDE_FROM_MENU_MARGIN }}
              transition={SLIDE_TRANSITION}
              className="pointer-events-auto flex h-full max-h-[min(1017px,calc(100vh-3rem))] w-full max-w-[900px] flex-col overflow-hidden rounded-[20px] bg-white shadow-[0_8px_28px_rgba(0,0,0,0.25)]"
            >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between px-10 pt-10 pb-5">
          <h1
            id="module-access-title"
            className="text-xl font-bold text-black"
          >
            ProductivityPlus
          </h1>
          <button
            type="button"
            onClick={handleDiscardAndClose}
            aria-label="Close dialog"
            className="rounded-lg p-1 text-black transition-all duration-200 ease-in-out hover:bg-gray-100 hover:opacity-70"
          >
            <X className="size-6" strokeWidth={2} />
          </button>
        </div>

        {/* Status & About */}
        <div className="grid shrink-0 grid-cols-1 gap-6 bg-surface px-10 py-6 sm:grid-cols-[auto_1px_1fr] sm:items-start sm:gap-x-16">
          <div>
            <p className="section-label">Module status</p>
            <div className="flex items-center gap-5">
              <span
                className={`status-lamp size-[34px] shrink-0 rounded-full transition-all duration-300 ease-in-out ${
                  moduleActive ? 'status-lamp--on' : 'status-lamp--off'
                }`}
                aria-hidden="true"
              />
              <button
                type="button"
                role="switch"
                aria-checked={moduleActive}
                onClick={() => setModuleActive((prev) => !prev)}
                className={`module-toggle relative h-[34px] w-[82px] rounded-full transition-colors duration-300 ease-in-out ${
                  moduleActive
                    ? 'bg-gradient-to-b from-[#ececec] to-[#d2d2d2]'
                    : 'bg-gradient-to-b from-[#e8e8e8] to-[#c8c8c8]'
                } hover:brightness-95`}
              >
                <span
                  aria-hidden="true"
                  className={`module-toggle__label module-toggle__label--on ${
                    moduleActive ? 'module-toggle__label--visible' : ''
                  }`}
                >
                  ON
                </span>
                <span
                  aria-hidden="true"
                  className={`module-toggle__label module-toggle__label--off ${
                    moduleActive ? '' : 'module-toggle__label--visible'
                  }`}
                >
                  OFF
                </span>
                <span
                  aria-hidden="true"
                  className="module-toggle__knob"
                  data-active={moduleActive}
                />
              </button>
            </div>
          </div>

          <div className="hidden h-full w-px self-stretch bg-black/20 sm:block" />

          <div className="min-w-0 sm:pr-4">
            <p className="section-label">About</p>
            <p className="section-copy">
              Adjust and unify with advanced productivity tools for presentations
            </p>
          </div>
        </div>

        {/* Access */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-10 py-6">
          <p className="section-label">Access</p>
          <p className="section-copy mb-5">
            The users and/or groups you add below will have access to this
            functionality.
          </p>

          <div className="flex min-h-0 flex-1 flex-col rounded-[20px] border border-black/50 p-7">
            <div className="search-field relative mb-6 shrink-0">
              <Search
                className="search-field__icon pointer-events-none absolute top-1/2 left-4 z-10 size-4 text-[#8a8a8a]"
                strokeWidth={2}
              />
              <div className="search-field__track relative overflow-hidden rounded-full">
                <span aria-hidden="true" className="search-field__shine" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search for user and user groups"
                  className="search-field__input relative z-[1] h-[34px] w-full rounded-full bg-surface pr-4 pl-10 text-base font-light text-black placeholder:text-[#8a8a8a] outline-none transition-shadow duration-300 ease-in-out focus:ring-2 focus:ring-brand/30"
                />
              </div>
            </div>

            <div
              ref={accessBoxRef}
              className="relative flex min-h-0 flex-1 flex-col"
            >
            <LayoutGroup id="access-groups">
              <div className="flex h-full min-h-0 flex-1">
                <AccessColumn
                  title="Not added"
                  columnId="not-added"
                  count={notAddedMemberTotal}
                  className="flex-1 min-w-0 pr-4"
                  indicatorSide="left"
                >
                  {filteredNotAdded.map((group) => (
                    <AccessCard
                      key={group.id}
                      group={group}
                      isHidden={flyAnimation?.group.id === group.id}
                      variant="not-added"
                      label={`Add ${group.name}`}
                      onClick={(element) => handleAdd(group, element)}
                    />
                  ))}
                </AccessColumn>

                <div className="w-px shrink-0 self-stretch bg-black/20" />

                <AccessColumn
                  title="Added"
                  columnId="added"
                  count={addedMemberTotal}
                  className="flex-1 min-w-0 pl-4"
                  indicatorSide="right"
                >
                  {filteredAdded.map((group) => (
                    <AccessCard
                      key={group.id}
                      group={group}
                      isHidden={flyAnimation?.group.id === group.id}
                      variant="added"
                      label={`Remove ${group.name}`}
                      onClick={(element) => handleRemove(group, element)}
                    />
                  ))}
                </AccessColumn>
              </div>
            </LayoutGroup>

            {flyAnimation && (
              <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
                <motion.div
                  aria-hidden="true"
                  className="absolute top-0 left-0"
                  initial={false}
                  animate={{
                    x: flyTarget?.left ?? flyAnimation.from.left,
                    y: flyTarget?.top ?? flyAnimation.from.top,
                    width: flyTarget?.width ?? flyAnimation.from.width,
                    height: flyTarget?.height ?? flyAnimation.from.height,
                  }}
                  transition={flyTarget ? CARD_FLY_TRANSITION : { duration: 0 }}
                  onAnimationComplete={() => {
                    if (flyTargetRef.current && flyAnimation.phase === 'fly') {
                      completeFly()
                    }
                  }}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={flyAnimation.displayVariant}
                      initial={{ opacity: 0.65, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.97 }}
                      transition={CARD_MORPH_TRANSITION}
                      className="h-full"
                    >
                      <AccessCardShell
                        group={flyAnimation.group}
                        variant={flyAnimation.displayVariant}
                        className="h-full shadow-[0_10px_24px_rgba(0,0,0,0.18)]"
                      />
                    </motion.div>
                  </AnimatePresence>
                </motion.div>
              </div>
            )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-col items-start justify-between gap-6 bg-surface px-10 py-8 sm:flex-row sm:items-end">
          <div>
            <p className="section-label">Help center</p>
            <div className="flex flex-col gap-1">
              <a
                href="#"
                className="text-base font-semibold text-brand underline transition-all duration-200 ease-in-out hover:opacity-80"
              >
                ProductivityPlus for admins
              </a>
              <a
                href="#"
                className="text-base font-semibold text-brand underline transition-all duration-200 ease-in-out hover:opacity-80"
              >
                ProductivityPlus for users
              </a>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saveFeedback}
            className="save-button flex min-w-[168px] items-center justify-center gap-2 rounded-full px-6 py-4 text-base font-bold text-white disabled:cursor-default"
          >
            <AnimatePresence mode="wait" initial={false}>
              {saveFeedback ? (
                <motion.span
                  key="saved"
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-center gap-2"
                >
                  <Check className="size-5" strokeWidth={2.5} />
                  Saved
                </motion.span>
              ) : (
                <motion.span
                  key="save"
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ duration: 0.2 }}
                >
                  Save changes
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  )
}

function AccessColumn({
  title,
  count,
  children,
  className = '',
  indicatorSide,
  columnId,
}: {
  title: string
  count: number
  children: ReactNode
  className?: string
  indicatorSide: 'left' | 'right'
  columnId: 'added' | 'not-added'
}) {
  return (
    <div
      data-access-column={columnId}
      className={`flex h-full min-h-0 flex-col ${className}`}
    >
      <p className="mb-4 shrink-0 text-center text-base text-black">
        <span className="font-bold">{title} </span>
        <span className="font-normal">({count})</span>
      </p>
      <ScrollableList indicatorSide={indicatorSide}>{children}</ScrollableList>
    </div>
  )
}

function ScrollableList({
  children,
  indicatorSide,
}: {
  children: ReactNode
  indicatorSide: 'left' | 'right'
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const lastScrollRef = useRef({ top: 0, time: 0 })
  const settleTimeoutRef = useRef<number | null>(null)
  const [canScroll, setCanScroll] = useState(false)

  const thumbTop = useSpring(0, {
    stiffness: 140,
    damping: 20,
    mass: 0.7,
  })
  const thumbHeight = useSpring(48, {
    stiffness: 180,
    damping: 24,
    mass: 0.55,
  })

  const applyBaseThumbMetrics = useCallback(
    (element: HTMLDivElement, withStretch = 0) => {
      const { scrollTop, scrollHeight, clientHeight } = element
      const scrollable = scrollHeight > clientHeight + 1
      setCanScroll(scrollable)

      if (!scrollable) {
        thumbHeight.set(0)
        return
      }

      const baseHeight = Math.max(
        (clientHeight / scrollHeight) * clientHeight,
        48,
      )
      const maxScroll = scrollHeight - clientHeight
      const top =
        maxScroll > 0
          ? (scrollTop / maxScroll) * (clientHeight - baseHeight)
          : 0

      thumbTop.set(top)
      thumbHeight.set(baseHeight + withStretch)
    },
    [thumbHeight, thumbTop],
  )

  const updateScrollState = useCallback(() => {
    const element = scrollRef.current
    if (!element) return

    const { scrollTop } = element
    const now = performance.now()
    const elapsed = Math.max(now - lastScrollRef.current.time, 16)
    const velocity = (scrollTop - lastScrollRef.current.top) / elapsed
    lastScrollRef.current = { top: scrollTop, time: now }

    const stretch = Math.min(Math.abs(velocity) * 22, 18)
    applyBaseThumbMetrics(element, stretch)

    if (settleTimeoutRef.current !== null) {
      window.clearTimeout(settleTimeoutRef.current)
    }

    settleTimeoutRef.current = window.setTimeout(() => {
      if (scrollRef.current) {
        applyBaseThumbMetrics(scrollRef.current, 0)
      }
    }, 140)
  }, [applyBaseThumbMetrics])

  useEffect(() => {
    if (scrollRef.current) {
      lastScrollRef.current = {
        top: scrollRef.current.scrollTop,
        time: performance.now(),
      }
      applyBaseThumbMetrics(scrollRef.current, 0)
    }

    const element = scrollRef.current
    if (!element) return

    const resizeObserver = new ResizeObserver(() => {
      applyBaseThumbMetrics(element, 0)
    })
    resizeObserver.observe(element)

    return () => {
      resizeObserver.disconnect()
      if (settleTimeoutRef.current !== null) {
        window.clearTimeout(settleTimeoutRef.current)
      }
    }
  }, [children, applyBaseThumbMetrics])

  return (
    <div className="relative min-h-0 flex-1">
      {canScroll && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 bottom-0 w-[3px] ${
            indicatorSide === 'left' ? '-left-5' : '-right-5'
          }`}
        >
          <motion.div
            className="scroll-thumb absolute w-[3px] rounded-full bg-[#d9d9d9]"
            style={{
              top: thumbTop,
              height: thumbHeight,
            }}
          />
        </div>
      )}

      <div
        ref={scrollRef}
        data-access-list
        onScroll={updateScrollState}
        className="access-column-scroll h-full overflow-y-auto"
      >
        <motion.div layout className="flex flex-col gap-4">
          {children}
        </motion.div>
      </div>
    </div>
  )
}

function AccessCardShell({
  group,
  variant,
  className = '',
}: {
  group: AccessGroup
  variant: 'not-added' | 'added'
  className?: string
}) {
  return (
    <div
      className={`flex w-full items-center gap-2.5 rounded-xl bg-white p-4 text-left shadow-sm ${className}`}
      data-variant={variant}
    >
      {variant === 'not-added' ? (
        <>
          <span
            className="size-4 shrink-0 rounded-full bg-[#ef4444]"
            aria-hidden="true"
          />
          <p className="min-w-0 flex-1 text-base text-black">
            <span className="font-bold">{group.name} </span>
            <span className="font-normal">({group.count})</span>
          </p>
          <span className="flex shrink-0 items-center gap-1.5 text-base font-light text-black">
            Add
            <ArrowRightCircle
              className="size-[18px] text-black"
              strokeWidth={1.5}
            />
          </span>
        </>
      ) : (
        <>
          <span className="flex shrink-0 items-center gap-1.5 text-base font-light text-black">
            <XCircle className="size-[18px] text-black" strokeWidth={1.5} />
            Remove
          </span>
          <p className="min-w-0 flex-1 text-right text-base text-black">
            <span className="font-bold">{group.name} </span>
            <span className="font-normal">({group.count})</span>
          </p>
          <span
            className="size-4 shrink-0 rounded-full bg-[#4ade80]"
            aria-hidden="true"
          />
        </>
      )}
    </div>
  )
}

function AccessCard({
  group,
  variant,
  label,
  isHidden,
  onClick,
}: {
  group: AccessGroup
  variant: 'not-added' | 'added'
  label: string
  isHidden: boolean
  onClick: (element: HTMLElement) => void
}) {
  return (
    <motion.div
      layout
      layoutScroll
      data-group-card={group.id}
      transition={{ layout: CARD_LAYOUT_TRANSITION }}
      style={{ opacity: isHidden ? 0 : 1 }}
      className="w-full"
    >
      <button
        type="button"
        onClick={(event) => {
          const cardElement =
            (event.currentTarget.closest('[data-group-card]') as HTMLElement | null) ??
            event.currentTarget
          onClick(cardElement)
        }}
        aria-label={label}
        className="flex w-full cursor-pointer rounded-xl border-0 bg-transparent p-0 text-left transition-transform duration-300 ease-in-out hover:scale-[1.02] active:scale-[1.01] focus-visible:outline-2 focus-visible:outline-brand/40"
      >
        <AccessCardShell
          group={group}
          variant={variant}
          className="transition-shadow duration-300 ease-in-out hover:shadow-[0_10px_24px_rgba(0,0,0,0.18)]"
        />
      </button>
    </motion.div>
  )
}
