<script setup lang="ts">
import { ChevronDown, Download, Loader2 } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export type ExportFormat = 'json' | 'xml' | 'xlsx'

const props = defineProps<{
  /** Format currently downloading, if any. */
  downloading?: string | null
  label?: string
}>()

const emit = defineEmits<{ select: [format: ExportFormat] }>()

const formats: { value: ExportFormat, label: string, hint: string }[] = [
  { value: 'xlsx', label: 'Excel', hint: '.xlsx' },
  { value: 'json', label: 'JSON', hint: '.json' },
  { value: 'xml', label: 'XML', hint: '.xml' },
]
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button variant="outline" size="sm" :disabled="!!props.downloading">
        <Loader2 v-if="props.downloading" class="animate-spin" />
        <Download v-else />
        {{ props.downloading ? 'Downloading…' : (props.label ?? 'Export') }}
        <ChevronDown class="text-muted-foreground" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-44">
      <DropdownMenuLabel class="text-xs font-normal text-muted-foreground">
        Download as
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem
        v-for="format in formats"
        :key="format.value"
        @select="emit('select', format.value)"
      >
        {{ format.label }}
        <span class="ml-auto font-mono text-xs text-muted-foreground">{{ format.hint }}</span>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
