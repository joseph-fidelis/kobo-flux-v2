<script setup lang="ts">
import { ChevronsUpDown, Coffee, Compass, Moon, Settings, Sun, Users } from 'lucide-vue-next'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { tourForRoute } from '~/lib/tours'
import { SUPPORT_LINKS } from '~/lib/supportLinks'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar'

const BUY_ME_A_COFFEE_URL = SUPPORT_LINKS.buyMeACoffee

const { isMobile } = useSidebar()
const { user, loading, displayName, initials, load } = useCurrentUser()
const route = useRoute()

// Retry after the user connects Kobo on the settings page.
watch(() => route.path, () => {
  if (!user.value && !loading.value) load(true)
})
const colorMode = useColorMode()

const isDark = computed(() => colorMode.value === 'dark')
const tour = useTour()

/** Replay this page's tour, or the dashboard tour on pages without one. */
async function replayTour() {
  const id = tourForRoute(route.name)
  if (id) {
    tour.start(id)
    return
  }
  await navigateTo('/')
  tour.start('dashboard')
}

function toggleTheme() {
  colorMode.preference = isDark.value ? 'light' : 'dark'
}

onMounted(() => load())
</script>

<template>
  <SidebarMenu>
    <SidebarMenuItem data-tour="user-menu">
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <SidebarMenuButton
            size="lg"
            :tooltip="displayName || 'Account'"
            class="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
          >
            <Avatar class="size-8 rounded-lg">
              <AvatarImage v-if="user?.gravatar" :src="user.gravatar" :alt="displayName" />
              <AvatarFallback class="rounded-lg bg-primary text-xs font-semibold text-primary-foreground">
                {{ initials || 'KF' }}
              </AvatarFallback>
            </Avatar>
            <div v-if="user" class="grid flex-1 text-left text-sm leading-tight">
              <span class="truncate font-medium">{{ displayName }}</span>
              <span class="truncate text-xs text-muted-foreground">{{ user.email || user.username }}</span>
            </div>
            <div v-else-if="loading" class="grid flex-1 gap-1.5">
              <Skeleton class="h-3 w-24" />
              <Skeleton class="h-2.5 w-32" />
            </div>
            <div v-else class="grid flex-1 text-left text-sm leading-tight">
              <span class="truncate font-medium">Not connected</span>
              <span class="truncate text-xs text-muted-foreground">Add a Kobo token in Settings</span>
            </div>
            <ChevronsUpDown class="ml-auto size-4 text-muted-foreground" />
          </SidebarMenuButton>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          class="w-(--reka-dropdown-menu-trigger-width) min-w-56 rounded-lg"
          :side="isMobile ? 'bottom' : 'right'"
          align="end"
          :side-offset="4"
        >
          <DropdownMenuLabel v-if="user" class="font-normal">
            <div class="grid text-sm leading-tight">
              <span class="truncate font-semibold">{{ displayName }}</span>
              <span class="truncate text-xs text-muted-foreground">@{{ user.username }}</span>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator v-if="user" />

          <DropdownMenuGroup>
            <DropdownMenuItem as-child>
              <NuxtLink to="/users"><Users />Team</NuxtLink>
            </DropdownMenuItem>
            <DropdownMenuItem as-child>
              <NuxtLink to="/settings"><Settings />Settings</NuxtLink>
            </DropdownMenuItem>
            <!-- Keep the menu open so the theme change is visible in place. -->
            <DropdownMenuItem @select.prevent="toggleTheme">
              <Moon v-if="!isDark" />
              <Sun v-else />
              {{ isDark ? 'Light mode' : 'Dark mode' }}
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />
          <DropdownMenuItem @select="replayTour">
            <Compass />Take the tour
          </DropdownMenuItem>
          <DropdownMenuItem as-child>
            <a :href="BUY_ME_A_COFFEE_URL" target="_blank" rel="noopener noreferrer">
              <Coffee />Buy me a coffee
            </a>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  </SidebarMenu>
</template>
