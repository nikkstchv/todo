<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useId, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    label: string
    placement?: 'top' | 'bottom'
    delay?: number
  }>(),
  {
    placement: 'top',
    delay: 280,
  },
)

const EDGE_GAP = 8
const VIEWPORT_MARGIN = 8

const visible = ref(false)
const fallbackReady = ref(false)
const supportsAnchor = ref(false)
const triggerRef = ref<HTMLElement | null>(null)
const bubbleRef = ref<HTMLElement | null>(null)
const fallbackStyle = ref<Record<string, string>>({})

const anchorName = `--tt-${useId().replace(/[^a-zA-Z0-9]/g, '')}`

let showTimer: ReturnType<typeof setTimeout> | null = null
let hideTimer: ReturnType<typeof setTimeout> | null = null

const isShown = computed(() => visible.value && (supportsAnchor.value || fallbackReady.value))

const bubbleStyle = computed(() => {
  if (supportsAnchor.value) {
    return {
      'position-anchor': anchorName,
    }
  }

  return fallbackStyle.value
})

function clearTimers(): void {
  if (showTimer) {
    clearTimeout(showTimer)
    showTimer = null
  }

  if (hideTimer) {
    clearTimeout(hideTimer)
    hideTimer = null
  }
}

function updateFallbackPosition(): void {
  if (supportsAnchor.value) {
    return
  }

  const trigger = triggerRef.value
  const bubble = bubbleRef.value

  if (!trigger || !bubble) {
    return
  }

  const triggerRect = trigger.getBoundingClientRect()
  const bubbleRect = bubble.getBoundingClientRect()
  const bubbleWidth = bubbleRect.width
  const bubbleHeight = bubbleRect.height

  let placement = props.placement
  const spaceAbove = triggerRect.top - VIEWPORT_MARGIN
  const spaceBelow = window.innerHeight - triggerRect.bottom - VIEWPORT_MARGIN

  if (placement === 'top' && bubbleHeight + EDGE_GAP > spaceAbove && spaceBelow > spaceAbove) {
    placement = 'bottom'
  } else if (
    placement === 'bottom'
    && bubbleHeight + EDGE_GAP > spaceBelow
    && spaceAbove > spaceBelow
  ) {
    placement = 'top'
  }

  let top = placement === 'top'
    ? triggerRect.top - bubbleHeight - EDGE_GAP
    : triggerRect.bottom + EDGE_GAP

  let left = triggerRect.left + triggerRect.width / 2 - bubbleWidth / 2
  const maxLeft = window.innerWidth - bubbleWidth - VIEWPORT_MARGIN
  left = Math.min(Math.max(left, VIEWPORT_MARGIN), Math.max(VIEWPORT_MARGIN, maxLeft))
  top = Math.min(
    Math.max(top, VIEWPORT_MARGIN),
    Math.max(VIEWPORT_MARGIN, window.innerHeight - bubbleHeight - VIEWPORT_MARGIN),
  )

  fallbackStyle.value = {
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
  }
}

function show(): void {
  clearTimers()
  showTimer = setTimeout(() => {
    visible.value = true
    showTimer = null
  }, props.delay)
}

function hideNow(): void {
  clearTimers()
  visible.value = false
  fallbackReady.value = false
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && visible.value) {
    hideNow()
  }
}

function handleViewportChange(): void {
  if (!visible.value || supportsAnchor.value) {
    return
  }

  updateFallbackPosition()
}

watch(visible, async (isVisible) => {
  if (!isVisible) {
    fallbackReady.value = false
    return
  }

  if (supportsAnchor.value) {
    fallbackReady.value = true
    return
  }

  await nextTick()
  updateFallbackPosition()
  fallbackReady.value = true
})

function hide(): void {
  clearTimers()
  hideTimer = setTimeout(() => {
    visible.value = false
    fallbackReady.value = false
    hideTimer = null
  }, 60)
}

onMounted(() => {
  supportsAnchor.value = CSS.supports('anchor-name: --tt')
  window.addEventListener('resize', handleViewportChange)
  window.addEventListener('scroll', handleViewportChange, true)
})

onUnmounted(() => {
  clearTimers()
  window.removeEventListener('resize', handleViewportChange)
  window.removeEventListener('scroll', handleViewportChange, true)
})
</script>

<template>
  <span
    class="base-tooltip"
    @mouseenter="show"
    @mouseleave="hide"
    @focusin="show"
    @focusout="hide"
    @keydown="handleKeydown"
  >
    <span
      ref="triggerRef"
      class="base-tooltip__trigger"
      :style="{ 'anchor-name': supportsAnchor ? anchorName : undefined }"
    >
      <slot />
    </span>
  </span>

  <Teleport to="body">
    <span
      ref="bubbleRef"
      class="base-tooltip__bubble"
      :class="[
        `base-tooltip__bubble--${placement}`,
        {
          'base-tooltip__bubble--visible': isShown,
          'base-tooltip__bubble--anchored': supportsAnchor,
        },
      ]"
      :style="bubbleStyle"
      role="tooltip"
      aria-hidden="true"
    >
      {{ label }}
    </span>
  </Teleport>
</template>

<style scoped lang="scss">
@use "~/assets/scss/tokens" as *;

.base-tooltip {
  position: relative;
  display: inline-flex;
  max-width: 100%;
  vertical-align: middle;
}

.base-tooltip__trigger {
  display: inline-flex;
  max-width: 100%;
  align-items: center;
  justify-content: center;
  line-height: 0;
}

.base-tooltip__trigger :deep(.base-button:disabled),
.base-tooltip__trigger :deep(.base-link-button[aria-disabled='true']) {
  pointer-events: none;
}

.base-tooltip__bubble {
  position: fixed;
  z-index: 1100;
  top: 0;
  left: 0;
  width: max-content;
  max-width: min(14rem, calc(100vw - 1rem));
  padding: 0.35rem 0.6rem;
  border-radius: 0.45rem;
  background: rgb(29 29 31 / 92%);
  color: #fff;
  font-size: 0.75rem;
  font-weight: $font-weight-medium;
  line-height: 1.3;
  letter-spacing: 0.01em;
  text-align: center;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transition: opacity $transition-fast;
}

.base-tooltip__bubble--visible {
  opacity: 1;
  visibility: visible;
}

@supports (anchor-name: --tt) {
  .base-tooltip__bubble--anchored {
    inset: auto;
    margin: 0;
    translate: none;
    position-area: top;
    margin-bottom: 0.4rem;
    position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
    position-try: flip-block, flip-inline, flip-block flip-inline;
  }

  .base-tooltip__bubble--anchored.base-tooltip__bubble--bottom {
    position-area: bottom;
    margin-top: 0.4rem;
    margin-bottom: 0;
  }
}

// Без анимации при prefers-reduced-motion — доступность / меньше вестибулярной нагрузки
@media (prefers-reduced-motion: reduce) {
  .base-tooltip__bubble {
    transition: none;
  }
}
</style>
