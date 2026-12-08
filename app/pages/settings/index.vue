<script setup lang="ts">
import ErrorBanner from '@/components/app-specific/ErrorBanner.vue'
import { AlertTriangle, CheckCircle2, ChevronRight, Loader2, Settings } from 'lucide-vue-next'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

definePageMeta({ layout: 'admin-layout' })

const DEFAULT_BASE_URL = 'https://kf.kobotoolbox.org'
const baseUrlPresets = [
  { label: 'Global · kf.kobotoolbox.org', url: DEFAULT_BASE_URL },
  { label: 'EU · eu.kobotoolbox.org', url: 'https://eu.kobotoolbox.org' },
]

const {
  status,
  pending,
  saving,
  error,
  fetchStatus,
  saveSettings,
  clearSettings,
} = useKoboSettings()

const token = ref('')
const baseUrl = ref(DEFAULT_BASE_URL)
const openRosaUrl = ref('')
const showAdvanced = ref(false)
const successMessage = ref<string | null>(null)

/** Origin of whatever was typed (scheme optional), for the "get a token" link. */
const serverOrigin = computed(() => {
  const raw = baseUrl.value.trim()
  if (!raw) return DEFAULT_BASE_URL
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
    return url.origin
  }
  catch {
    return DEFAULT_BASE_URL
  }
})

const hostOf = (url: string | null | undefined) => {
  if (!url) return ''
  try { return new URL(url).host }
  catch { return url }
}

/** Connected, but no server for submissions was found: uploads won't work yet. */
const needsOpenRosa = computed(() => Boolean(status.value?.configured && !status.value.openRosaUrl))

function openAdvancedWithSuggestion() {
  showAdvanced.value = true
  if (!openRosaUrl.value && status.value?.openRosaSuggestion) {
    openRosaUrl.value = status.value.openRosaSuggestion
  }
}

onMounted(async () => {
  await fetchStatus()
  if (status.value?.baseUrl) {
    baseUrl.value = status.value.baseUrl
  }
  if (needsOpenRosa.value) openAdvancedWithSuggestion()
})

async function onSave() {
  successMessage.value = null
  const manualOpenRosa = showAdvanced.value ? openRosaUrl.value : ''
  const ok = await saveSettings(token.value, baseUrl.value, manualOpenRosa)
  if (!ok) return

  token.value = ''
  if (status.value?.baseUrl) baseUrl.value = status.value.baseUrl

  if (!status.value?.openRosaUrl) {
    openAdvancedWithSuggestion()
    toast.warning('Connected, but uploads need one more step', {
      description: 'We couldn\'t find the server that receives submissions. Enter it below and save again.',
    })
    return
  }

  toast.success('Connected to Kobo', {
    description: `Uploads go to ${hostOf(status.value.openRosaUrl)}.`,
  })
  await navigateTo('/')
}

async function onClear() {
  successMessage.value = null
  const ok = await clearSettings()
  if (ok) {
    token.value = ''
    baseUrl.value = status.value?.baseUrl ?? DEFAULT_BASE_URL
    openRosaUrl.value = ''
    showAdvanced.value = false
    successMessage.value = 'Saved browser credentials cleared.'
    toast.success('Credentials cleared')
  }
}
</script>

