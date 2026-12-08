import type { TourId } from '~/lib/tours'

/** Bump to show every tour again after a big UI change. */
const TOUR_VERSION = 1
const storageKey = (id: TourId) => `koboflux:tour:${id}:v${TOUR_VERSION}`

/**
 * Shared state for the spotlight tours (see OnboardingTour.vue and lib/tours.ts).
 * Completion is remembered per tour, per browser, in localStorage.
 */
export function useTour() {
  const activeTour = useState<TourId | null>('tour-active', () => null)
  const stepIndex = useState('tour-step', () => 0)

  function hasCompleted(id: TourId) {
    if (!import.meta.client) return true
    try {
      return localStorage.getItem(storageKey(id)) === 'done'
    }
    catch {
      return true // storage blocked: never nag
    }
  }

  function start(id: TourId) {
    stepIndex.value = 0
    activeTour.value = id
  }

  function finish() {
    const id = activeTour.value
    activeTour.value = null
    if (!id) return
    try {
      localStorage.setItem(storageKey(id), 'done')
    }
    catch {
      // storage blocked: nothing to remember
    }
  }

  return { activeTour, stepIndex, start, finish, hasCompleted }
}
