<script setup lang="ts">
import AppIcon from '~/components/base/AppIcon.vue'
import BaseTooltip from '~/components/base/BaseTooltip.vue'

withDefaults(
  defineProps<{
    canUndo: boolean
    canRedo: boolean
    isDirty: boolean
    isExistingNote: boolean
    saving?: boolean
    saveDisabled?: boolean
  }>(),
  {
    saving: false,
    saveDisabled: false,
  },
)

const emit = defineEmits<{
  undo: []
  redo: []
  save: []
  cancel: []
  delete: []
}>()
</script>

<template>
  <div class="editor-toolbar">
    <div
      class="editor-toolbar__status"
      role="status"
      aria-live="polite"
    >
      <span
        class="editor-toolbar__status-dot"
        :class="{ 'editor-toolbar__status-dot--dirty': isDirty }"
        aria-hidden="true"
      />
      <span class="editor-toolbar__status-text">
        {{ isDirty ? 'Не сохранено' : 'Сохранено' }}
      </span>
    </div>

    <div class="editor-toolbar__controls">
      <div
        class="editor-toolbar__history"
        aria-label="История изменений"
      >
        <BaseTooltip label="Отменить">
          <BaseButton
            variant="ghost"
            size="icon"
            :disabled="!canUndo"
            aria-label="Отменить"
            @click="emit('undo')"
          >
            <AppIcon
              name="undo"
              :size="18"
            />
          </BaseButton>
        </BaseTooltip>
        <BaseTooltip label="Повторить">
          <BaseButton
            variant="ghost"
            size="icon"
            :disabled="!canRedo"
            aria-label="Повторить"
            @click="emit('redo')"
          >
            <AppIcon
              name="redo"
              :size="18"
            />
          </BaseButton>
        </BaseTooltip>
      </div>

      <div
        class="editor-toolbar__divider"
        aria-hidden="true"
      />

      <div class="editor-toolbar__actions">
        <BaseTooltip
          v-if="isExistingNote"
          label="Удалить заметку"
        >
          <BaseButton
            variant="danger-ghost"
            size="icon"
            aria-label="Удалить заметку"
            @click="emit('delete')"
          >
            <AppIcon
              name="trash"
              :size="17"
            />
          </BaseButton>
        </BaseTooltip>
        <BaseTooltip label="Отмена">
          <BaseButton
            variant="ghost"
            size="icon"
            :disabled="saving"
            aria-label="Отмена"
            @click="emit('cancel')"
          >
            <AppIcon
              name="x"
              :size="18"
            />
          </BaseButton>
        </BaseTooltip>
        <BaseTooltip label="Сохранить">
          <BaseButton
            :loading="saving"
            :disabled="saveDisabled"
            aria-label="Сохранить"
            @click="emit('save')"
          >
            <AppIcon
              v-if="!saving"
              name="check"
              :size="18"
            />
            <span class="editor-toolbar__save-label">Сохранить</span>
          </BaseButton>
        </BaseTooltip>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "~/assets/scss/tokens" as *;

.editor-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: $space-3;
  padding: $space-2 $space-3;
  border: 1px solid $color-border;
  border-radius: $radius-lg;
  background: $color-toolbar;
  backdrop-filter: blur(12px);
  box-shadow: $shadow-sm;
}

.editor-toolbar__status {
  display: flex;
  align-items: center;
  gap: $space-2;
  color: $color-text-muted;
  font-size: $font-size-sm;
}

.editor-toolbar__status-dot {
  width: 0.5rem;
  height: 0.5rem;
  flex: 0 0 auto;
  border-radius: 50%;
  background: $color-border-strong;

  &--dirty {
    background: $color-primary;
  }
}

.editor-toolbar__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-2;
  margin-left: auto;
}

.editor-toolbar__history,
.editor-toolbar__actions {
  display: flex;
  align-items: center;
  gap: $space-1;
}

.editor-toolbar__divider {
  display: none;
  width: 1px;
  height: 1.5rem;
  background: $color-border;
}

.editor-toolbar__save-label {
  display: none;
}

@media (min-width: $breakpoint-sm) {
  .editor-toolbar__divider {
    display: block;
  }

  .editor-toolbar__save-label {
    display: inline;
  }
}
</style>