<template>
  <div class="flex flex-col gap-6 p-6 max-w-2xl">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">Settings</h1>
      <p class="mt-1 text-sm text-muted-foreground">
        Connect KoboFlux to your KoboToolbox account. Credentials are stored in
        HttpOnly session cookies on this browser.
      </p>
    </div>

    <div
      v-if="status?.source === 'env' && !status.hasCookieCredentials"
      class="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground"
    >
      Server environment variables are active
      <span v-if="status.tokenMasked">({{ status.tokenMasked }})</span>.
      Saving here will override them for this browser session.
    </div>

    <ErrorBanner v-if="error" :message="error" />

    <div
      v-if="successMessage"
      class="rounded-lg border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-700 dark:text-green-400"
    >
      {{ successMessage }}
    </div>

    <Card>
      <CardHeader>
        <CardTitle class="flex items-center gap-2">
          <Settings class="h-5 w-5" />
          Kobo connection
        </CardTitle>
        <CardDescription>
          You need your server's address and an API token. Get the token at
          <a
            :href="`${serverOrigin}/token/`"
            target="_blank"
            rel="noopener noreferrer"
            class="underline underline-offset-2"
          >{{ hostOf(serverOrigin) }}/token</a>.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form class="flex flex-col gap-5" @submit.prevent="onSave">
          <div v-if="pending" class="flex flex-col gap-4">
            <Skeleton class="h-14 w-full" />
            <Skeleton class="h-9 w-full" />
            <Skeleton class="h-9 w-full" />
          </div>

          <template v-else>
            <div
              v-if="status?.configured"
              class="rounded-md border border-border bg-muted/30 px-3 py-2 text-sm"
            >
              <p>
                Active source:
                <span class="font-medium">{{ status.source === 'cookie' ? 'Browser session' : 'Server env' }}</span>
              </p>
              <p v-if="status.tokenMasked" class="text-muted-foreground">
                Token: {{ status.tokenMasked }}
              </p>
              <p v-if="status.baseUrl" class="text-muted-foreground truncate">
                Server: {{ hostOf(status.baseUrl) }}
              </p>
              <p v-if="status.openRosaUrl" class="flex items-center gap-1.5 text-muted-foreground">
                <CheckCircle2 class="size-3.5 shrink-0 text-green-600 dark:text-green-400" />
                <span class="truncate">Uploads go to {{ hostOf(status.openRosaUrl) }}</span>
              </p>
              <p v-else class="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                <AlertTriangle class="size-3.5 shrink-0" />
                Upload server not found — set it under “Submission server” below.
              </p>
            </div>

            <div class="space-y-2">
              <Label for="kobo-token">Kobo API token</Label>
              <Input
                id="kobo-token"
                v-model="token"
                type="password"
                autocomplete="off"
                placeholder="Paste your API token"
              />
            </div>

            <div class="space-y-2">
              <Label for="kobo-base-url">Kobo server</Label>
              <Input
                id="kobo-base-url"
                v-model="baseUrl"
                type="text"
                inputmode="url"
                autocomplete="url"
                spellcheck="false"
                placeholder="kf.kobotoolbox.org"
                aria-describedby="kobo-base-url-hint"
              />
              <p id="kobo-base-url-hint" class="text-xs text-muted-foreground">
                The address you open KoboToolbox at. Paste it as-is — e.g.
                <span class="font-mono">eu.kobotoolbox.org/#/forms</span> or
                <span class="font-mono">https://kobo.myorg.org</span>. We find the upload server automatically.
              </p>
              <p class="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                Use preset:
                <button
                  v-for="preset in baseUrlPresets"
                  :key="preset.url"
                  type="button"
                  class="rounded-full border border-border px-2 py-0.5 transition-colors hover:bg-accent hover:text-foreground aria-pressed:border-foreground/30 aria-pressed:text-foreground"
                  :aria-pressed="baseUrl === preset.url"
                  @click="baseUrl = preset.url"
                >
                  {{ preset.label }}
                </button>
              </p>
            </div>

            <div class="rounded-md border border-border">
              <button
                type="button"
                class="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:text-foreground"
                :aria-expanded="showAdvanced"
                aria-controls="openrosa-settings"
                @click="showAdvanced ? (showAdvanced = false) : openAdvancedWithSuggestion()"
              >
                <ChevronRight
                  class="size-4 shrink-0 transition-transform duration-150 ease-out"
                  :class="showAdvanced ? 'rotate-90' : ''"
                />
                Submission server
                <span class="text-xs">(self-hosted, optional)</span>
              </button>
              <div v-if="showAdvanced" id="openrosa-settings" class="space-y-2 border-t border-border px-3 py-3">
                <Label for="kobo-openrosa-url">Submission server URL</Label>
                <Input
                  id="kobo-openrosa-url"
                  v-model="openRosaUrl"
                  type="text"
                  inputmode="url"
                  spellcheck="false"
                  placeholder="Leave empty to detect automatically"
                />
                <p class="text-xs text-muted-foreground">
                  Only needed if detection fails. Uploads are sent here; on self-hosted Kobo it's
                  usually the <span class="font-mono">kc.</span> address (e.g. <span class="font-mono">kc.myorg.org</span>).
                </p>
              </div>
            </div>

            <div class="flex flex-wrap gap-2">
              <Button type="submit" :disabled="saving || !token.trim() || !baseUrl.trim()">
                <Loader2 v-if="saving" class="animate-spin" />
                {{ saving ? 'Testing connection…' : 'Save & test connection' }}
              </Button>
              <Button
                v-if="status?.hasCookieCredentials"
                variant="outline"
                :disabled="saving"
                type="button"
                @click="onClear"
              >
                Clear saved credentials
              </Button>
            </div>
          </template>
        </form>
      </CardContent>
    </Card>
  </div>
</template>
