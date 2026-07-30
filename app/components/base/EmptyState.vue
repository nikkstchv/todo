<script setup lang="ts">
defineProps<{
  title: string
  description?: string
}>()
</script>

<template>
  <section class="empty-state">
    <div
      v-if="$slots.icon"
      class="empty-state__icon"
      aria-hidden="true"
    >
      <slot name="icon" />
    </div>
    <h2 class="empty-state__title">
      {{ title }}
    </h2>
    <p
      v-if="description"
      class="empty-state__description"
    >
      {{ description }}
    </p>
    <div
      v-if="$slots.default"
      class="empty-state__actions"
    >
      <slot />
    </div>
  </section>
</template>

<style scoped lang="scss">
@use "~/assets/scss/tokens" as *;

.empty-state {
  display: grid;
  justify-items: center;
  padding: $space-8 $space-4;
  border: 1px solid $color-border;
  border-radius: $radius-lg;
  background: $color-paper;
  box-shadow: $shadow-sm;
  text-align: center;
}

.empty-state__icon {
  display: grid;
  width: 3.25rem;
  height: 3.25rem;
  margin-bottom: $space-3;
  place-items: center;
  border-radius: $radius-lg;
  background: $color-primary;
  color: $color-primary-ink;
  box-shadow: $shadow-sm;
}

.empty-state__title {
  margin: 0;
  font-size: $font-size-xl;
}

.empty-state__description {
  max-width: $modal-width;
  margin: $space-2 0 0;
  color: $color-text-muted;
}

.empty-state__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: $space-3;
  margin-top: $space-4;
}
</style>
