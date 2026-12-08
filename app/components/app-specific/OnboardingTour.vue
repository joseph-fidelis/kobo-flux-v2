<script setup lang="ts">
import { ArrowLeft, ArrowRight, X } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import type { TourDefinition, TourStep } from '~/lib/tours'
import { tourForRoute, tours } from '~/lib/tours'

/**
 * Spotlight tours. Steps live in lib/tours.ts and highlight elements marked
 * `data-tour="<id>"`; steps whose element is missing or hidden are skipped.
 */
const SPOTLIGHT_PADDING = 6
const CARD_GAP = 14
const VIEWPORT_MARGIN = 16
const AUTO_START_DELAY = 500
/** Default wait for a tour's data (readyTarget) before giving up. */
const DEFAULT_READY_TIMEOUT = 8000
const READY_POLL = 200

const route = useRoute()
const { activeTour, stepIndex, start, finish, hasCompleted } = useTour()
const active = computed(() => activeTour.value !== null)
const steps = computed<TourStep[]>(() => (activeTour.value ? tours[activeTour.value].steps : []))

const cardEl = ref<HTMLElement | null>(null)
const primaryButton = ref<InstanceType<typeof Button> | null>(null)
const targetRect = ref<DOMRect | null>(null)
const cardSize = ref({ width: 320, height: 200 })
const viewport = ref({ width: 0, height: 0 })

const step = computed(() => steps.value[stepIndex.value] ?? { title: '', body: '' })
/** Steps whose element is on screen right now; refreshed on every step change. */
const visibleSteps = shallowRef<TourStep[]>([])
/** False until the first measurement, so nothing glides in from the corner. */
const settled = ref(false)
const visibleIndex = computed(() => visibleSteps.value.indexOf(step.value))
const isFirst = computed(() => visibleIndex.value <= 0)
const isLast = computed(() => visibleIndex.value === visibleSteps.value.length - 1)

function findTarget(id: string): HTMLElement | null {
  if (!import.meta.client) return null
  const el = document.querySelector<HTMLElement>(`[data-tour="${id}"]`)
  if (!el) return null
  const rect = el.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0 ? el : null
}

function measure() {
  viewport.value = { width: window.innerWidth, height: window.innerHeight }
  const el = step.value.target ? findTarget(step.value.target) : null
  targetRect.value = el ? el.getBoundingClientRect() : null
  if (cardEl.value) {
    cardSize.value = { width: cardEl.value.offsetWidth, height: cardEl.value.offsetHeight }
  }
}

/** The cut-out. With no target it collapses to the viewport center, so the dim covers everything. */
const spotlight = computed(() => {
  const r = targetRect.value
  if (!r) {
    return { x: viewport.value.width / 2, y: viewport.value.height / 2, width: 0, height: 0 }
  }
  return {
    x: r.left - SPOTLIGHT_PADDING,
    y: r.top - SPOTLIGHT_PADDING,
    width: r.width + SPOTLIGHT_PADDING * 2,
    height: r.height + SPOTLIGHT_PADDING * 2,
  }
})

type Side = 'right' | 'bottom' | 'top' | 'left' | 'center'

/** Put the card on the first side with room, clamped inside the viewport. */
const cardPlacement = computed<{ x: number, y: number, side: Side }>(() => {
  const { width: vw, height: vh } = viewport.value
  const { width: cw, height: ch } = cardSize.value
  const clampX = (x: number) => Math.min(Math.max(x, VIEWPORT_MARGIN), vw - cw - VIEWPORT_MARGIN)
  const clampY = (y: number) => Math.min(Math.max(y, VIEWPORT_MARGIN), vh - ch - VIEWPORT_MARGIN)

  const s = spotlight.value
  if (!targetRect.value) {
    return { x: clampX((vw - cw) / 2), y: clampY((vh - ch) / 2), side: 'center' }
  }

  const right = s.x + s.width + CARD_GAP
  const bottom = s.y + s.height + CARD_GAP
  const centerX = s.x + s.width / 2 - cw / 2
  const centerY = s.y + s.height / 2 - ch / 2

  if (vw - right >= cw + VIEWPORT_MARGIN) return { x: right, y: clampY(centerY), side: 'right' }
  if (vh - bottom >= ch + VIEWPORT_MARGIN) return { x: clampX(centerX), y: bottom, side: 'bottom' }
  if (s.y - CARD_GAP >= ch + VIEWPORT_MARGIN) return { x: clampX(centerX), y: s.y - CARD_GAP - ch, side: 'top' }
  if (s.x - CARD_GAP >= cw + VIEWPORT_MARGIN) return { x: s.x - CARD_GAP - cw, y: clampY(centerY), side: 'left' }
  return { x: clampX(centerX), y: clampY(vh - ch - VIEWPORT_MARGIN), side: 'center' }
})

/** Grow the card out of the side that faces the highlighted element. */
const cardOrigin = computed(() => ({
  right: 'left center',
  left: 'right center',
  bottom: 'top center',
  top: 'bottom center',
  center: 'center',
})[cardPlacement.value.side])

function refreshVisibleSteps() {
  visibleSteps.value = steps.value.filter(s => !s.target || findTarget(s.target))
}

async function showStep(index: number) {
  refreshVisibleSteps()
  stepIndex.value = index
  const targetId = steps.value[index]?.target
  const target = targetId ? findTarget(targetId) : null
  target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  await nextTick()
  measure()
  // Re-measure once the card has rendered its new text (its height may change).
  requestAnimationFrame(() => {
    measure()
    settled.value = true
    primaryButton.value?.$el?.focus({ preventScroll: true })
  })
}

function go(direction: 1 | -1) {
  const list = visibleSteps.value
  const next = list[visibleIndex.value + direction]
  if (!next) {
    if (direction === 1) finish()
    return
  }
  showStep(steps.value.indexOf(next))
}

