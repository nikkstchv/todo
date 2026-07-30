<script setup lang="ts">
import { nextTick, onUnmounted, useId, useSlots, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    closeOnEscape?: boolean
    closeOnBackdrop?: boolean
  }>(),
  {
    closeOnEscape: true,
    closeOnBackdrop: true,
  },
)

const emit = defineEmits<{
  close: []
}>()

const slots = useSlots()
const generatedId = useId()
const titleId = `modal-${generatedId}-title`
const descriptionId = `modal-${generatedId}-description`
const dialog = ref<HTMLElement>()

let previouslyFocused: HTMLElement | null = null
let previousBodyOverflow = ''
let appRoot: HTMLElement | null = null
let appRootWasInert = false

const focusableSelector = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',')

function getFocusableElements(): HTMLElement[] {
  if (!dialog.value) {
    return []
  }

  return Array.from(dialog.value.querySelectorAll<HTMLElement>(focusableSelector))
    .filter(element => element.getClientRects().length > 0)
}

async function activateModal(): Promise<void> {
  previouslyFocused = document.activeElement instanceof HTMLElement
    ? document.activeElement
    : null
  previousBodyOverflow = document.body.style.overflow
  // Блокируем прокрутку страницы под модалкой
  document.body.style.overflow = 'hidden'

  appRoot = document.querySelector<HTMLElement>('#__nuxt')
  appRootWasInert = appRoot?.inert ?? false

  if (appRoot) {
    appRoot.inert = true
  }

  await nextTick()

  if (!props.open || !dialog.value) {
    return
  }

  const initialElement = dialog.value.querySelector<HTMLElement>('[data-autofocus]')
  const target = initialElement ?? getFocusableElements()[0] ?? dialog.value
  target.focus()
}

function deactivateModal(): void {
  document.body.style.overflow = previousBodyOverflow

  if (appRoot) {
    appRoot.inert = appRootWasInert
  }

  appRoot = null
  if (previouslyFocused?.isConnected) {
    previouslyFocused.focus()
  }
  previouslyFocused = null
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.closeOnEscape) {
    event.preventDefault()
    emit('close')
    return
  }

  if (event.key !== 'Tab') {
    return
  }

  const focusableElements = getFocusableElements()

  if (focusableElements.length === 0) {
    event.preventDefault()
    dialog.value?.focus()
    return
  }

  const firstElement = focusableElements[0]
  const lastElement = focusableElements.at(-1)
  const activeElement = document.activeElement

  const focusIsOutsideDialog = activeElement instanceof Node
    ? !dialog.value?.contains(activeElement)
    : true

  if (
    event.shiftKey
    && (activeElement === firstElement || activeElement === dialog.value || focusIsOutsideDialog)
  ) {
    event.preventDefault()
    lastElement?.focus()
  } else if (
    !event.shiftKey
    && (activeElement === lastElement || activeElement === dialog.value || focusIsOutsideDialog)
  ) {
    event.preventDefault()
    firstElement?.focus()
  }
}

function handleBackdropClick(): void {
  if (props.closeOnBackdrop) {
    emit('close')
  }
}

watch(
  () => props.open,
  (isOpen, wasOpen) => {
    if (isOpen) {
      void activateModal()
    } else if (wasOpen) {
      deactivateModal()
    }
  },
  { immediate: true, flush: 'post' },
)

onUnmounted(() => {
  if (props.open) {
    deactivateModal()
  }
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="base-modal"
      @click.self="handleBackdropClick"
    >
      <section
        ref="dialog"
        class="base-modal__dialog"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        :aria-describedby="slots.description ? descriptionId : undefined"
        tabindex="-1"
        @keydown="handleKeydown"
      >
        <header class="base-modal__header">
          <h2
            :id="titleId"
            class="base-modal__title"
          >
            {{ title }}
          </h2>
        </header>

        <div
          v-if="slots.description"
          :id="descriptionId"
          class="base-modal__description"
        >
          <slot name="description" />
        </div>

        <div
          v-if="slots.default"
          class="base-modal__content"
        >
          <slot />
        </div>

        <footer
          v-if="slots.footer"
          class="base-modal__footer"
        >
          <slot name="footer" />
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<style scoped lang="scss">
@use "~/assets/scss/tokens" as *;

.base-modal {
  position: fixed;
  z-index: 1000;
  inset: 0;
  display: grid;
  align-items: end;
  padding: $space-4;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: $color-backdrop;
}

.base-modal__dialog {
  width: min(100%, $modal-width);
  max-height: calc(100vh - #{$space-8});
  // dvh учитывает мобильный chrome; vh — fallback для старых браузеров
  max-height: calc(100dvh - #{$space-8});
  margin-inline: auto;
  padding: $space-4;
  overflow-y: auto;
  border: 1px solid $color-border;
  border-radius: $radius-xl;
  background: $color-surface;
  color: $color-text;
  box-shadow: $shadow-md;
}

.base-modal__title {
  margin: 0;
  font-size: $font-size-xl;
}

.base-modal__description,
.base-modal__content {
  margin-top: $space-4;
  color: $color-text-muted;
}

.base-modal__description :deep(p:last-child),
.base-modal__content :deep(p:last-child) {
  margin-bottom: 0;
}

.base-modal__footer {
  display: flex;
  flex-direction: column-reverse;
  gap: $space-3;
  margin-top: $space-4;

  > :deep(*) {
    width: 100%;
  }
}

@media (min-width: $breakpoint-sm) {
  .base-modal {
    align-items: center;
    padding: $space-5;
  }

  .base-modal__footer {
    flex-direction: row;
    justify-content: flex-end;

    > :deep(*) {
      width: auto;
    }
  }
}
</style>
