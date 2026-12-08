<script setup lang="ts">
import { Coffee, PlayCircle } from 'lucide-vue-next'
import AppSidebar from '@/components/app-specific/AppSidebar.vue'
import OnboardingTour from '@/components/app-specific/OnboardingTour.vue'
import { Separator } from '@/components/ui/separator'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { Button } from '@/components/ui/button'
import { SUPPORT_LINKS } from '~/lib/supportLinks'

const { track } = useAnalytics()

const route = useRoute()

const sectionTitles: Record<string, string> = {
  '/': 'Dashboard',
  '/forms': 'Forms',
  '/users': 'Team',
  '/settings': 'Settings',
}

const sectionTitle = computed(() => {
  if (sectionTitles[route.path]) return sectionTitles[route.path]
  const section = `/${route.path.split('/')[1] ?? ''}`
  return sectionTitles[section] ?? ''
})
</script>

<template>
  <SidebarProvider>
    <AppSidebar />

    <SidebarInset class="bg-background">
      <header
        class="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background/85 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/70"
      >
        <SidebarTrigger class="text-muted-foreground hover:text-foreground" />
        <Separator orientation="vertical" class="mx-1 h-4!" />
        <span class="text-sm font-medium text-muted-foreground">{{ sectionTitle }}</span>

        <div class="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="sm" as-child class="text-muted-foreground hover:text-foreground">
            <a
              :href="SUPPORT_LINKS.tutorialVideo"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Watch how to use KoboFlux (YouTube)"
              @click="track('support_link_clicked', { target: 'tutorial', source: 'header' })"
            >
              <PlayCircle class="text-[#FF0000]" />
              <span class="hidden sm:inline">How to use</span>
            </a>
          </Button>
          <Button variant="ghost" size="sm" as-child class="text-muted-foreground hover:text-foreground">
            <a
              :href="SUPPORT_LINKS.buyMeACoffee"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Buy me a coffee"
              @click="track('support_link_clicked', { target: 'buymeacoffee', source: 'header' })"
            >
              <Coffee class="text-[#FFDD00]" />
              <span class="hidden sm:inline">Buy me a coffee</span>
            </a>
          </Button>
        </div>
      </header>

      <main class="mx-auto flex w-full max-w-7xl flex-1 flex-col">
        <slot />
      </main>
    </SidebarInset>

    <ClientOnly>
      <OnboardingTour />
    </ClientOnly>
  </SidebarProvider>
</template>
