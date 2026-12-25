import { useCallback, useEffect, useRef, useState } from 'react'
import { X, Play, Pause, Volume2, VolumeX, Maximize, Minimize } from 'lucide-react'
import { formatDuration } from '../../utils/formatTime'

/**
 * Full-viewport near-black (#080808) cinematic video player for Phase 3.
 * Preserves native aspect ratio, survives React StrictMode remounts cleanly,
 * handles autoplay restrictions, inactivity hiding, loading/error states,
 * keyboard shortcuts, and mobile touch scrubbing.
 */
export default function CinematicVideoPlayer({
  edition,
  onClose,
  reducedMotion = false,
  accentColor = '#B91C1C',
}) {
  const containerRef = useRef(null)
  const videoRef = useRef(null)
  const scrubRef = useRef(null)
  const inactivityTimerRef = useRef(null)
  const isClosingRef = useRef(false)

  const [isVisible, setIsVisible] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [autoplayBlocked, setAutoplayBlocked] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [isMuted, setIsMuted] = useState(false)
  const [volume, setVolume] = useState(1)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [controlsVisible, setControlsVisible] = useState(true)
  const [isCoarsePointer, setIsCoarsePointer] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(hover: none) and (pointer: coarse)')
    setIsCoarsePointer(mq.matches)
    const onChange = (e) => setIsCoarsePointer(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const cleanVideoUrl = edition?.videoUrl ? encodeURI(decodeURI(edition.videoUrl)) : ''
  const cleanPosterUrl = edition?.artworkUrl ? encodeURI(decodeURI(edition.artworkUrl)) : ''

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => setIsVisible(true))
    return () => window.cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow || ''
    }
  }, [])

  const clearInactivityTimer = useCallback(() => {
    if (inactivityTimerRef.current) {
      window.clearTimeout(inactivityTimerRef.current)
      inactivityTimerRef.current = null
    }
  }, [])

  const scheduleControlsHide = useCallback(() => {
    clearInactivityTimer()
    setControlsVisible(true)
    if (isPlaying && !autoplayBlocked && !errorMessage) {
      inactivityTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false)
      }, 2600)
    }
  }, [clearInactivityTimer, isPlaying, autoplayBlocked, errorMessage])

  useEffect(() => {
    scheduleControlsHide()
    return clearInactivityTimer
  }, [isPlaying, scheduleControlsHide, clearInactivityTimer])

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return
    isClosingRef.current = true
    clearInactivityTimer()

    const video = videoRef.current
    if (video) {
      try {
        video.pause()
        video.muted = true
      } catch {
        // Ignore
      }
    }

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    }

    setIsVisible(false)
    const fadeDelay = reducedMotion ? 0 : 280
    window.setTimeout(() => {
      onClose?.()
    }, fadeDelay)
  }, [clearInactivityTimer, onClose, reducedMotion])

  const togglePlay = useCallback(() => {
    const video = videoRef.current
    if (!video || errorMessage) return

    if (video.paused || video.ended) {
      const playPromise = video.play()
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            setIsPlaying(true)
            setIsLoading(false)
            setAutoplayBlocked(false)
          })
          .catch((err) => {
            setIsPlaying(false)
            if (err?.name === 'NotAllowedError') {
              setAutoplayBlocked(true)
            }
          })
      }
    } else {
      video.pause()
      setIsPlaying(false)
    }
    scheduleControlsHide()
  }, [errorMessage, scheduleControlsHide])

  const toggleMute = useCallback(
    (e) => {
      if (e) e.stopPropagation()
      const video = videoRef.current
      if (!video) return

      if (isMuted) {
        video.muted = false
        video.volume = volume > 0 ? volume : 0.8
        if (volume === 0) setVolume(0.8)
        setIsMuted(false)
      } else {
        video.muted = true
        setIsMuted(true)
      }
      scheduleControlsHide()
    },
    [isMuted, volume, scheduleControlsHide]
  )

  const handleVolumeChange = (e) => {
    e.stopPropagation()
    const nextVol = parseFloat(e.target.value)
    setVolume(nextVol)
    const video = videoRef.current
    if (video) {
      video.volume = nextVol
      if (nextVol === 0) {
        video.muted = true
        setIsMuted(true)
      } else {
        video.muted = false
        setIsMuted(false)
      }
    }
    scheduleControlsHide()
  }

  const toggleFullscreen = useCallback(
    (e) => {
      if (e) e.stopPropagation()
      const container = containerRef.current
      const video = videoRef.current
      if (!container) return

      if (!document.fullscreenElement) {
        if (container.requestFullscreen) {
          container.requestFullscreen().catch(() => {})
        } else if (video?.webkitEnterFullscreen) {
          try {
            video.webkitEnterFullscreen()
          } catch {
            // Ignore
          }
        }
      } else {
        document.exitFullscreen().catch(() => {})
      }
      scheduleControlsHide()
    },
    [scheduleControlsHide]
  )

  const seekToClientX = useCallback(
    (clientX) => {
      const video = videoRef.current
      const scrub = scrubRef.current
      if (!video || !duration || !scrub) return

      const rect = scrub.getBoundingClientRect()
      const ratio = Math.max(0, Math.min((clientX - rect.left) / Math.max(rect.width, 1), 1))
      const targetTime = ratio * duration
      video.currentTime = targetTime
      setCurrentTime(targetTime)
      scheduleControlsHide()
    },
    [duration, scheduleControlsHide]
  )

  const handleSeekPointerDown = (e) => {
    e.stopPropagation()
    const activeId = e.pointerId
    seekToClientX(e.clientX)

    const onMove = (ev) => {
      if (ev.pointerId === activeId) seekToClientX(ev.clientX)
    }
    const onUp = (ev) => {
      if (ev.pointerId !== activeId) return
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    const video = videoRef.current
    const onWebkitBegin = () => setIsFullscreen(true)
    const onWebkitEnd = () => setIsFullscreen(false)

    document.addEventListener('fullscreenchange', onFsChange)
    video?.addEventListener('webkitbeginfullscreen', onWebkitBegin)
    video?.addEventListener('webkitendfullscreen', onWebkitEnd)
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange)
      video?.removeEventListener('webkitbeginfullscreen', onWebkitBegin)
      video?.removeEventListener('webkitendfullscreen', onWebkitEnd)
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return

      if (e.key === 'Escape') {
        e.preventDefault()
        handleClose()
      } else if (e.code === 'Space' || e.key.toLowerCase() === 'k') {
        e.preventDefault()
        togglePlay()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        const video = videoRef.current
        if (video) {
          video.currentTime = Math.max(0, video.currentTime - 5)
          setCurrentTime(video.currentTime)
        }
        scheduleControlsHide()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        const video = videoRef.current
        if (video && duration) {
          video.currentTime = Math.min(duration, video.currentTime + 5)
          setCurrentTime(video.currentTime)
        }
        scheduleControlsHide()
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault()
        toggleMute()
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault()
        toggleFullscreen()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleClose, togglePlay, toggleMute, toggleFullscreen, duration, scheduleControlsHide])

  const startPlayback = useCallback(() => {
    const video = videoRef.current
    if (!video || !cleanVideoUrl) {
      setIsLoading(false)
      setErrorMessage('Video source unavailable.')
      return
    }

    setErrorMessage('')
    setAutoplayBlocked(false)

    // Ensure src attribute remains intact across React StrictMode double-invocations
    if (video.getAttribute('src') !== cleanVideoUrl) {
      video.setAttribute('src', cleanVideoUrl)
      video.load()
    } else if (video.readyState === 0) {
      video.load()
    }

    if (video.readyState >= 2) {
      setIsLoading(false)
    } else {
      setIsLoading(true)
    }

    if (video.duration && !isNaN(video.duration) && isFinite(video.duration)) {
      setDuration(video.duration)
    }

    const playPromise = video.play()
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          setIsPlaying(true)
          setIsLoading(false)
          setAutoplayBlocked(false)
        })
        .catch((err) => {
          setIsPlaying(false)
          // Ignore AbortError from React StrictMode unmount/remount or source switch;
          // preserve loading state until metadata/canplay arrives.
          if (err?.name === 'AbortError') return
          setIsLoading(false)
          if (err?.name === 'NotAllowedError') {
            setAutoplayBlocked(true)
          }
        })
    }
  }, [cleanVideoUrl])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !cleanVideoUrl) return

    const syncDuration = () => {
      if (video.duration && !isNaN(video.duration) && isFinite(video.duration)) {
        setDuration(video.duration)
      }
    }
    const onTimeUpdate = () => setCurrentTime(video.currentTime)
    const onLoadedData = () => {
      syncDuration()
      setIsLoading(false)
    }
    const onWaiting = () => setIsLoading(true)
    const onCanPlay = () => {
      syncDuration()
      setIsLoading(false)
    }
    const onPlaying = () => {
      syncDuration()
      setIsPlaying(true)
      setIsLoading(false)
      setAutoplayBlocked(false)
    }
    const onPause = () => setIsPlaying(false)
    const onEnded = () => {
      setIsPlaying(false)
      setControlsVisible(true)
    }
    const onError = () => {
      setIsLoading(false)
      setIsPlaying(false)
      setErrorMessage('Unable to play this video edit.')
      setControlsVisible(true)
    }

    video.addEventListener('timeupdate', onTimeUpdate)
    video.addEventListener('loadedmetadata', syncDuration)
    video.addEventListener('durationchange', syncDuration)
    video.addEventListener('loadeddata', onLoadedData)
    video.addEventListener('waiting', onWaiting)
    video.addEventListener('canplay', onCanPlay)
    video.addEventListener('playing', onPlaying)
    video.addEventListener('play', onPlaying)
    video.addEventListener('pause', onPause)
    video.addEventListener('ended', onEnded)
    video.addEventListener('error', onError)

    startPlayback()

    // IMPORTANT: Never strip `src` or call `load()` in cleanup so React StrictMode remounts preserve the media source
    return () => {
      video.removeEventListener('timeupdate', onTimeUpdate)
      video.removeEventListener('loadedmetadata', syncDuration)
      video.removeEventListener('durationchange', syncDuration)
      video.removeEventListener('loadeddata', onLoadedData)
      video.removeEventListener('waiting', onWaiting)
      video.removeEventListener('canplay', onCanPlay)
      video.removeEventListener('playing', onPlaying)
      video.removeEventListener('play', onPlaying)
      video.removeEventListener('pause', onPause)
      video.removeEventListener('ended', onEnded)
      video.removeEventListener('error', onError)
      try {
        video.pause()
      } catch {
        // Ignore
      }
    }
  }, [cleanVideoUrl, startPlayback])

  const handleVideoTap = () => {
    if (isCoarsePointer && !controlsVisible && isPlaying) {
      scheduleControlsHide()
      return
    }
    togglePlay()
  }

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0
  const formattedCurrent = formatDuration(currentTime) || '00:00'
  const formattedDuration = formatDuration(duration) || '00:00'
  const showUI = controlsVisible || !isPlaying || isLoading || Boolean(errorMessage)

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${edition?.title || 'Project'} video player`}
      onPointerMove={scheduleControlsHide}
      onPointerDown={scheduleControlsHide}
      className={`fixed inset-0 z-40 flex h-[100dvh] w-full items-center justify-center bg-[#080808] text-[#F2F0E9] select-none transition-opacity ${
        reducedMotion ? 'duration-150' : 'duration-300'
      } ${isVisible ? 'opacity-100' : 'opacity-0'} ${!showUI ? 'cursor-none' : ''}`}
    >
      {/* Centered video preserving original aspect ratio with zero cropping */}
      {cleanVideoUrl ? (
        <video
          ref={videoRef}
          src={cleanVideoUrl}
          poster={cleanPosterUrl}
          playsInline
          webkit-playsinline="true"
          preload="auto"
          onClick={handleVideoTap}
          className="h-full w-full max-h-full max-w-full cursor-pointer object-contain bg-[#080808]"
        />
      ) : null}

      {/* Top minimal bar with subtle title & top-right close button */}
      <div
        className={`pointer-events-none fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-3 bg-gradient-to-b from-[#080808]/85 via-[#080808]/35 to-transparent pt-[max(0.75rem,env(safe-area-inset-top))] pb-4 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:px-9 sm:py-6 transition-opacity duration-300 ${
          showUI ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.16em] text-[#F2F0E9]/85">
          <span
            style={{ backgroundColor: accentColor }}
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            aria-hidden="true"
          />
          <span className="truncate">{edition?.title}</span>
        </div>

        <button
          type="button"
          onClick={handleClose}
          aria-label="Close video player"
          className="pointer-events-auto inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[#F2F0E9]/20 bg-[#080808]/80 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#F2F0E9]/90 backdrop-blur-md transition-colors hover:border-[#F2F0E9]/55 hover:text-[#F2F0E9]"
        >
          <span>Close</span>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Center overlay for loading, autoplay fallback, or error */}
      {(isLoading || autoplayBlocked || errorMessage) && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center">
          {errorMessage ? (
            <div className="pointer-events-auto flex flex-col items-center gap-3 rounded-lg border border-[#F2F0E9]/15 bg-[#080808]/90 px-6 py-5 text-center backdrop-blur-md">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#B91C1C]">
                {errorMessage}
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={startPlayback}
                  className="rounded-full border border-[#F2F0E9]/25 px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-[#F2F0E9] hover:border-[#F2F0E9]/60"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="rounded-full border border-[#F2F0E9]/15 px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-[#F2F0E9]/75 hover:text-[#F2F0E9]"
                >
                  Close
                </button>
              </div>
            </div>
          ) : autoplayBlocked ? (
            <button
              type="button"
              onClick={togglePlay}
              aria-label="Start playback"
              className="pointer-events-auto p-4 text-[#F2F0E9] transition-transform duration-200 hover:scale-110"
            >
              <Play className="h-10 w-10 fill-[#F2F0E9] text-[#F2F0E9]" />
            </button>
          ) : isLoading ? (
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#F2F0E9]/65">
              Loading Edit
            </p>
          ) : null}
        </div>
      )}

      {/* Bottom playback controls */}
      {!errorMessage && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`fixed inset-x-0 bottom-0 z-50 bg-gradient-to-t from-[#080808]/90 via-[#080808]/50 to-transparent pt-8 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:px-9 sm:pb-7 transition-opacity duration-300 ${
            showUI ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className="mx-auto max-w-5xl space-y-1">
            {/* 44px touch-friendly seek timeline */}
            <div
              ref={scrubRef}
              onPointerDown={handleSeekPointerDown}
              role="slider"
              aria-label="Video progress"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              tabIndex={0}
              className="group relative flex h-11 w-full cursor-pointer items-center touch-none"
            >
              <div className="h-[2px] w-full overflow-hidden rounded-full bg-[#F2F0E9]/20 transition-all group-hover:h-[3px]">
                <div
                  style={{ width: `${progressPercent}%`, backgroundColor: accentColor }}
                  className="h-full"
                />
              </div>
            </div>

            {/* Transport & audio/fullscreen controls */}
            <div className="flex items-center justify-between font-mono text-[11px] text-[#F2F0E9]">
              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#F2F0E9] transition-colors hover:bg-[#F2F0E9]/10"
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4 fill-current" />
                  ) : (
                    <Play className="h-4 w-4 fill-current" />
                  )}
                </button>

                <span className="tracking-wider text-[#F2F0E9]/75">
                  {formattedCurrent} <span className="text-[#F2F0E9]/35">/</span> {formattedDuration}
                </span>
              </div>

              <div className="flex items-center gap-1 sm:gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={isMuted ? 'Unmute' : 'Mute'}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#F2F0E9] transition-colors hover:bg-[#F2F0E9]/10"
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX style={{ color: accentColor }} className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>

                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={isMuted ? 0 : volume}
                    onChange={handleVolumeChange}
                    aria-label="Volume"
                    style={{ accentColor }}
                    className="hidden h-1 w-16 cursor-pointer appearance-none rounded-lg bg-[#F2F0E9]/20 sm:block"
                  />
                </div>

                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#F2F0E9] transition-colors hover:bg-[#F2F0E9]/10"
                >
                  {isFullscreen ? (
                    <Minimize className="h-4 w-4" />
                  ) : (
                    <Maximize className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
