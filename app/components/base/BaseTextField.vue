<script setup lang="ts">
import { computed, useAttrs, useId } from 'vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue: string
    label: string
    id?: string
    error?: string
    hint?: string
    required?: boolean
    disabled?: boolean
    hideLabel?: boolean
    plain?: boolean
  }>(),
  {
    id: undefined,
    error: undefined,
    hint: undefined,
    required: false,
    disabled: false,
    hideLabel: false,
    plain: false,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  focus: [event: FocusEvent]
  blur: [event: FocusEvent]
}>()

const attrs = useAttrs()
const generatedId = useId()
const inputId = computed(() => props.id ?? `field-${generatedId}`)
const errorId = computed(() => `${inputId.value}-error`)
const hintId = computed(() => `${inputId.value}-hint`)
const describedBy = computed(() => {
  const ids = []

  if (props.hint) {
    ids.push(hintId.value)
  }

  if (props.error) {
    ids.push(errorId.value)
  }

  return ids.length > 0 ? ids.join(' ') : undefined
})
const inputAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs
  return rest
})

function handleInput(event: Event): void {
  const target = event.target

  if (target instanceof HTMLInputElement) {
    emit('update:modelValue', target.value)
  }
}
</script>

<template>
  <div
    class="base-field"
    :class="[
      {
        'base-field--error': error,
        'base-field--plain': plain,
      },
      attrs.class,
    ]"
    :style="attrs.style"
  >
    <label
      class="base-field__label"
      :class="{ 'visually-hidden': hideLabel }"
      :for="inputId"
    >
      {{ label }}
      <span
        v-if="required && !hideLabel"
        aria-hidden="true"
      >*</span>
    </label>

    <input
      v-bind="inputAttrs"
      :id="inputId"
      class="base-field__input"
      :value="modelValue"
      :required="required"
      :disabled="disabled"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      @input="handleInput"
      @focus="emit('focus', $event)"
      @blur="emit('blur', $event)"
    >

    <p
      v-if="hint"
      :id="hintId"
      class="base-field__hint"
    >
      {{ hint }}
    </p>
    <p
      v-if="error"
      :id="errorId"
      class="base-field__error"
      role="alert"
    >
      {{ error }}
    </p>
  </div>
</template>

<style scoped lang="scss">
@use "~/assets/scss/tokens" as *;

.base-field {
  display: grid;
  gap: $space-2;
}

.base-field__label {
  color: $color-text-muted;
  font-size: $font-size-sm;
  font-weight: $font-weight-medium;
}

.base-field__input {
  width: 100%;
  min-height: $control-height;
  padding: $space-2;
  border: 1px solid $color-border;
  border-radius: $radius-md;
  background: $color-surface;
  color: $color-text;
  transition:
    border-color $transition-fast,
    box-shadow $transition-fast,
    background-color $transition-fast;

  &::placeholder {
    color: $color-text-subtle;
    opacity: 1;
  }

  &:hover:not(:disabled) {
    border-color: $color-border-strong;
  }

  &:focus-visible {
    border-color: $color-focus;
    outline: 0;
    box-shadow: $shadow-focus;
  }

  &:disabled {
    border-color: $color-border;
    background: $color-disabled-surface;
    color: $color-disabled-text;
    cursor: not-allowed;
  }
}

.base-field--plain {
  gap: $space-1;

  .base-field__input {
    min-height: auto;
    padding: $space-2 0;
    border: 0;
    border-radius: 0;
    background: transparent;
    box-shadow: none;

    &:hover:not(:disabled),
    &:focus-visible {
      border-color: transparent;
      box-shadow: none;
    }
  }
}

.base-field--error .base-field__input {
  border-color: $color-danger;
  background: $color-error-surface;

  &:focus-visible {
    box-shadow: $shadow-focus-danger;
  }
}

.base-field--plain.base-field--error .base-field__input {
  border-bottom: 1px solid $color-danger;
  background: transparent;
}

.base-field__hint,
.base-field__error {
  margin: 0;
  font-size: $font-size-sm;
}

.base-field__hint {
  color: $color-text-muted;
}

.base-field__error {
  color: $color-danger;
  font-weight: $font-weight-medium;
}
</style>
