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

      <div v-if="form && !pending && expectedHeaders.length > 0" class="flex flex-wrap items-center justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          :disabled="headersPending || uploading"
          data-tour="upload-template"
          @click="downloadTemplate"
        >
          <Download />
          Template
        </Button>
        <Button
          v-if="uploadResults.length > 0"
          variant="outline"
          size="sm"
          @click="downloadUploadLog"
        >
          <Download />
          Download log
        </Button>
        <Button size="sm" :disabled="!canUpload || uploading" data-tour="upload-button" @click="upload">
          <Upload />
          {{ uploading ? 'Uploading…' : 'Upload' }}
        </Button>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-3">
      <h1 class="text-2xl font-semibold tracking-tight">Upload submissions</h1>
    </div>

    <p v-if="form" class="text-sm text-muted-foreground">
      Form: <span class="font-medium text-foreground">{{ form.name }}</span>
      <span> · headers must match Kobo export labels (lang: default)</span>
    </p>

    <div
      v-if="!hasForm"
      class="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground"
    >
      No form selected. Open upload from a form or add
      <code class="text-xs">?form=&lt;uid&gt;</code> to the URL.
      <div class="mt-3">
        <NuxtLink to="/forms" class="text-primary hover:underline">Go to forms list</NuxtLink>
      </div>
    </div>

    <ErrorBanner v-else-if="error" :message="error" retryable @retry="refresh" />

    <template v-else>
      <div
        v-if="pending || headersPending"
        class="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Loader2 class="size-4 animate-spin" />
        Loading form and export headers from Kobo…
      </div>

      <template v-else>
        <Card data-tour="upload-dropzone">
          <CardHeader>
            <CardTitle class="text-base">Select spreadsheet</CardTitle>
            <CardDescription>
              Upload an .xlsx file. Column headers are validated against this form's Kobo data export.
            </CardDescription>
          </CardHeader>
          <CardContent class="flex flex-col gap-4">
            <label
              class="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-background/60 px-6 py-8 text-center transition-colors hover:border-foreground/30 hover:bg-background has-[:disabled]:pointer-events-none has-[:disabled]:opacity-60 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50"
              :class="isDragging && 'border-foreground/40 bg-background'"
              @dragover.prevent="isDragging = true"
              @dragleave.prevent="isDragging = false"
              @drop.prevent="onDrop"
            >
              <FileSpreadsheet class="size-6 text-muted-foreground" />
              <span v-if="parsing" class="text-sm font-medium">Reading spreadsheet…</span>
              <span v-else-if="selectedFile" class="text-sm font-medium">
                {{ selectedFile.name }}
                <span class="font-normal text-muted-foreground">· {{ totalRowCount }} data {{ totalRowCount === 1 ? 'row' : 'rows' }}</span>
              </span>
              <span v-else class="text-sm font-medium">Drop an .xlsx file here, or click to browse</span>
              <span class="text-xs text-muted-foreground">
                {{ selectedFile ? 'Click or drop to replace' : 'Excel workbooks only (.xlsx, .xls)' }}
              </span>
              <input
                type="file"
                accept=".xlsx,.xls"
                class="sr-only"
                :disabled="parsing || uploading"
                @change="onInputChange"
              >
            </label>
          </CardContent>
        </Card>

        <ErrorBanner v-if="parseError" :message="parseError" />

        <Alert v-if="validation && !validation.valid" variant="destructive">
          <AlertTitle>Header mismatch</AlertTitle>
          <AlertDescription class="flex flex-col gap-4">
            <p class="text-sm leading-relaxed">
              Your file's column headers must exactly match this form's Kobo export labels
              (question fields only — system columns such as <code class="text-xs">_id</code> are
              ignored). A column that is missing or spelled differently will block upload; extra
              columns that are not in the export are not allowed. Download the template above, or
              fix the headers below and re-select your file.
            </p>

            <div class="overflow-hidden rounded-md border border-border bg-background">
              <Table>
                <TableHeader>
                  <TableRow class="hover:bg-transparent">
                    <TableHead class="w-[55%]">Column</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow
                    v-for="col in validation.expectedData"
                    :key="`expected-${col}`"
                    class="border-l-2 border-l-green-600 bg-green-500/10 hover:bg-green-500/15"
                  >
                    <TableCell class="font-mono text-xs font-medium text-green-800 dark:text-green-300">
                      {{ col }}
                    </TableCell>
                    <TableCell class="text-sm text-green-800 dark:text-green-300">
                      <span v-if="!validation.missing.includes(col)">Expected · in file</span>
                      <span v-else class="font-medium">Expected · missing from file</span>
                    </TableCell>
                  </TableRow>
                  <TableRow
                    v-for="col in validation.extra"
                    :key="`extra-${col}`"
                    class="border-l-2 border-l-destructive bg-destructive/10 hover:bg-destructive/15"
                  >
                    <TableCell class="font-mono text-xs font-medium text-destructive">
                      {{ col }}
                    </TableCell>
                    <TableCell class="text-sm font-medium text-destructive">
                      Unexpected · not in export
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>

            <p
              v-if="validation.missing.length === 0 && validation.extra.length > 0"
              class="text-xs text-muted-foreground"
            >
              Remove or rename the unexpected columns, or export a fresh template from Kobo and
              copy your values into it.
            </p>
            <p
              v-else-if="validation.missing.length > 0 && validation.extra.length === 0"
              class="text-xs text-muted-foreground"
            >
              Add the missing columns to your spreadsheet header row, matching the labels exactly.
            </p>
            <p
              v-else-if="validation.missing.length > 0 && validation.extra.length > 0"
              class="text-xs text-muted-foreground"
            >
              Add the missing expected columns and remove the unexpected ones before uploading.
            </p>
          </AlertDescription>
        </Alert>

        <Alert v-else-if="validation?.valid">
          <AlertTitle>Headers valid</AlertTitle>
          <AlertDescription>
            All question columns match. You can upload {{ totalRowCount }} {{ totalRowCount === 1 ? 'row' : 'rows' }}.
          </AlertDescription>
        </Alert>

        <div v-if="uploading || uploadProgress.done > 0" class="flex flex-col gap-2">
          <div class="flex items-center justify-between text-sm text-muted-foreground">
            <span>Upload progress</span>
            <span>{{ uploadProgress.done }} / {{ uploadProgress.total }}</span>
          </div>
          <div class="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              class="h-full origin-left bg-primary transition-transform duration-300 ease-(--ease-out-strong)"
              :style="{ transform: `scaleX(${uploadProgressPercent / 100})` }"
              role="progressbar"
              :aria-valuenow="uploadProgressPercent"
              aria-valuemin="0"
              aria-valuemax="100"
            />
          </div>
          <p v-if="uploadProgress.done > 0" class="text-xs text-muted-foreground">
            {{ uploadProgress.succeeded }} succeeded · {{ uploadProgress.failed }} failed
          </p>
        </div>

        <div
          v-if="uploadMessage"
          class="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm"
        >
          {{ uploadMessage }}
        </div>

        <div v-if="uploadResults.length > 0" class="rounded-lg border border-border">
          <div class="border-b border-border px-4 py-3">
            <h2 class="text-sm font-medium">Upload results</h2>
          </div>
          <div class="max-h-64 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead class="w-16">Row</TableHead>
                  <TableHead class="w-24">Status</TableHead>
                  <TableHead>Message</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="result in uploadResults" :key="result.row">
                  <TableCell class="font-medium tabular-nums">{{ result.row }}</TableCell>
                  <TableCell>
                    <Badge :variant="result.ok ? 'default' : 'destructive'">
                      {{ result.ok ? 'OK' : 'Failed' }}
                    </Badge>
                  </TableCell>
                  <TableCell class="max-w-md truncate text-sm text-muted-foreground" :title="result.message">
                    {{ result.message ?? '—' }}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </div>

        <div v-if="previewRows.length > 0" class="rounded-lg border border-border">
          <div class="border-b border-border px-4 py-3">
            <h2 class="text-sm font-medium">Preview</h2>
            <p class="text-xs text-muted-foreground">
              First {{ Math.min(previewRows.length, previewRowLimit) }} of {{ totalRowCount }} rows
            </p>
          </div>
          <div class="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead
                    v-for="header in previewHeaders"
                    :key="header"
                    class="whitespace-nowrap"
                  >
                    {{ header }}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="(row, rowIndex) in previewRows" :key="rowIndex">
                  <TableCell
                    v-for="(header, colIndex) in previewHeaders"
                    :key="`${rowIndex}-${header}`"
                    class="max-w-[200px] truncate text-muted-foreground"
                    :title="cellValue(row, colIndex)"
                  >
                    {{ cellValue(row, colIndex) }}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </div>
      </template>
    </template>

    <UploadSuccessDialog
      v-model:open="showSuccess"
      :count="celebratedCount"
      :form-name="form?.name"
      :form-uid="form?.uid"
    />
  </div>
