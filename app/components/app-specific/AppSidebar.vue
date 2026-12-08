<script setup lang="ts">
import type { SidebarProps } from '@/components/ui/sidebar'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar'
import NavUser from '@/components/app-specific/NavUser.vue'
import { FileText, LayoutDashboard, Settings } from 'lucide-vue-next'

const route = useRoute()
const props = defineProps<SidebarProps>()
const { public: { appName, appVersion } } = useRuntimeConfig()

const navGroups = [
  {
    label: 'Workspace',
    items: [
      { title: 'Dashboard', url: '/', icon: LayoutDashboard, tour: 'nav-dashboard' },
      { title: 'Forms', url: '/forms', icon: FileText, tour: 'nav-forms' },
    ],
  },
  {
    label: 'Account',
    items: [
      { title: 'Settings', url: '/settings', icon: Settings, tour: 'nav-settings' },
    ],
  },
]

function isNavActive(url: string) {
  if (url === '/') return route.path === '/'
  return route.path === url || route.path.startsWith(`${url}/`)
}
</script>

<template>
  <Sidebar v-bind="props" collapsible="icon">
    <SidebarHeader class="pt-3">
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" as-child :tooltip="appName">
            <NuxtLink to="/">
              <div class="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <span class="text-xs font-bold tracking-tight">KF</span>
              </div>
              <div class="grid flex-1 text-left leading-tight">
                <span class="truncate text-sm font-semibold">{{ appName }}</span>
                <span class="truncate text-xs text-muted-foreground">v{{ appVersion }}</span>
              </div>
            </NuxtLink>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarHeader>

    <SidebarContent>
      <SidebarGroup v-for="group in navGroups" :key="group.label">
        <SidebarGroupLabel>{{ group.label }}</SidebarGroupLabel>
        <SidebarMenu>
          <SidebarMenuItem v-for="item in group.items" :key="item.title" :data-tour="item.tour">
            <SidebarMenuButton
              as-child
              :is-active="isNavActive(item.url)"
              :tooltip="item.title"
              class="text-muted-foreground hover:text-foreground data-[active=true]:bg-foreground/[0.07] data-[active=true]:text-foreground"
            >
              <NuxtLink :to="item.url">
                <component :is="item.icon" />
                <span>{{ item.title }}</span>
              </NuxtLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>
    </SidebarContent>

    <SidebarFooter class="pb-3">
      <NavUser />
    </SidebarFooter>

    <SidebarRail />
  </Sidebar>
</template>