function onKeydown(event: KeyboardEvent) {
  if (!active.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    finish()
  }
  else if (event.key === 'ArrowRight') {
    event.preventDefault()
    go(1)
  }
  else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    go(-1)
  }
}

let frame = 0
function onViewportChange() {
  if (!active.value) return
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(measure)
}

watch(active, (isActive) => {
  settled.value = false
  if (isActive) showStep(stepIndex.value)
})

// Leaving the page mid-tour closes it without marking it done.
let tourPath: string | null = null
watch(activeTour, (id) => {
  tourPath = id ? route.path : null
})
watch(() => route.path, (path) => {
  if (activeTour.value && tourPath && path !== tourPath) activeTour.value = null
})

// First visit to a page with a tour: start once the page (and its data) has rendered.
let autoStartTimer: ReturnType<typeof setTimeout> | undefined
watch(() => route.path, (path) => {
  clearTimeout(autoStartTimer)
  const id = tourForRoute(route.name)
  if (!id || active.value || hasCompleted(id)) return

  const tour: TourDefinition = tours[id]
  const { readyTarget } = tour
  const readyTimeout = tour.readyTimeout ?? DEFAULT_READY_TIMEOUT
  const startedAt = Date.now()
  const tryStart = () => {
    if (route.path !== path || active.value || hasCompleted(id)) return
    if (!readyTarget || findTarget(readyTarget)) {
      start(id)
      return
    }
    // Data still loading, or the page is empty (e.g. no forms): wait, then give up
    // without marking the tour done, so it can run on a later visit.
    if (Date.now() - startedAt < readyTimeout) {
      autoStartTimer = setTimeout(tryStart, READY_POLL)
    }
  }
  autoStartTimer = setTimeout(tryStart, AUTO_START_DELAY)
}, { immediate: true })

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('resize', onViewportChange)
  window.addEventListener('scroll', onViewportChange, true)
  if (active.value) showStep(stepIndex.value)
})

onBeforeUnmount(() => {
  clearTimeout(autoStartTimer)
  cancelAnimationFrame(frame)
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('scroll', onViewportChange, true)
})
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-300 ease-out"
      leave-active-class="transition-opacity duration-200 ease-out"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div v-if="active" class="fixed inset-0 z-[100]">
        <!-- Blocks clicks on the page while the tour is open. -->
        <div class="absolute inset-0" aria-hidden="true" />

        <!-- The spotlight: a transparent box whose giant shadow dims everything else. -->
        <div
          class="tour-spotlight pointer-events-none absolute left-0 top-0 rounded-xl"
          :class="[targetRect && 'ring-2 ring-primary/70', settled && 'is-settled']"
          :style="{
            transform: `translate(${spotlight.x}px, ${spotlight.y}px)`,
            width: `${spotlight.width}px`,
            height: `${spotlight.height}px`,
          }"
          aria-hidden="true"
        />

        <!-- Position wrapper (moves); the card inside handles its own entrance. -->
        <div
          class="tour-card-position absolute left-0 top-0"
          :class="settled && 'is-settled'"
          :style="{
            transform: `translate(${cardPlacement.x}px, ${cardPlacement.y}px)`,
            visibility: viewport.width ? 'visible' : 'hidden',
          }"
        >
          <div
            ref="cardEl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tour-title"
            aria-describedby="tour-body"
            class="tour-card w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-2xl"
            :style="{ transformOrigin: cardOrigin }"
          >
            <div class="flex items-start justify-between gap-3">
              <p class="text-xs font-medium text-muted-foreground tabular-nums">
                Step {{ visibleIndex + 1 }} of {{ visibleSteps.length }}
              </p>
              <button
                type="button"
                class="-m-1 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                aria-label="Skip tour"
                @click="finish"
              >
                <X class="size-4" />
              </button>
            </div>

            <h2 id="tour-title" class="mt-1.5 text-base font-semibold">{{ step.title }}</h2>
            <p id="tour-body" class="mt-1 text-sm leading-relaxed text-muted-foreground">{{ step.body }}</p>

            <div class="mt-4 flex items-center justify-between gap-3">
              <div class="flex gap-1" aria-hidden="true">
                <span
                  v-for="(s, i) in visibleSteps"
                  :key="s.title"
                  class="h-1.5 rounded-full transition-[width,background-color] duration-300"
                  :class="i === visibleIndex ? 'w-4 bg-primary' : 'w-1.5 bg-muted-foreground/30'"
                />
              </div>
              <div class="flex gap-2">
                <Button v-if="isFirst" variant="ghost" size="sm" @click="finish">
                  Skip
                </Button>
                <Button v-else variant="ghost" size="sm" @click="go(-1)">
                  <ArrowLeft />
                  Back
                </Button>
                <Button ref="primaryButton" size="sm" @click="go(1)">
                  {{ isFirst ? 'Show me around' : isLast ? 'Get started' : 'Next' }}
                  <ArrowRight v-if="!isLast" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.tour-spotlight {
  box-shadow: 0 0 0 9999px rgb(0 0 0 / 0.62);
}

/* Glide between targets (on-screen movement: ease-in-out), only after the first placement. */
.tour-spotlight.is-settled {
  transition:
    transform 320ms cubic-bezier(0.77, 0, 0.175, 1),
    width 320ms cubic-bezier(0.77, 0, 0.175, 1),
    height 320ms cubic-bezier(0.77, 0, 0.175, 1);
}

.tour-card-position.is-settled {
  transition: transform 320ms cubic-bezier(0.77, 0, 0.175, 1);
}

.tour-card {
  animation: tour-card-in 220ms cubic-bezier(0.23, 1, 0.32, 1);
}

@keyframes tour-card-in {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
}
</style>