</template>

<script lang="ts" setup>
import ErrorBanner from '@/components/app-specific/ErrorBanner.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import UploadSuccessDialog from '@/components/app-specific/UploadSuccessDialog.vue'
import { launchConfetti } from '~/lib/helpers/confetti'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ArrowLeft, Download, FileSpreadsheet, Loader2, Upload } from 'lucide-vue-next'
import { useSubmissionUpload } from '~/composables/forms/useSubmissionUpload'

definePageMeta({ layout: 'admin-layout' })

const route = useRoute()
const formUid = computed(() => route.query.form as string | undefined)

const {
  form,
  expectedHeaders,
  pending,
  headersPending,
  parsing,
  uploading,
  error,
  parseError,
  hasForm,
  selectedFile,
  previewHeaders,
  previewRows,
  totalRowCount,
  previewRowLimit,
  validation,
  canUpload,
  uploadMessage,
  uploadProgress,
  uploadResults,
  refresh,
  onFileSelected,
  downloadTemplate,
  downloadUploadLog,
  upload,
} = useSubmissionUpload(formUid)

const uploadProgressPercent = computed(() => {
  if (uploadProgress.value.total === 0) return 0
  return Math.round((uploadProgress.value.done / uploadProgress.value.total) * 100)
})

const isDragging = ref(false)

// Celebrate only a clean run: every row accepted. Partial failures keep the focus on the errors.
const showSuccess = ref(false)
const celebratedCount = ref(0)
watch(uploading, (isUploading, wasUploading) => {
  if (!wasUploading || isUploading) return
  const { succeeded, failed } = uploadProgress.value
  if (succeeded === 0 || failed > 0) return
  celebratedCount.value = succeeded
  showSuccess.value = true
  launchConfetti()
})

function onDrop(event: DragEvent) {
  isDragging.value = false
  if (parsing.value || uploading.value) return
  const file = event.dataTransfer?.files?.[0] ?? null
  if (file) onFileSelected(file)
}

function onInputChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  onFileSelected(file)
}

function cellValue(row: (string | number)[], colIndex: number) {
  const value = row[colIndex]
  if (value == null || value === '') return '—'
  return String(value)
}
</script>
