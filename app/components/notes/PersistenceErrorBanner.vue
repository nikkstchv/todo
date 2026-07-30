<script setup lang="ts">
import { computed } from 'vue'

import type {
  PersistenceError,
  PersistenceErrorCode,
} from '~/types/storage'

const props = defineProps<{
  error: PersistenceError
}>()

const errorMessages = {
  INVALID_JSON: 'Сохранённые данные повреждены. Показан пустой список заметок.',
  INVALID_STATE: 'Сохранённые данные имеют неверный формат. Показан пустой список заметок.',
  STORAGE_READ_FAILED: 'Не удалось загрузить сохранённые заметки из хранилища браузера.',
  STORAGE_WRITE_FAILED: 'Не удалось сохранить изменения. Проверьте доступ к хранилищу браузера.',
  UNSUPPORTED_VERSION: 'Версия сохранённых данных не поддерживается. Показан пустой список заметок.',
} satisfies Record<PersistenceErrorCode, string>

const message = computed(() => errorMessages[props.error.code])
</script>

<template>
  <div
    class="persistence-error"
    role="alert"
  >
    <strong class="persistence-error__title">Ошибка хранилища</strong>
    <p class="persistence-error__message">
      {{ message }}
    </p>
  </div>
</template>

<style scoped lang="scss">
@use "~/assets/scss/tokens" as *;

.persistence-error {
  padding: $space-3;
  border: 1px solid $color-danger-border-soft;
  border-radius: $radius-md;
  background: $color-error-surface;
  color: $color-text;
}

.persistence-error__title {
  display: block;
  color: $color-danger;
}

.persistence-error__message {
  margin: $space-1 0 0;
}
</style>
