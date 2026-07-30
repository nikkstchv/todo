<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'danger-ghost'
    size?: 'small' | 'medium' | 'icon'
    type?: 'button' | 'submit' | 'reset'
    disabled?: boolean
    loading?: boolean
  }>(),
  {
    variant: 'primary',
    size: 'medium',
    type: 'button',
    disabled: false,
    loading: false,
  },
)
</script>

<template>
  <button
    :class="['base-button', `base-button--${variant}`, `base-button--${size}`]"
    :type="type"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
  >
    <span
      v-if="loading"
      class="base-button__spinner"
      aria-hidden="true"
    />
    <span class="base-button__content">
      <slot />
    </span>
  </button>
</template>

<style scoped lang="scss">
@use "~/assets/scss/tokens" as *;

.base-button {
  display: inline-flex;
  min-height: $control-height;
  align-items: center;
  justify-content: center;
  gap: $space-2;
  border: 1px solid transparent;
  border-radius: $radius-md;
  font-weight: $font-weight-medium;
  line-height: $line-height-tight;
  cursor: pointer;
  transition:
    background-color $transition-fast,
    border-color $transition-fast,
    box-shadow $transition-fast,
    color $transition-fast,
    transform $transition-fast;

  &:focus-visible {
    outline-offset: 3px;
  }

  &:active:not(:disabled) {
    transform: translateY(0.5px);
  }

  &:disabled {
    cursor: not-allowed;
  }

  &--medium {
    padding: $space-2 $space-4;
  }

  &--small {
    min-height: $control-height-small;
    padding: $space-1 $space-3;
    font-size: $font-size-sm;
  }

  &--icon {
    width: $control-height;
    min-width: $control-height;
    padding: 0;
    line-height: 0;

    .base-button__content {
      line-height: 0;
    }
  }

  &--icon.base-button--small {
    width: $control-height-small;
    min-width: $control-height-small;
    min-height: $control-height-small;
  }

  &--primary {
    background: $color-primary;
    color: $color-primary-ink;
    box-shadow: $shadow-sm;

    &:hover:not(:disabled) {
      background: $color-primary-hover;
    }

    &:active:not(:disabled) {
      background: $color-primary-active;
    }

    &:disabled {
      background: $color-disabled-surface;
      color: $color-disabled-text;
      box-shadow: none;
    }
  }

  &--secondary {
    border-color: $color-border;
    background: $color-surface;
    color: $color-text;

    &:hover:not(:disabled) {
      border-color: $color-border-strong;
      background: $color-surface-muted;
    }

    &:active:not(:disabled) {
      background: $color-border;
    }

    &:disabled {
      border-color: $color-border;
      background: $color-surface-muted;
      color: $color-disabled-text;
    }
  }

  &--danger {
    background: $color-danger;
    color: $color-surface;

    &:hover:not(:disabled) {
      background: $color-danger-hover;
    }

    &:active:not(:disabled) {
      background: $color-danger-active;
    }

    &:disabled {
      background: $color-disabled-surface;
      color: $color-disabled-text;
    }
  }

  &--ghost,
  &--danger-ghost {
    background: transparent;
  }

  &--ghost {
    color: $color-text-muted;

    &:hover:not(:disabled) {
      background: $color-surface-muted;
      color: $color-text;
    }
  }

  &--danger-ghost {
    color: $color-danger;

    &:hover:not(:disabled) {
      background: $color-danger-soft;
    }
  }

  &--ghost,
  &--danger-ghost {
    &:disabled {
      color: $color-disabled-text;
    }
  }
}

.base-button__content {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: $space-2;
}

.base-button__spinner {
  width: 1rem;
  height: 1rem;
  border: 2px solid currentcolor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: spin 700ms linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
