<template>
  <div class="flex flex-col gap-6 p-6">
    <div class="flex items-center justify-between gap-4">
      <Button variant="ghost" size="sm" as-child>
        <NuxtLink
          :to="form ? `/forms/${form.uid}` : '/forms'"
          class="-ml-2 text-muted-foreground"
        >
          <ArrowLeft />
          {{ form ? 'Back to form' : 'Back to forms' }}
        </NuxtLink>
      </Button>

      <div v-if="form && !pending" class="flex flex-wrap items-center justify-end gap-2">
        <ExportMenu :downloading="downloading" @select="onExport" />
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-3">
      <h1 class="text-2xl font-semibold tracking-tight">Submissions</h1>
      <Badge v-if="form && !pending && !error" variant="secondary">
        {{ totalCount }}
      </Badge>
    </div>

    <p v-if="form" class="text-sm text-muted-foreground">
      Form: <span class="font-medium text-foreground">{{ form.name }}</span>
      <span class="text-muted-foreground"> · exports limited to {{ pageSize }} most recent submissions</span>
    </p>

    <ErrorBanner v-if="downloadError" :message="downloadError" />

    <div
      v-if="!hasForm"
      class="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground"
    >
      No form selected. Open submissions from a form in the
      <NuxtLink to="/forms" class="text-primary hover:underline">forms list</NuxtLink>.
    </div>

    <ErrorBanner v-else-if="error" :message="error" retryable @retry="refresh" />

    <template v-else>
      <div class="overflow-x-auto rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead class="w-20">ID</TableHead>
              <TableHead class="whitespace-nowrap">Submitted</TableHead>
              <TableHead
                v-for="column in columns"
                :key="column.key"
                class="max-w-[16rem] truncate"
                :title="column.label"
              >
                {{ column.label }}
              </TableHead>
              <TableHead>Validation</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <template v-if="pending">
              <TableRow v-for="i in 5" :key="i">
                <TableCell><Skeleton class="h-4 w-12" /></TableCell>
                <TableCell><Skeleton class="h-4 w-36" /></TableCell>
                <TableCell v-for="column in columns" :key="column.key"><Skeleton class="h-4 w-28" /></TableCell>
                <TableCell><Skeleton class="h-5 w-24 rounded-full" /></TableCell>
              </TableRow>
            </template>

            <TableEmpty v-else-if="submissions.length === 0" :colspan="3 + columns.length">
              No submissions found for this form.
            </TableEmpty>

            <TableRow v-for="submission in submissions" v-else :key="submissionKey(submission)">
              <TableCell
                class="font-medium tabular-nums"
                :title="`UUID: ${formatSubmissionUuidFull(submission)}`"
              >
                {{ formatSubmissionId(submission) }}
              </TableCell>
              <TableCell class="whitespace-nowrap text-muted-foreground">
                {{ submission._submission_time ? formatDateTime(submission._submission_time) : '—' }}
              </TableCell>
              <TableCell
                v-for="column in columns"
                :key="column.key"
                class="max-w-[16rem] truncate"
                :title="formatAnswer(submission, column.key)"
              >
                {{ formatAnswer(submission, column.key) }}
              </TableCell>
              <TableCell>
                <Badge :variant="validationStatusVariant(submission._validation_status)">
                  {{ formatValidationStatus(submission._validation_status) }}
                </Badge>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <div
        v-if="!pending && totalCount > 0"
        class="flex flex-col items-center justify-between gap-4 sm:flex-row"
      >
        <p class="shrink-0 text-sm text-muted-foreground tabular-nums">
          Showing {{ rangeStart }}–{{ rangeEnd }} of {{ totalCount }} submissions
        </p>

        <Pagination
          v-if="hasPagination"
          :page="page"
          :total="totalCount"
          :items-per-page="pageSize"
          :sibling-count="1"
          show-edges
          @update:page="goToPage"
        >
          <PaginationContent v-slot="{ items }">
            <PaginationFirst />
            <PaginationPrev />
            <template v-for="(item, index) in items" :key="index">
              <PaginationItem
                v-if="item.type === 'page'"
                :value="item.value"
                :is-active="item.value === page"
              >
                {{ item.value }}
              </PaginationItem>
              <PaginationEllipsis v-else />
            </template>
            <PaginationNext />
            <PaginationLast />
          </PaginationContent>
        </Pagination>
      </div>
    </template>
  </div>
</template>

<script lang="ts" setup>
import type { ExportFormat } from '@/components/app-specific/ExportMenu.vue'
import ExportMenu from '@/components/app-specific/ExportMenu.vue'
import ErrorBanner from '@/components/app-specific/ErrorBanner.vue'
import type { SubmissionRecord } from '~/lib/models/SurveyData'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationFirst,
  PaginationItem,
  PaginationLast,
  PaginationNext,
  PaginationPrev,
} from '@/components/ui/pagination'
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
import { ArrowLeft } from 'lucide-vue-next'
import { useFormSubmissions } from '~/composables/forms/useFormSubmissions'
import { useSubmissionColumns } from '~/composables/forms/useSubmissionColumns'
import { useSubmissionDisplay } from '~/composables/forms/useSubmissionDisplay'

definePageMeta({ layout: 'admin-layout' })

const route = useRoute()
const formUid = computed(() => route.query.form as string | undefined)

const {
  form,
  submissions,
  totalCount,
  pending,
  error,
  hasForm,
  page,
  pageSize,
  hasPagination,
  rangeStart,
  rangeEnd,
  refresh,
  goToPage,
  downloading,
  downloadError,
  downloadSubmissionJson,
  downloadSubmissionXml,
  downloadSubmissionXlsx,
} = useFormSubmissions(formUid)

const { formatDateTime } = useFormatDate()
const { formatValidationStatus, validationStatusVariant } = useValidationStatus()
const { formatSubmissionId, formatSubmissionUuidFull } = useSubmissionDisplay()
const { columns, formatAnswer } = useSubmissionColumns(form, submissions)

function submissionKey(submission: SubmissionRecord) {
  return submission._id ?? submission._uuid ?? JSON.stringify(submission)
}

function onExport(format: ExportFormat) {
  const handlers = {
    json: downloadSubmissionJson,
    xml: downloadSubmissionXml,
    xlsx: downloadSubmissionXlsx,
  }
  handlers[format]()
}
</script>
