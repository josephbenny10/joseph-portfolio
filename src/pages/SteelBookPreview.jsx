import { useCallback, useEffect, useRef, useState } from 'react'
import {
  RotateCcw,
  Disc,
  FolderOpen,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { STEELBOOKS } from '../data/steelbooks'
import SteelBookStage from '../components/steelbook/SteelBookStage'
import CinematicVideoPlayer from '../components/steelbook/CinematicVideoPlayer'

/**
 * Isolated SEPH SteelBook Collection & Inspection Studio (/steelbook-preview).
 * Phase 3: Adds PLAY EDIT reveal on extracted disc, GSAP spin-to-camera transition,
 * full-viewport cinematic video player, and reverse return to inspection mode.
 */
export default function SteelBookPreview({ onNavigateHome }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [stepSignal, setStepSignal] = useState({ seq: 0, delta: 0 })
  const [viewMode, setViewMode] = useState('collection') // 'collection' | 'entering' | 'inspect' | 'exiting'
  const [isOpen, setIsOpen] = useState(false)
  const [isDiscRemoved, setIsDiscRemoved] = useState(false)
  const [isDiscExtractedReady, setIsDiscExtractedReady] = useState(false)
  const [playbackPhase, setPlaybackPhase] = useState('idle') // 'idle' | 'launching' | 'playing' | 'returning'
  const [resetToken, setResetToken] = useState(0)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [showExploreHint, setShowExploreHint] = useState(true)

  const timersRef = useRef([])
  const stateSnapshotRef = useRef({
    viewMode: 'collection',
    isOpen: false,
    isDiscRemoved: false,
    playbackPhase: 'idle',
  })
  stateSnapshotRef.current = { viewMode, isOpen, isDiscRemoved, playbackPhase }

  const clearScheduledTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id))
    timersRef.current = []
  }, [])

  useEffect(() => {
    return () => clearScheduledTimers()
  }, [clearScheduledTimers])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const handleChange = (e) => setReducedMotion(e.matches)
    mq.addEventListener('change', handleChange)
    return () => mq.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => {
    if (!showExploreHint) return
    const id = window.setTimeout(() => setShowExploreHint(false), 4800)
    return () => window.clearTimeout(id)
  }, [showExploreHint])

  // Reveal PLAY EDIT smoothly only after the disc finishes extracting from the tray
  useEffect(() => {
    if (viewMode !== 'inspect' || !isDiscRemoved) {
      setIsDiscExtractedReady(false)
      return
    }
    if (reducedMotion) {
      setIsDiscExtractedReady(true)
      return
    }
    const id = window.setTimeout(() => {
      setIsDiscExtractedReady(true)
    }, 950)
    return () => window.clearTimeout(id)
  }, [viewMode, isDiscRemoved, reducedMotion])

  const dismissHint = useCallback(() => {
    setShowExploreHint(false)
  }, [])

  const handleSelectEdition = useCallback(
    (index) => {
      if (
        stateSnapshotRef.current.viewMode !== 'collection' ||
        stateSnapshotRef.current.playbackPhase !== 'idle'
      ) {
        return
      }
      clearScheduledTimers()
      setShowExploreHint(false)
      setActiveIndex(index)
      setIsOpen(false)
      setIsDiscRemoved(false)
      setViewMode('entering')

      const delay = reducedMotion ? 0 : 880
      const id = window.setTimeout(() => {
        setViewMode('inspect')
      }, delay)
      timersRef.current.push(id)
    },
    [clearScheduledTimers, reducedMotion]
  )

  const handleBackToCollection = useCallback(() => {
    const {
      viewMode: curMode,
      isOpen: curOpen,
      isDiscRemoved: curDisc,
      playbackPhase: curPlayback,
    } = stateSnapshotRef.current
    if (curPlayback !== 'idle') return
    if (curMode !== 'inspect' && curMode !== 'entering') return

    clearScheduledTimers()

    const discDelay = curDisc ? (reducedMotion ? 0 : 940) : 0
    const closeDelay = curOpen ? (reducedMotion ? 0 : 980) : 0
    const exitDuration = reducedMotion ? 0 : 880

    if (curDisc) {
      setIsDiscRemoved(false)
    }

    const tClose = window.setTimeout(() => {
      if (curOpen) setIsOpen(false)
    }, discDelay)

    const tExit = window.setTimeout(() => {
      setViewMode('exiting')
    }, discDelay + closeDelay)

    const tDone = window.setTimeout(() => {
      setViewMode('collection')
    }, discDelay + closeDelay + exitDuration)

    timersRef.current.push(tClose, tExit, tDone)
  }, [clearScheduledTimers, reducedMotion])

  const handleStep = useCallback(
    (delta) => {
      if (viewMode !== 'collection' || playbackPhase !== 'idle') return
      dismissHint()
      setStepSignal((prev) => ({ seq: prev.seq + 1, delta }))
      setActiveIndex(
        (prev) => (((prev + delta) % STEELBOOKS.length) + STEELBOOKS.length) % STEELBOOKS.length
      )
    },
    [viewMode, playbackPhase, dismissHint]
  )

  const handlePlayEdit = useCallback(() => {
    if (
      stateSnapshotRef.current.viewMode !== 'inspect' ||
      !stateSnapshotRef.current.isDiscRemoved ||
      stateSnapshotRef.current.playbackPhase !== 'idle'
    ) {
      return
    }
    setPlaybackPhase('launching')
  }, [])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (playbackPhase !== 'idle') return

      if (viewMode === 'collection') {
        if (e.key === 'ArrowRight') {
          e.preventDefault()
          handleStep(1)
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault()
          handleStep(-1)
        }
      } else if (viewMode === 'inspect' || viewMode === 'entering') {
        if (e.key === 'Escape') {
          e.preventDefault()
          handleBackToCollection()
        } else if (
          viewMode === 'inspect' &&
          isDiscRemoved &&
          isDiscExtractedReady &&
          (e.key.toLowerCase() === 'p' ||
            (e.key === 'Enter' && e.target?.tagName !== 'BUTTON'))
        ) {
          e.preventDefault()
          handlePlayEdit()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    viewMode,
    playbackPhase,
    isDiscRemoved,
    isDiscExtractedReady,
    handleStep,
    handleBackToCollection,
    handlePlayEdit,
  ])

  const handleToggleOpen = useCallback(() => {
    if (viewMode !== 'inspect' || playbackPhase !== 'idle') return
    if (isOpen && isDiscRemoved) {
      setIsDiscRemoved(false)
      setIsOpen(false)
      return
    }
    setIsOpen((prev) => !prev)
  }, [viewMode, playbackPhase, isOpen, isDiscRemoved])

  const handleToggleDisc = useCallback(() => {
    if (viewMode !== 'inspect' || playbackPhase !== 'idle') return
    if (!isOpen) {
      setIsOpen(true)
      setIsDiscRemoved(true)
      return
    }
    setIsDiscRemoved((prev) => !prev)
  }, [viewMode, playbackPhase, isOpen])

  const handleResetView = useCallback(() => {
    if (viewMode !== 'inspect' || playbackPhase !== 'idle') return
    setIsDiscRemoved(false)
    setIsOpen(false)
    setResetToken((n) => n + 1)
  }, [viewMode, playbackPhase])

  const handleLaunchComplete = useCallback(() => {
    setPlaybackPhase('playing')
  }, [])

  const handleClosePlayer = useCallback(() => {
    setPlaybackPhase('returning')
  }, [])

  const handlePlayDirect = useCallback((index) => {
    if (typeof index === 'number') setActiveIndex(index)
    setPlaybackPhase('playing')
  }, [])

  const handleReturnComplete = useCallback(() => {
    setPlaybackPhase('idle')
  }, [])

  const activeEdition = STEELBOOKS[activeIndex] || STEELBOOKS[0]
  const totalCount = String(STEELBOOKS.length).padStart(2, '0')
  const isInspectUI = viewMode === 'inspect' || viewMode === 'entering'
  const hideStudioChrome = playbackPhase !== 'idle'

  const inspectHintText = isDiscRemoved
    ? 'Drag disc to inspect · Tap or click disc to play'
    : isOpen
      ? 'Tap disc to remove · Drag to orbit · Tap case to close'
      : 'Drag to inspect · Tap case to open'

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#080808] text-[#F2F0E9]">
      {/* Subtle top edge scrim */}
      <div
        className={`pointer-events-none fixed inset-x-0 top-0 z-10 h-20 sm:h-24 bg-gradient-to-b from-[#080808]/90 via-[#080808]/45 to-transparent transition-opacity duration-300 ${
          hideStudioChrome ? 'opacity-0' : 'opacity-100'
        }`}
        aria-hidden="true"
      />

      {/* Minimal Header with safe-area padding & 44px touch targets */}
      <header
        className={`pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:px-9 sm:py-6 transition-opacity duration-300 ${
          hideStudioChrome ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div
          className={`flex shrink-0 items-center gap-3 ${
            hideStudioChrome ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          {isInspectUI ? (
            <button
              type="button"
              onClick={handleBackToCollection}
              disabled={hideStudioChrome}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#F2F0E9]/20 bg-[#080808]/85 px-3.5 py-2 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.15em] text-[#F2F0E9]/90 backdrop-blur-md transition-colors hover:border-[#F2F0E9]/45 hover:text-[#F2F0E9]"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#B91C1C]" />
              <span>
                Back<span className="hidden min-[390px]:inline"> to Collection</span>
              </span>
            </button>
          ) : (
            <a
              href="/"
              onClick={(e) => {
                if (onNavigateHome) {
                  e.preventDefault()
                  onNavigateHome()
                }
              }}
              className="inline-flex min-h-[44px] min-w-[44px] items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-[#F2F0E9]/90 transition-colors hover:text-[#F2F0E9]"
              aria-label="SEPH Portfolio Home"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#B91C1C]" aria-hidden="true" />
              <span className="font-semibold text-[#F2F0E9]">SEPH</span>
            </a>
          )}
        </div>

        <div className="flex min-w-0 items-center gap-2 text-right font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.16em] text-[#F2F0E9]/85">
          {isInspectUI ? (
            <>
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B91C1C]" aria-hidden="true" />
              <span className="truncate">
                {activeEdition.editionNumber} — {activeEdition.title}
              </span>
            </>
          ) : (
            <span className="shrink-0">
              <span className="font-semibold text-[#F2F0E9]">{activeEdition.editionNumber}</span>
              <span className="mx-1.5 text-[#F2F0E9]/35">/</span>
              <span className="text-[#F2F0E9]/60">{totalCount}</span>
            </span>
          )}
        </div>
      </header>

      {/* Full-bleed 3D Collection & Inspection Canvas */}
      <main className="h-full w-full">
        <SteelBookStage
          editions={STEELBOOKS}
          activeIndex={activeIndex}
          stepSignal={stepSignal}
          onActiveIndexChange={setActiveIndex}
          viewMode={viewMode}
          playbackPhase={playbackPhase}
          onLaunchComplete={handleLaunchComplete}
          onReturnComplete={handleReturnComplete}
          onSelectEdition={handleSelectEdition}
          isOpen={isOpen}
          isDiscRemoved={isDiscRemoved}
          isDiscExtractedReady={isDiscExtractedReady}
          onToggleOpen={handleToggleOpen}
          onToggleDisc={handleToggleDisc}
          onPlayDisc={handlePlayEdit}
          onPlayDirect={handlePlayDirect}
          onUserExplore={dismissHint}
          resetToken={resetToken}
          reducedMotion={reducedMotion}
        />
      </main>

      {/* Subtle bottom edge scrim */}
      <div
        className={`pointer-events-none fixed inset-x-0 bottom-0 z-10 h-28 sm:h-32 bg-gradient-to-t from-[#080808]/95 via-[#080808]/55 to-transparent transition-opacity duration-300 ${
          hideStudioChrome ? 'opacity-0' : 'opacity-100'
        }`}
        aria-hidden="true"
      />

      {/* Minimal Footer — Collection Navigation OR Inspection Controls */}
      <footer
        className={`pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:px-6 sm:pb-7 transition-opacity duration-300 ${
          hideStudioChrome ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {viewMode === 'collection' && (
          <>
            <p
              className={`font-mono text-[10px] uppercase tracking-[0.2em] text-[#F2F0E9]/60 transition-opacity duration-500 ${
                showExploreHint ? 'opacity-100' : 'opacity-0'
              }`}
            >
              Drag to Explore
            </p>

            <div className="pointer-events-auto flex w-full max-w-md items-center justify-center gap-3 sm:gap-6">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label="Previous SteelBook"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#F2F0E9]/18 bg-[#080808]/80 text-[#F2F0E9] backdrop-blur-md transition-colors hover:border-[#F2F0E9]/45"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => handleSelectEdition(activeIndex)}
                className="min-h-[44px] min-w-0 flex-1 max-w-[200px] text-center sm:max-w-[260px]"
              >
                <span className="block truncate font-display text-lg font-bold uppercase tracking-[0.04em] text-[#F2F0E9] sm:text-2xl">
                  {activeEdition.title}
                </span>
                <span className="block truncate font-mono text-[10px] uppercase tracking-[0.2em] text-[#F2F0E9]/55">
                  {activeEdition.subtitle}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="Next SteelBook"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#F2F0E9]/18 bg-[#080808]/80 text-[#F2F0E9] backdrop-blur-md transition-colors hover:border-[#F2F0E9]/45"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </>
        )}

        {viewMode === 'inspect' && (
          <>
            {/* Accessible keyboard playback trigger for screen readers & Tab navigation */}
            {isDiscExtractedReady && !hideStudioChrome && (
              <button
                type="button"
                onClick={handlePlayEdit}
                className="sr-only focus:not-sr-only focus:pointer-events-auto focus:rounded-full focus:border focus:border-[#F2F0E9]/40 focus:bg-[#080808] focus:px-4 focus:py-1.5 focus:font-mono focus:text-[11px] focus:uppercase focus:tracking-[0.18em] focus:text-[#F2F0E9]"
              >
                Play {activeEdition.title} Edit
              </button>
            )}

            <p className="max-w-full px-2 text-center font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#F2F0E9]/72">
              {inspectHintText}
            </p>

            <div
              className={`flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-[#F2F0E9]/18 bg-[#080808]/88 p-1 backdrop-blur-md sm:gap-1.5 sm:rounded-full sm:p-1.5 ${
                hideStudioChrome ? 'pointer-events-none' : 'pointer-events-auto'
              }`}
            >
              <button
                type="button"
                onClick={handleToggleOpen}
                disabled={hideStudioChrome}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 py-2 font-mono text-[10px] sm:px-4 sm:text-[11px] uppercase tracking-[0.13em] text-[#F2F0E9] transition-colors hover:bg-[#F2F0E9]/12"
              >
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#B91C1C]" />
                <span>{isOpen ? 'Close Case' : 'Open Case'}</span>
              </button>

              <span className="hidden h-4 w-px bg-[#F2F0E9]/16 sm:block" aria-hidden="true" />

              <button
                type="button"
                onClick={handleToggleDisc}
                disabled={hideStudioChrome}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 py-2 font-mono text-[10px] sm:px-4 sm:text-[11px] uppercase tracking-[0.13em] text-[#F2F0E9] transition-colors hover:bg-[#F2F0E9]/12"
              >
                <Disc className="h-3.5 w-3.5 shrink-0 text-[#B91C1C]" />
                <span>{isDiscRemoved ? 'Return Disc' : 'Remove Disc'}</span>
              </button>

              <span className="hidden h-4 w-px bg-[#F2F0E9]/16 sm:block" aria-hidden="true" />

              <button
                type="button"
                onClick={handleResetView}
                disabled={hideStudioChrome}
                aria-label="Reset camera and case view"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 py-2 font-mono text-[10px] sm:px-3.5 sm:text-[11px] uppercase tracking-[0.13em] text-[#F2F0E9]/85 transition-colors hover:bg-[#F2F0E9]/12 hover:text-[#F2F0E9]"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                <span>Reset View</span>
              </button>
            </div>
          </>
        )}
      </footer>

      {/* Phase 3 Full-Viewport Cinematic Video Player (mounted only during playback) */}
      {playbackPhase === 'playing' && (
        <CinematicVideoPlayer
          key={activeEdition.id}
          edition={activeEdition}
          onClose={handleClosePlayer}
          reducedMotion={reducedMotion}
        />
      )}
    </div>
  )
}
