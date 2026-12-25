import { useCallback, useEffect, useRef, useState } from 'react'
import {
  RotateCcw,
  Disc,
  FolderOpen,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ArrowDown,
  Play,
} from 'lucide-react'
import { STEELBOOKS } from '../data/steelbooks'
import SteelBookStage from '../components/steelbook/SteelBookStage'
import CinematicVideoPlayer from '../components/steelbook/CinematicVideoPlayer'
import { detectInitialQualityTier } from '../components/steelbook/performanceTier'
import { FilmAtmosphere } from '../components/portfolio/FilmAtmosphere'
import CinematicCursorTrail from '../components/portfolio/CinematicCursorTrail'
import OpticalEntrance from '../components/portfolio/OpticalEntrance'
import PortfolioNavbar from '../components/portfolio/PortfolioNavbar'
import PortfolioAbout from '../components/portfolio/PortfolioAbout'
import PortfolioServices from '../components/portfolio/PortfolioServices'
import PortfolioContact from '../components/portfolio/PortfolioContact'

/**
 * Integrated Phase 4.3 SEPH Portfolio Experience (/portfolio-preview).
 * Uses Wosker Demo (SEPH wordmark), Archivo Black (headings), Manrope (body/nav),
 * and IBM Plex Mono (sparing metadata) on a shared 12/6/4 grid around the preserved
 * 3D SteelBook carousel and playback pipeline.
 */
