import type { Asset } from '~/lib/models/ProjectsLibrary'
import type { SubmissionRecord } from '~/lib/models/SurveyData'

/** Number of question columns shown in the submissions table. */
export const SUBMISSION_QUESTION_COLUMNS = 3

/** XLSForm row types that never hold an answer worth previewing. */
const NON_ANSWER_TYPES = new Set([
  'start', 'end', 'today', 'deviceid', 'username', 'phonenumber', 'simserial',
  'subscriberid', 'audit', 'note', 'calculate', 'hidden', 'start-geopoint',
  'begin_group', 'end_group', 'begin_repeat', 'end_repeat',
  'begin group', 'end group', 'begin repeat', 'end repeat',
  'begin_score', 'end_score', 'begin_rank', 'end_rank', 'begin_kobomatrix', 'end_kobomatrix',
])

/** Keys Kobo adds to every submission that are not answers. */
const META_KEY = /^(_|formhub\/|meta\/|__version__$|start$|end$|today$|deviceid$)/

export interface SubmissionColumn {
  key: string
  label: string
}

interface SurveyRow {
  type?: string
  name?: string
  $autoname?: string
  label?: string[] | string
}

function surveyRows(form: Asset | null): SurveyRow[] {
  const content = form?.content as { survey?: unknown } | undefined
  return Array.isArray(content?.survey) ? (content.survey as SurveyRow[]) : []
}

function rowLabel(row: SurveyRow, fallback: string) {
  const label = Array.isArray(row.label) ? row.label[0] : row.label
  return label?.trim() || fallback
}

/** Find the submission key for a question; grouped questions are stored as `group/name`. */
function findKey(keys: string[], name: string) {
  return keys.find(key => key === name || key.endsWith(`/${name}`))
}

export function useSubmissionColumns(
  form: Ref<Asset | null>,
  submissions: Ref<SubmissionRecord[]>,
) {
  const columns = computed<SubmissionColumn[]>(() => {
    const keys = [...new Set(submissions.value.flatMap(Object.keys))]
    if (keys.length === 0) return []

    const fromSurvey: SubmissionColumn[] = []
    for (const row of surveyRows(form.value)) {
      if (!row.type || NON_ANSWER_TYPES.has(row.type)) continue
      const name = row.$autoname ?? row.name
      if (!name) continue
      const key = findKey(keys, name)
      if (!key || fromSurvey.some(col => col.key === key)) continue
      fromSurvey.push({ key, label: rowLabel(row, name) })
      if (fromSurvey.length === SUBMISSION_QUESTION_COLUMNS) break
    }
    if (fromSurvey.length > 0) return fromSurvey

    // No usable form content: fall back to the raw answer keys.
    return keys
      .filter(key => !META_KEY.test(key))
      .slice(0, SUBMISSION_QUESTION_COLUMNS)
      .map(key => ({ key, label: key.split('/').pop() ?? key }))
  })

  function formatAnswer(submission: SubmissionRecord, key: string): string {
    const value = submission[key]
    if (value == null || value === '') return '—'
    if (Array.isArray(value)) return `${value.length} ${value.length === 1 ? 'entry' : 'entries'}`
    if (typeof value === 'object') return JSON.stringify(value)
    return String(value)
  }

  return { columns, formatAnswer }
}
