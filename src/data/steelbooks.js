import { projects, profile } from './portfolioData'

/**
 * Per-edition SteelBook presentation metadata keyed by project id.
 * Allows future Phase 2/3 projects to be added cleanly while keeping
 * core project info dynamically synced from portfolioData.js.
 */
const EDITION_OVERRIDES = {
  'brand-new-day': {
    editionNumber: '01',
    year: '2025',
    coverFocusX: 0.5,
    discArtworkUrl: '/assets/images/B N D.jpg',
    discLayout: 'upper-frame',
    discOffsetY: -28,
    accentColor: '#B91C1C',
  },
  'breaking-bad': {
    editionNumber: '02',
    year: '2025',
    coverFocusX: 0.53,
    discArtworkUrl: '/assets/images/BrBad.jpg',
    discLayout: 'upper-frame',
    discOffsetY: -46,
    accentColor: '#B91C1C',
  },
  'kingdom-of-heaven': {
    editionNumber: '03',
    year: '2025',
    coverFocusX: 0.5,
    discArtworkUrl: '/assets/images/KOH.jpg',
    discLayout: 'upper-frame',
    discOffsetY: -36,
    accentColor: '#B91C1C',
  },
}

const CREATOR_SHORT = profile.identity.split('—')[0].trim() || 'SEPH'

export const STEELBOOKS = projects.map((project, index) => {
  const overrides = EDITION_OVERRIDES[project.id] || {}
  const editionNumber = overrides.editionNumber || String(index + 1).padStart(2, '0')

  return {
    id: project.id,
    editionNumber,
    title: project.title,
    subtitle: project.category || 'Film Edit',
    creator: CREATOR_SHORT,
    year: overrides.year || '2025',
    aspectRatio: project.aspectRatio || '16:9',
    software: profile.primarySoftware || 'DaVinci Resolve',
    artworkUrl: project.thumbnail,
    discArtworkUrl: overrides.discArtworkUrl || project.thumbnail,
    discLayout: overrides.discLayout || 'upper-frame',
    discOffsetY: overrides.discOffsetY ?? -30,
    coverFocusX: overrides.coverFocusX ?? 0.5,
    videoUrl: project.videoUrl,
    accentColor: overrides.accentColor || '#B91C1C',
    spineLabel: project.title.toUpperCase(),
    spineSublabel: `${CREATOR_SHORT} // ${editionNumber}`,
    backNotes: project.description,
  }
})

export const DEFAULT_STEELBOOK = STEELBOOKS[0]
