<template>
  <div class="flex flex-col gap-6 p-6">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div class="flex items-center gap-3">
          <h1 class="text-2xl font-semibold tracking-tight">Forms</h1>
          <Badge v-if="!pending && !error" variant="secondary" class="tabular-nums">
            {{ forms.length }}
          </Badge>
        </div>
        <p class="mt-1 text-sm text-muted-foreground">
          Every form and survey on your Kobo account
        </p>
      </div>
      <div class="relative w-full sm:w-72" data-tour="forms-search">
        <Search class="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          v-model="query"
          type="search"
          placeholder="Search by name or owner…"
          aria-label="Search forms"
          class="pl-8"
          :disabled="pending"
        />
      </div>
    </div>

    <ErrorBanner v-if="error" :message="error" retryable @retry="refresh" />

    <div class="overflow-hidden rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Owner</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Status</TableHead>
            <TableHead class="text-right">Submissions</TableHead>
            <TableHead>Created</TableHead>
            <TableHead>Last modified</TableHead>
            <TableHead class="w-12">
              <span class="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <template v-if="pending">
            <TableRow v-for="i in 5" :key="i">
              <TableCell><Skeleton class="h-4 w-48" /></TableCell>
              <TableCell><Skeleton class="h-4 w-24" /></TableCell>
              <TableCell><Skeleton class="h-4 w-16" /></TableCell>
              <TableCell><Skeleton class="h-5 w-20 rounded-full" /></TableCell>
              <TableCell><Skeleton class="ml-auto h-4 w-8" /></TableCell>
              <TableCell><Skeleton class="h-4 w-28" /></TableCell>
              <TableCell><Skeleton class="h-4 w-28" /></TableCell>
              <TableCell><Skeleton class="h-8 w-8 rounded-md" /></TableCell>
            </TableRow>
          </template>

          <TableEmpty v-else-if="forms.length === 0" :colspan="8">
            No forms found on this account.
          </TableEmpty>

          <TableEmpty v-else-if="filteredForms.length === 0" :colspan="8">
            <span class="text-muted-foreground">
              No forms match “{{ query }}”.
              <button type="button" class="ml-1 font-medium text-foreground underline underline-offset-2" @click="query = ''">
                Clear search
              </button>
            </span>
          </TableEmpty>

          <TableRow v-for="(form, index) in filteredForms" v-else :key="form.uid" class="group">
            <TableCell class="max-w-xs font-medium" :data-tour="index === 0 ? 'forms-first-row' : undefined">
              <NuxtLink :to="`/forms/${form.uid}`" class="block truncate hover:underline underline-offset-2" :title="form.name">
                {{ form.name }}
              </NuxtLink>
            </TableCell>
            <TableCell class="text-muted-foreground">
              {{ formatOwner(form.owner, form) }}
            </TableCell>
            <TableCell class="uppercase text-muted-foreground">
              {{ form.asset_type }}
            </TableCell>
            <TableCell :data-tour="index === 0 ? 'forms-status' : undefined">
              <Badge :variant="deploymentStatusVariant(form.deployment_status)">
                {{ formatDeploymentStatus(form.deployment_status) }}
              </Badge>
            </TableCell>
            <TableCell class="text-right tabular-nums" :data-tour="index === 0 ? 'forms-submissions' : undefined">
              {{ form.deployment__submission_count ?? 0 }}
            </TableCell>
            <TableCell class="text-muted-foreground">
              {{ formatDate(form.date_created) }}
            </TableCell>
            <TableCell class="text-muted-foreground">
              {{ formatDate(form.date_modified) }}
            </TableCell>
            <TableCell>
              <DropdownMenu>
                <DropdownMenuTrigger as-child>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    class="text-muted-foreground data-[state=open]:bg-accent"
                    :data-tour="index === 0 ? 'forms-actions' : undefined"
                  >
                    <MoreHorizontal />
                    <span class="sr-only">Open menu</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" class="w-44">
                  <DropdownMenuItem @select="viewDetails(form.uid)">
                    <FileText />
                    View details
                  </DropdownMenuItem>
                  <DropdownMenuItem @select="viewSubmissions(form.uid)">
                    <Inbox />
                    View submissions
                  </DropdownMenuItem>
                  <DropdownMenuItem @select="uploadData(form.uid)">
                    <UploadCloud />
                    Upload data
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  </div>
</template>

<script lang="ts" setup>
import ErrorBanner from '@/components/app-specific/ErrorBanner.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Input } from '@/components/ui/input'
import { FileText, Inbox, MoreHorizontal, Search, UploadCloud } from 'lucide-vue-next'
import { useForms } from '~/composables/forms/useForms'

definePageMeta({ layout: 'admin-layout' })

const { forms, pending, error, refresh, viewDetails, viewSubmissions, uploadData, formatOwner } = useForms()
const { formatDate } = useFormatDate()

const query = ref('')
const filteredForms = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return forms.value
  return forms.value.filter(form =>
    form.name?.toLowerCase().includes(q)
    || formatOwner(form.owner, form).toLowerCase().includes(q),
  )
})
const { formatDeploymentStatus, deploymentStatusVariant } = useAssetStatus()
</script>
