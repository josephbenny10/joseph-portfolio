import { Suspense, lazy, useEffect, useState } from 'react'
import PortfolioPreview from './pages/PortfolioPreview'

const SteelBookPreview = lazy(() => import('./pages/SteelBookPreview'))

function normalizePath(pathname) {
  return pathname.replace(/\/+$/, '') || '/'
}

export default function App() {
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  )

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigateTo = (targetPath) => {
    if (window.location.pathname === targetPath) return
    window.history.pushState({}, '', targetPath)
    setPathname(targetPath)
  }

  const normalizedPath = normalizePath(pathname)

  if (normalizedPath === '/steelbook-preview') {
    return (
      <Suspense
        fallback={
          <div className="flex h-screen w-screen items-center justify-center bg-[#080808] font-mono text-xs uppercase tracking-[0.2em] text-[#F2F0E9]/60">
            Loading Studio
          </div>
        }
      >
        <SteelBookPreview onNavigateHome={() => navigateTo('/')} />
      </Suspense>
    )
  }

  return <PortfolioPreview />
}
