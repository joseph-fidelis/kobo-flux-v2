<script setup lang="ts">
import { AlertCircle, RotateCw } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'

defineProps<{ message: string, retryable?: boolean }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <div
    role="alert"
    class="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
  >
    <AlertCircle class="mt-0.5 size-4 shrink-0" />
    <p class="flex-1 leading-relaxed">{{ message }}</p>
    <Button
      v-if="retryable"
      variant="outline"
      size="sm"
      class="-my-1 shrink-0"
      @click="$emit('retry')"
    >
      <RotateCw />
      Retry
    </Button>
  </div>
</template>
