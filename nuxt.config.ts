export default defineNuxtConfig({
  ssr: false,
  modules: ['@pinia/nuxt', '@nuxt/eslint'],
  css: ['~/assets/scss/main.scss'],
  devtools: { enabled: true },
  typescript: {
    strict: true,
    typeCheck: true,
  },
})
