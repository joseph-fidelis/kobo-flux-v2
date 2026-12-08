<script setup lang="ts">
import { Coffee, PartyPopper, Youtube } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { SUPPORT_LINKS } from '~/lib/supportLinks'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

const props = defineProps<{
  count: number
  formName?: string
  formUid?: string
}>()

const open = defineModel<boolean>('open', { default: false })

const { track } = useAnalytics()

// Land focus on "Done", not the first support link, so Enter closes instead of opening YouTube.
const doneButton = ref<InstanceType<typeof Button> | null>(null)
function onOpenAutoFocus(event: Event) {
  event.preventDefault()
  doneButton.value?.$el?.focus()
}

function onSupportClick(target: 'youtube' | 'buymeacoffee') {
  track('support_link_clicked', { target, source: 'upload_success' })
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-lg" @open-auto-focus="onOpenAutoFocus">
      <DialogHeader class="items-center text-center sm:text-center">
        <div class="mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <PartyPopper class="size-6" />
        </div>
        <DialogTitle class="text-xl">Upload complete</DialogTitle>
        <DialogDescription>
          {{ props.count }} {{ props.count === 1 ? 'submission was' : 'submissions were' }} added
          <template v-if="props.formName"> to <span class="font-medium text-foreground">{{ props.formName }}</span></template>.
        </DialogDescription>
      </DialogHeader>

      <div class="rounded-lg border border-border bg-muted/40 p-4">
        <p class="text-center text-sm text-muted-foreground">
          KoboFlux is free and open source. If it saved you time, you can support it:
        </p>
        <div class="mt-3 grid gap-2 sm:grid-cols-2">
          <Button variant="outline" as-child>
            <a :href="SUPPORT_LINKS.youtubeChannel" target="_blank" rel="noopener noreferrer" @click="onSupportClick('youtube')">
              <Youtube class="text-[#FF0000]" />
              Subscribe on YouTube
            </a>
          </Button>
          <Button variant="outline" as-child>
            <a :href="SUPPORT_LINKS.buyMeACoffee" target="_blank" rel="noopener noreferrer" @click="onSupportClick('buymeacoffee')">
              <Coffee class="text-[#FFDD00]" />
              Buy me a coffee
            </a>
          </Button>
        </div>
      </div>

      <DialogFooter class="gap-2 sm:justify-center">
        <Button v-if="props.formUid" variant="ghost" as-child>
          <NuxtLink :to="{ path: '/forms/submissions', query: { form: props.formUid } }">
            View submissions
          </NuxtLink>
        </Button>
        <Button ref="doneButton" @click="open = false">
          Done
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