export default function PortfolioPreview() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [stepSignal, setStepSignal] = useState({ seq: 0, delta: 0 })
  const [viewMode, setViewMode] = useState('collection') // 'collection' | 'entering' | 'inspect' | 'exiting'
  const [isOpen, setIsOpen] = useState(false)
  const [isCaseOpenedReady, setIsCaseOpenedReady] = useState(false)
  const [isDiscRemoved, setIsDiscRemoved] = useState(false)
  const [isDiscExtractedReady, setIsDiscExtractedReady] = useState(false)
  const [playbackPhase, setPlaybackPhase] = useState('idle') // 'idle' | 'launching' | 'playing' | 'returning'
  const [launchMode, setLaunchMode] = useState('disc') // 'disc' | 'direct'
  const [resetToken, setResetToken] = useState(0)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [isCoarsePointer, setIsCoarsePointer] = useState(false)
  const [showExploreHint, setShowExploreHint] = useState(true)
  const [isLowTier] = useState(() => detectInitialQualityTier() === 'low')

  const [stageReady, setStageReady] = useState(false)
  const [assetsReady, setAssetsReady] = useState(false)
  const [entranceComplete, setEntranceComplete] = useState(false)

  const workSectionRef = useRef(null)
  const bgParallaxRef = useRef(null)
  const [isCollectionInView, setIsCollectionInView] = useState(true)

  const timersRef = useRef([])
  const autoPlayPendingRef = useRef(false)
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
    autoPlayPendingRef.current = false
  }, [])

  useEffect(() => {
    return () => clearScheduledTimers()
  }, [clearScheduledTimers])

  useEffect(() => {
    const prevHtmlBg = document.documentElement.style.backgroundColor
    const prevBodyBg = document.body.style.backgroundColor
    document.documentElement.style.backgroundColor = '#100F0D'
    document.body.style.backgroundColor = '#100F0D'
    return () => {
      document.documentElement.style.backgroundColor = prevHtmlBg
      document.body.style.backgroundColor = prevBodyBg
    }
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const handleChange = (e) => setReducedMotion(e.matches)
    mq.addEventListener('change', handleChange)
    return () => mq.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => {
    let cancelled = false

    const imageUrls = [
      '/assets/images/vintage-print-bg.webp',
      ...STEELBOOKS.map((item) => encodeURI(decodeURI(item.artworkUrl))),
    ]

    const imagePromises = imageUrls.map(
      (url) =>
        new Promise((resolve) => {
          const img = new Image()
          img.onload = resolve
          img.onerror = resolve
          img.src = url
        })
    )

    const fontPromise = document.fonts?.ready || Promise.resolve()
    const timeoutFallback = new Promise((resolve) => window.setTimeout(resolve, 2400))

    Promise.race([Promise.all([...imagePromises, fontPromise]), timeoutFallback]).then(() => {
      if (!cancelled) setAssetsReady(true)
    })

    const stageSafetyTimer = window.setTimeout(() => {
      if (!cancelled) setStageReady(true)
    }, 3000)

    return () => {
      cancelled = true
      window.clearTimeout(stageSafetyTimer)
    }
  }, [])

  useEffect(() => {
    const shouldLockScroll =
      !entranceComplete || viewMode !== 'collection' || playbackPhase !== 'idle'
    const prevOverflow = document.body.style.overflow
    if (shouldLockScroll) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = prevOverflow || ''
    }
  }, [entranceComplete, viewMode, playbackPhase])

  useEffect(() => {
    const el = workSectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry) setIsCollectionInView(entry.isIntersecting)
      },
      { threshold: 0.02 }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!entranceComplete || !showExploreHint) return
    const id = window.setTimeout(() => setShowExploreHint(false), 4800)
    return () => window.clearTimeout(id)
  }, [entranceComplete, showExploreHint])

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)')
    const mqStrict = window.matchMedia('(hover: none) and (pointer: coarse)')
    const updatePointer = () => {
      setIsCoarsePointer(mqStrict.matches || mq.matches)
    }
    const onTouch = () => setIsCoarsePointer(true)
    updatePointer()
    mq.addEventListener('change', updatePointer)
    mqStrict.addEventListener('change', updatePointer)
    window.addEventListener('touchstart', onTouch, { passive: true, once: true })
    return () => {
      mq.removeEventListener('change', updatePointer)
      mqStrict.removeEventListener('change', updatePointer)
      window.removeEventListener('touchstart', onTouch)
    }
  }, [])

  useEffect(() => {
    if (viewMode !== 'inspect' || !isOpen) {
      setIsCaseOpenedReady(false)
      return
    }
    if (reducedMotion) {
      setIsCaseOpenedReady(true)
      return
    }
    const id = window.setTimeout(() => {
      setIsCaseOpenedReady(true)
    }, 880)
    return () => window.clearTimeout(id)
  }, [viewMode, isOpen, reducedMotion])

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

  const dismissHint = useCallback(() => setShowExploreHint(false), [])
  const handleStageReady = useCallback(() => setStageReady(true), [])
  const handleEntranceComplete = useCallback(() => setEntranceComplete(true), [])

  const handleSelectEdition = useCallback(
    (index) => {
      const snap = stateSnapshotRef.current
      if (snap.viewMode !== 'collection') return
      if (snap.playbackPhase !== 'idle') {
        if (snap.playbackPhase === 'returning' && launchMode === 'direct') {
          setPlaybackPhase('idle')
        } else {
          return
        }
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
    [clearScheduledTimers, reducedMotion, launchMode]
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

    if (curDisc) setIsDiscRemoved(false)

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
      if (viewMode !== 'collection') return
      if (playbackPhase !== 'idle') {
        if (playbackPhase === 'returning' && launchMode === 'direct') {
          setPlaybackPhase('idle')
        } else {
          return
        }
      }
      dismissHint()
      setStepSignal((prev) => ({ seq: prev.seq + 1, delta }))
      setActiveIndex(
        (prev) => (((prev + delta) % STEELBOOKS.length) + STEELBOOKS.length) % STEELBOOKS.length
      )
    },
    [viewMode, playbackPhase, launchMode, dismissHint]
  )

  const handlePlayEdit = useCallback(() => {
    if (
      stateSnapshotRef.current.viewMode !== 'inspect' ||
      !stateSnapshotRef.current.isDiscRemoved ||
      stateSnapshotRef.current.playbackPhase !== 'idle' ||
      autoPlayPendingRef.current
    ) {
      return
    }
    setLaunchMode('disc')
    setPlaybackPhase('launching')
  }, [])

  // Clicking the disc inside an opened case extracts it and launches playback automatically
  const handleDiscAutoPlay = useCallback(() => {
    const snap = stateSnapshotRef.current
    if (snap.viewMode !== 'inspect' || snap.playbackPhase !== 'idle' || autoPlayPendingRef.current) {
      return
    }
    if (snap.isDiscRemoved) {
      setLaunchMode('disc')
      setPlaybackPhase('launching')
      return
    }
    clearScheduledTimers()
    autoPlayPendingRef.current = true
    setIsDiscRemoved(true)
    const extractWait = reducedMotion ? 0 : 880
    const id = window.setTimeout(() => {
      autoPlayPendingRef.current = false
      const latest = stateSnapshotRef.current
      if (latest.viewMode === 'inspect' && latest.playbackPhase === 'idle') {
        setLaunchMode('disc')
        setPlaybackPhase('launching')
      }
    }, extractWait)
    timersRef.current.push(id)
  }, [clearScheduledTimers, reducedMotion])

  // "Watch Now" bypasses inspection and plays the active edition directly
  const handleWatchNow = useCallback(() => {
    const snap = stateSnapshotRef.current
    if (snap.viewMode !== 'collection' || snap.playbackPhase !== 'idle' || autoPlayPendingRef.current) {
      return
    }
    clearScheduledTimers()
    setShowExploreHint(false)
    setLaunchMode('direct')
    setPlaybackPhase('launching')
  }, [clearScheduledTimers])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!entranceComplete || playbackPhase !== 'idle') return

      if (viewMode === 'collection' && isCollectionInView) {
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
    entranceComplete,
    viewMode,
    isCollectionInView,
    playbackPhase,
    isDiscRemoved,
    isDiscExtractedReady,
    handleStep,
    handleBackToCollection,
    handlePlayEdit,
  ])

  const handleToggleOpen = useCallback(() => {
    if (viewMode !== 'inspect' || playbackPhase !== 'idle' || autoPlayPendingRef.current) return
    if (isOpen && isDiscRemoved) {
      setIsDiscRemoved(false)
      setIsOpen(false)
      return
    }
    setIsOpen((prev) => !prev)
  }, [viewMode, playbackPhase, isOpen, isDiscRemoved])

  const handleToggleDisc = useCallback(() => {
    if (viewMode !== 'inspect' || playbackPhase !== 'idle' || autoPlayPendingRef.current) return
    if (!isOpen) {
      setIsOpen(true)
      setIsDiscRemoved(true)
      return
    }
    setIsDiscRemoved((prev) => !prev)
  }, [viewMode, playbackPhase, isOpen])

  const handleResetView = useCallback(() => {
    if (viewMode !== 'inspect' || playbackPhase !== 'idle') return
    clearScheduledTimers()
    setIsDiscRemoved(false)
    setIsOpen(false)
    setResetToken((n) => n + 1)
  }, [viewMode, playbackPhase, clearScheduledTimers])

  const handleLaunchComplete = useCallback(() => setPlaybackPhase('playing'), [])
  const handleClosePlayer = useCallback(() => {
    clearScheduledTimers()
    setPlaybackPhase('returning')
  }, [clearScheduledTimers])
  const handlePlayDirect = useCallback((index) => {
    if (typeof index === 'number') setActiveIndex(index)
    setLaunchMode('direct')
    setPlaybackPhase('playing')
  }, [])
  const handleReturnComplete = useCallback(() => setPlaybackPhase('idle'), [])

  const scrollToAbout = () => {
    const el = document.getElementById('about')
    if (!el) return
    el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
  }

  const activeEdition = STEELBOOKS[activeIndex] || STEELBOOKS[0]
  const totalCount = String(STEELBOOKS.length).padStart(2, '0')
  const isCollectionUI = viewMode === 'collection'
  const isInspectUI = viewMode === 'inspect' || viewMode === 'entering'
  const hideNav = !isCollectionUI || playbackPhase !== 'idle'
  const hideStudioChrome = playbackPhase !== 'idle'

  // Smooth mouse-responsive parallax on the homepage halftone cloud backdrop
  // Max ±12px horizontal / ±8px vertical, damped RAF interpolation, disabled on touch & reduced motion
  useEffect(() => {
    const layer = bgParallaxRef.current
    if (!layer) return

    const canParallax =
      !reducedMotion &&
      isCollectionUI &&
      playbackPhase === 'idle' &&
      isCollectionInView &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches

    if (!canParallax) {
      layer.style.transform = 'translate3d(0px, 0px, 0px) scale(1.04)'
      return
    }

    let targetX = 0
    let targetY = 0
    let currentX = 0
    let currentY = 0
    let rafId = null

    const tick = () => {
      currentX += (targetX - currentX) * 0.08
      currentY += (targetY - currentY) * 0.08
      layer.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0px) scale(1.04)`

      if (Math.abs(targetX - currentX) > 0.04 || Math.abs(targetY - currentY) > 0.04) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        rafId = null
      }
    }

    const startLoop = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const onPointerMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return
      const vw = window.innerWidth || 1
      const vh = window.innerHeight || 1
      const nx = Math.max(-1, Math.min(1, (e.clientX / vw - 0.5) * 2))
      const ny = Math.max(-1, Math.min(1, (e.clientY / vh - 0.5) * 2))
      targetX = -nx * 12
      targetY = -ny * 8
      startLoop()
    }

    const onPointerLeave = () => {
      targetX = 0
      targetY = 0
      startLoop()
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.addEventListener('mouseleave', onPointerLeave, { passive: true })

    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('mouseleave', onPointerLeave)
      if (rafId !== null) window.cancelAnimationFrame(rafId)
    }
  }, [reducedMotion, isCollectionUI, playbackPhase, isCollectionInView])

  const inspectHintText = isDiscRemoved
    ? `${isCoarsePointer ? 'Tap' : 'Click'} disc to play · Drag to rotate`
    : isOpen
      ? `${isCoarsePointer ? 'Tap' : 'Click'} disc to play · Drag to orbit`
      : null

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-clip bg-[#100F0D] font-manrope text-[#F1E9DA] selection:bg-[#F1E9DA] selection:text-[#100F0D]">
      {/* Subtle photographic film grain & micro-dust (faded during case inspection and playback) */}
      <FilmAtmosphere
        reduced={reducedMotion || isLowTier}
        visible={isCollectionUI && playbackPhase === 'idle'}
      />

      {/* Minimal 12x7 film-frame cursor trail (desktop mouse only, hidden during playback) */}
      <CinematicCursorTrail
        active={entranceComplete && playbackPhase === 'idle'}
        reducedMotion={reducedMotion}
        primaryColor="#F1E9DA"
        secondaryColor="#AAA397"
      />

      {/* Optical SEPH Wosker entrance */}
      {!entranceComplete && (
        <OpticalEntrance
          isReady={stageReady && assetsReady}
          reducedMotion={reducedMotion}
          onComplete={handleEntranceComplete}
        />
      )}

      {/* Centered persistent navigation */}
      <PortfolioNavbar hidden={hideNav || !entranceComplete} reducedMotion={reducedMotion} />

      <main className="relative">
        {/* ── 1. HOMEPAGE / WORK: Vintage Halftone Backdrop + Wosker SEPH + Preserved 3D SteelBook Carousel ── */}
        <section
          id="work"
          ref={workSectionRef}
          className="relative h-[100dvh] w-full overflow-hidden bg-[#100F0D]"
        >
          {/* Vintage Print Halftone Cloud Backdrop (transparent WebGL sits above; fades during inspection) */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-0 overflow-hidden transition-opacity duration-500 ${
              isCollectionUI && !hideStudioChrome ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div
              ref={bgParallaxRef}
              style={{ transform: 'translate3d(0px, 0px, 0px) scale(1.04)' }}
              className="absolute -inset-4 h-[calc(100%+2rem)] w-[calc(100%+2rem)] will-change-transform"
            >
              <img
                src="/assets/images/vintage-print-bg.webp"
                alt=""
                decoding="async"
                className="h-full w-full object-cover object-center select-none"
              />
              {/* Keep centre deep & unobstructed while integrating outer print edges smoothly */}
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_52%,rgba(16,15,13,0.42)_0%,rgba(16,15,13,0.08)_56%,rgba(16,15,13,0.38)_100%)]" />
            </div>
          </div>

          {/* Preserved 3D SteelBook Carousel & Inspection Stage with transparent canvas background */}
          <div className="relative z-[1] h-full w-full">
            <SteelBookStage
              editions={STEELBOOKS}
              activeIndex={activeIndex}
              stepSignal={stepSignal}
              onActiveIndexChange={setActiveIndex}
              viewMode={viewMode}
              playbackPhase={playbackPhase}
              launchMode={launchMode}
              sideCasesRotateOnly
              showOpenDiscPlayHint
              onLaunchComplete={handleLaunchComplete}
              onReturnComplete={handleReturnComplete}
              onSelectEdition={handleSelectEdition}
              isOpen={isOpen}
              isDiscRemoved={isDiscRemoved}
              isDiscExtractedReady={isDiscExtractedReady}
              isCaseOpenedReady={isCaseOpenedReady}
              onToggleOpen={handleToggleOpen}
              onToggleDisc={handleDiscAutoPlay}
              onPlayDisc={handlePlayEdit}
              onPlayDirect={handlePlayDirect}
              onUserExplore={dismissHint}
              onStageReady={handleStageReady}
              embedded
              heroCollectionLayout
              transparentBackground
              paused={!isCollectionInView}
              resetToken={resetToken}
              reducedMotion={reducedMotion}
            />
          </div>

          {/* Lower hero viewfinder corner marks (faded during inspection & playback) */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-5 bottom-16 z-10 mx-auto flex max-w-[1600px] justify-between sm:inset-x-8 sm:bottom-20 lg:inset-x-12 transition-opacity duration-500 ${
              isCollectionUI && !hideStudioChrome ? 'opacity-40' : 'opacity-0'
            }`}
          >
            <span className="h-5 w-5 border-b border-l border-[#F1E9DA]/45 sm:h-6 sm:w-6" />
            <span className="h-5 w-5 border-b border-r border-[#F1E9DA]/45 sm:h-6 sm:w-6" />
          </div>

          {/* UPPER CENTRE: Restored Solid Warm-Ivory Wosker Demo SEPH Wordmark */}
          <div
            className={`pointer-events-none absolute inset-x-0 top-[calc(max(0.75rem,env(safe-area-inset-top))+3.5rem)] z-20 flex justify-center px-5 sm:top-[calc(env(safe-area-inset-top)+4.4rem)] transition-all duration-500 ${
              isCollectionUI && !hideStudioChrome
                ? 'translate-y-0 opacity-100'
                : '-translate-y-3 opacity-0'
            }`}
          >
            <h1 className="relative inline-block font-wosker text-[clamp(3.75rem,11vw,8.75rem)] uppercase leading-[0.88] tracking-[-0.02em] text-[#F1E9DA] select-none">
              SEPH
            </h1>
          </div>

          {/* Top Inspection Bar (visible only when a SteelBook is isolated) */}
          {!hideStudioChrome && isInspectUI && (
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 mx-auto flex max-w-[1600px] items-center justify-between gap-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] sm:px-8 sm:py-5 lg:px-12">
              <button
                type="button"
                onClick={handleBackToCollection}
                className="pointer-events-auto inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#393632] bg-[#100F0D]/90 px-4 py-2 font-manrope text-[13px] font-medium text-[#F1E9DA] transition-all duration-200 hover:border-[#AAA397] hover:text-[#FFF8EB]"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#F1E9DA]" />
                <span>Back</span>
              </button>

              <div className="flex min-w-0 items-center gap-2 text-right font-plex text-xs tracking-[0.08em] text-[#F1E9DA]/85">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#F1E9DA]" aria-hidden="true" />
                <span className="truncate">
                  {activeEdition.editionNumber} — {activeEdition.title}
                </span>
              </div>
            </div>
          )}

          {/* Bottom Collection Controls OR Inspection Controls */}
          <div
            className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 mx-auto flex max-w-[1600px] flex-col items-center pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] sm:px-8 sm:pb-6 lg:px-12 transition-opacity duration-300 ${
              hideStudioChrome ? 'opacity-0' : 'opacity-100'
            }`}
          >
            {isCollectionUI && (
              <>
                <p className="mb-2 font-manrope text-xs tracking-[0.02em] text-[#AAA397] transition-opacity duration-200">
                  {isCoarsePointer ? 'Tap to Explore' : 'Click to Explore'}
                </p>

                <div className="pointer-events-auto grid w-full max-w-md grid-cols-[44px_minmax(0,1fr)_44px] items-center justify-items-center gap-3 sm:gap-6">
                  <button
                    type="button"
                    onClick={() => handleStep(-1)}
                    aria-label="Previous SteelBook"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#393632] bg-[#100F0D]/85 text-[#F1E9DA] transition-colors duration-200 hover:border-[#FFF8EB] hover:text-[#FFF8EB]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectEdition(activeIndex)}
                    className="group flex min-h-[44px] w-full max-w-[220px] flex-col items-center justify-center gap-[7px] text-center sm:max-w-[290px]"
                  >
                    <span className="inline-block max-w-full truncate font-archivo text-base uppercase leading-[1.1] tracking-[-0.02em] text-[#F1E9DA] transition-colors duration-200 group-hover:text-[#FFF8EB] sm:text-xl">
                      {activeEdition.title}
                    </span>
                    <span className="inline-block max-w-full truncate font-manrope text-xs font-medium leading-[1.2] text-[#AAA397]">
                      {activeEdition.subtitle}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStep(1)}
                    aria-label="Next SteelBook"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#393632] bg-[#100F0D]/85 text-[#F1E9DA] transition-colors duration-200 hover:border-[#FFF8EB] hover:text-[#FFF8EB]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* Minimal Watch Now action bypassing inspection */}
                <button
                  type="button"
                  onClick={handleWatchNow}
                  className="pointer-events-auto mt-2.5 inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center gap-1.5 rounded-full border border-[#393632] bg-[#100F0D]/80 px-4 py-1.5 font-manrope text-xs font-medium tracking-[0.02em] text-[#F1E9DA] transition-all duration-200 hover:border-[#AAA397] hover:bg-[#100F0D] hover:text-[#FFF8EB]"
                >
                  <Play className="h-3 w-3 shrink-0 fill-current" />
                  <span>Watch Now</span>
                </button>

                {/* Bottom edge metadata row: Video Editor | Scroll ↓ | 01 / 03 */}
                <div className="mt-3.5 grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs text-[#AAA397]">
                  <span className="inline-flex items-center gap-1.5 justify-self-start whitespace-nowrap font-plex tracking-[0.06em] uppercase sm:gap-2 sm:tracking-[0.08em]">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#F1E9DA]" aria-hidden="true" />
                    <span>Video Editor</span>
                  </span>

                  <button
                    type="button"
                    onClick={scrollToAbout}
                    aria-label="Scroll to About section"
                    className="pointer-events-auto inline-flex min-h-[28px] items-center justify-center gap-1.5 justify-self-center whitespace-nowrap font-manrope text-xs font-medium text-[#AAA397] transition-colors hover:text-[#FFF8EB]"
                  >
                    <span>Scroll</span>
                    <ArrowDown className="h-3 w-3 shrink-0" />
                  </button>

                  <span className="justify-self-end whitespace-nowrap font-plex tracking-[0.08em]">
                    <span className="text-[#F1E9DA]">{activeEdition.editionNumber}</span>
                    <span className="mx-1 text-[#393632]">/</span>
                    <span>{totalCount}</span>
                  </span>
                </div>
              </>
            )}

            {viewMode === 'inspect' && (
              <>
                {(isOpen || isDiscExtractedReady) && !hideStudioChrome && (
                  <button
                    type="button"
                    onClick={handleDiscAutoPlay}
                    className="sr-only focus:not-sr-only focus:pointer-events-auto focus:rounded-full focus:border focus:border-[#AAA397] focus:bg-[#100F0D] focus:px-4 focus:py-1.5 focus:font-manrope focus:text-xs focus:font-medium focus:text-[#F1E9DA]"
                  >
                    Play {activeEdition.title} Edit
                  </button>
                )}

                {!isOpen ? (
                  <button
                    type="button"
                    onClick={handleToggleOpen}
                    disabled={hideStudioChrome}
                    className="pointer-events-auto inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#393632] bg-[#100F0D]/90 px-5 py-2 font-manrope text-xs sm:text-[13px] font-medium text-[#F1E9DA] transition-all duration-200 hover:border-[#AAA397] hover:text-[#FFF8EB]"
                  >
                    <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#F1E9DA]" />
                    <span>Open Case</span>
                  </button>
                ) : (
                  <>
                    <p className="mb-2 max-w-full px-2 text-center font-manrope text-xs text-[#AAA397] transition-opacity duration-200">
                      {inspectHintText}
                    </p>

                    <div
                      className={`flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-[#393632] bg-[#100F0D]/90 p-1 sm:gap-1.5 sm:rounded-full sm:p-1.5 ${
                        hideStudioChrome ? 'pointer-events-none' : 'pointer-events-auto'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={handleToggleOpen}
                        disabled={hideStudioChrome}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-2 font-manrope text-xs sm:px-4 sm:text-[13px] font-medium text-[#F1E9DA] transition-colors hover:bg-[#F1E9DA]/12 hover:text-[#FFF8EB]"
                      >
                        <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#F1E9DA]" />
                        <span>Close Case</span>
                      </button>

                      <span className="hidden h-4 w-px bg-[#393632] sm:block" aria-hidden="true" />

                      <button
                        type="button"
                        onClick={handleToggleDisc}
                        disabled={hideStudioChrome}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-2 font-manrope text-xs sm:px-4 sm:text-[13px] font-medium text-[#F1E9DA] transition-colors hover:bg-[#F1E9DA]/12 hover:text-[#FFF8EB]"
                      >
                        <Disc className="h-3.5 w-3.5 shrink-0 text-[#F1E9DA]" />
                        <span>{isDiscRemoved ? 'Return Disc' : 'Remove Disc'}</span>
                      </button>

                      <span className="hidden h-4 w-px bg-[#393632] sm:block" aria-hidden="true" />

                      <button
                        type="button"
                        onClick={handleResetView}
                        disabled={hideStudioChrome}
                        aria-label="Reset camera and case view"
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-2 font-manrope text-xs sm:px-4 sm:text-[13px] font-medium text-[#AAA397] transition-colors hover:bg-[#F1E9DA]/12 hover:text-[#FFF8EB]"
                      >
                        <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                        <span>Reset View</span>
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </section>

        {/* ── 2. ABOUT ME ── */}
        <PortfolioAbout
          reducedMotion={reducedMotion}
          isLowTier={isLowTier}
          texturesHidden={hideStudioChrome}
        />

        {/* ── 3. SERVICES ── */}
        <PortfolioServices
          reducedMotion={reducedMotion}
          isLowTier={isLowTier}
          texturesHidden={hideStudioChrome}
        />

        {/* ── 4. GET IN TOUCH ── */}
        <PortfolioContact
          reducedMotion={reducedMotion}
          isLowTier={isLowTier}
          texturesHidden={hideStudioChrome}
        />
      </main>

      {/* Full-Viewport Cinematic Video Player (preserves clean #080808 black background) */}
      {playbackPhase === 'playing' && (
        <CinematicVideoPlayer
          key={activeEdition.id}
          edition={activeEdition}
          onClose={handleClosePlayer}
          reducedMotion={reducedMotion}
          accentColor="#F1E9DA"
        />
      )}
    </div>
  )
}
