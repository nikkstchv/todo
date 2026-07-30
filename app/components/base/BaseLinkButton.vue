<script setup lang="ts">
withDefaults(
  defineProps<{
    to: string
    variant?: 'primary' | 'secondary' | 'ghost'
    size?: 'small' | 'medium' | 'icon'
  }>(),
  {
    variant: 'primary',
    size: 'medium',
  },
)
</script>

<template>
  <NuxtLink
    :to="to"
    :class="[
      'base-link-button',
      `base-link-button--${variant}`,
      `base-link-button--${size}`,
    ]"
  >
    <slot />
  </NuxtLink>
</template>

<style scoped lang="scss">
@use "~/assets/scss/tokens" as *;

.base-link-button {
  display: inline-flex;
  min-height: $control-height;
  align-items: center;
  justify-content: center;
  gap: $space-2;
  border: 1px solid transparent;
  border-radius: $radius-md;
  font-weight: $font-weight-medium;
  line-height: $line-height-tight;
  text-decoration: none;
  transition:
    background-color $transition-fast,
    border-color $transition-fast,
    color $transition-fast,
    box-shadow $transition-fast,
    transform $transition-fast;

  &:focus-visible {
    outline-offset: 3px;
  }

  &:active {
    transform: translateY(0.5px);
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
  }

  &--primary {
    background: $color-primary;
    color: $color-primary-ink;
    box-shadow: $shadow-sm;

    &:hover {
      background: $color-primary-hover;
    }

    &:active {
      background: $color-primary-active;
    }
  }

  &--secondary {
    border-color: $color-border;
    background: $color-surface;
    color: $color-text;

    &:hover {
      border-color: $color-border-strong;
      background: $color-surface-muted;
    }

    &:active {
      background: $color-border;
    }
  }

  &--ghost {
    background: transparent;
    color: $color-text-muted;

    &:hover {
      background: $color-surface-muted;
      color: $color-text;
    }
  }
}
</style>
