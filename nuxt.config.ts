import pkg from './package.json'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  nitro: {
    // Cloudflare Workers (Workers Builds or `wrangler deploy`): deploy to the existing
    // Worker instead of one named after the git repo, and keep vars set in the dashboard.
    cloudflare: {
      deployConfig: true,
      wrangler: {
        name: 'kobo-flux-v2',
        keep_vars: true,
      },
    },
  },
  runtimeConfig: {
    /** Server-only — never exposed to the browser. */
    koboApiToken: process.env.NUXT_KOBO_API_TOKEN ?? '',
    koboBaseUrl: process.env.NUXT_KOBO_BASE_URL ?? 'https://kf.kobotoolbox.org',
    /** OpenRosa (submission) server. Leave empty to derive it: kf.* → kc.*, eu.* → kc-eu.*. */
    koboOpenRosaUrl: process.env.NUXT_KOBO_OPENROSA_URL ?? '',
    public: {
      appName: process.env.NUXT_PUBLIC_APP_NAME ?? 'KoboFlux',
      appVersion: pkg.version,
      /** Leave empty — API calls go to same-origin Nitro proxy routes (/api/*, /me/*). */
      baseURL: process.env.NUXT_PUBLIC_BASE_URL ?? '',
      posthogKey: process.env.NUXT_PUBLIC_POSTHOG_KEY ?? '',
      posthogHost: process.env.NUXT_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
      posthogEnabled: process.env.NUXT_PUBLIC_POSTHOG_ENABLED !== 'false',
    },
  },
  vite: {
    optimizeDeps: {
      include: [
        '@vueuse/core',
        'lucide-vue-next',
        'vue-sonner',
        'clsx',
        'tailwind-merge',
        'posthog-js',
      ]
    }
  },
  modules: [
    '@nuxtjs/tailwindcss',
    'shadcn-nuxt',
    '@nuxtjs/color-mode',
    '@nuxt/icon',
  ],
  shadcn: {
    /**
     * Prefix for all the imported component.
     * @default "Ui"
     */
    prefix: '',
    /**
     * Directory that the component lives in.
     * Will respect the Nuxt aliases.
     * @link https://nuxt.com/docs/api/nuxt-config#alias
     * @default "@/components/ui"
     */
    componentDir: '@/components/ui'
  },
  colorMode: {
    preference: 'dark',    // default theme
    fallback: 'dark',      // if system preference unavailable
    classSuffix: '',       // results in .light / .dark classes
    storageKey: 'nuxt-color-mode'
  },
})
