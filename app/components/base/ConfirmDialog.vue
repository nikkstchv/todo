<script setup lang="ts">
withDefaults(
  defineProps<{
    open: boolean
    title: string
    description: string
    confirmLabel?: string
    cancelLabel?: string
    extraLabel?: string
    extraVariant?: 'primary' | 'secondary' | 'danger'
    destructive?: boolean
    loading?: boolean
    closeOnEscape?: boolean
    closeOnBackdrop?: boolean
    autofocusAction?: 'confirm' | 'cancel' | 'extra'
  }>(),
  {
    confirmLabel: 'Подтвердить',
    cancelLabel: 'Отмена',
    extraLabel: undefined,
    extraVariant: 'primary',
    destructive: false,
    loading: false,
    closeOnEscape: true,
    closeOnBackdrop: true,
    autofocusAction: 'cancel',
  },
)

const emit = defineEmits<{
  confirm: []
  cancel: []
  extra: []
}>()
</script>

<template>
  <BaseModal
    :open="open"
    :title="title"
    :close-on-escape="closeOnEscape && !loading"
    :close-on-backdrop="closeOnBackdrop && !loading"
    @close="emit('cancel')"
  >
    <template #description>
      <p>{{ description }}</p>
    </template>

    <template #footer>
      <BaseButton
        :data-autofocus="autofocusAction === 'cancel' ? '' : undefined"
        variant="secondary"
        :disabled="loading"
        @click="emit('cancel')"
      >
        {{ cancelLabel }}
      </BaseButton>
      <BaseButton
        :data-autofocus="autofocusAction === 'confirm' ? '' : undefined"
        :variant="destructive ? 'danger' : 'primary'"
        :loading="loading"
        :disabled="loading"
        @click="emit('confirm')"
      >
        {{ confirmLabel }}
      </BaseButton>
      <BaseButton
        v-if="extraLabel"
        :data-autofocus="autofocusAction === 'extra' ? '' : undefined"
        :variant="extraVariant"
        :disabled="loading"
        @click="emit('extra')"
      >
        {{ extraLabel }}
      </BaseButton>
    </template>
  </BaseModal>
</template>
