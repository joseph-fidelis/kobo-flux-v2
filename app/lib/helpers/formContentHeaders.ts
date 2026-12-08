/**
 * Builds upload/template column headers from a form's XLSForm content.
 *
 * Kobo's data export has no header row when a form has no submissions yet, so
 * this mirrors the export's main sheet instead, matching buildKoboLabelExportPayload
 * (labels in the default language, `/` group separator, no group hierarchy in
 * labels, media URL columns, select_multiple as "both"):
 *
 *  - metadata (start, end, deviceid…) and calculate fields → their name
 *  - geopoint → label, then `_<label>_latitude|longitude|altitude|precision`
 *  - image/audio/video/file → label, then `<label>_URL`
 *  - select_multiple → label, then `<label>/<choice label>` per choice
 *  - xpath headers are bare question names, like the `_xml` export with
 *    hierarchy_in_labels off (groups don't prefix them)
 *  - repeat groups are skipped (Kobo exports them to separate sheets, which
 *    this uploader doesn't support)
 *
 * Checked against a real label + xml export of a grouped form: identical apart
 * from system columns that only exist once there are submissions (meta/rootUuid).
 */

interface SurveyRow {
  type?: string
  name?: string
  $autoname?: string
  label?: (string | null)[] | string
  select_from_list_name?: string
}

interface ChoiceRow {
  list_name?: string
  name?: string
  $autovalue?: string
  label?: (string | null)[] | string
}

export interface ContentHeaders {
  /** Headers as shown in a label export (what users type into the spreadsheet). */
  labelHeaders: string[]
  /** Matching xpath headers, same order and length. */
  xpathHeaders: string[]
}

const METADATA_TYPES = new Set([
  'start', 'end', 'today', 'deviceid', 'username', 'phonenumber', 'subscriberid', 'simserial',
])
const MEDIA_TYPES = new Set(['image', 'audio', 'video', 'file', 'background-audio'])
const SKIPPED_TYPES = new Set(['audit', 'end_group', 'end group'])
const GEOPOINT_PARTS = ['latitude', 'longitude', 'altitude', 'precision']

function normalizeType(type: string) {
  return type.trim().split(/\s+/)[0]!.toLowerCase()
}

function firstLabel(label: SurveyRow['label']): string | undefined {
  const value = Array.isArray(label) ? label[0] : label
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

export function buildHeadersFromContent(content: unknown): ContentHeaders {
  const labelHeaders: string[] = []
  const xpathHeaders: string[] = []
  const add = (label: string, xpath: string) => {
    labelHeaders.push(label)
    xpathHeaders.push(xpath)
  }

  const record = (content ?? {}) as { survey?: unknown, choices?: unknown }
  const survey = Array.isArray(record.survey) ? (record.survey as SurveyRow[]) : []
  const choices = Array.isArray(record.choices) ? (record.choices as ChoiceRow[]) : []

  const choicesByList = new Map<string, ChoiceRow[]>()
  for (const choice of choices) {
    if (!choice.list_name) continue
    const list = choicesByList.get(choice.list_name) ?? []
    list.push(choice)
    choicesByList.set(choice.list_name, list)
  }

  let repeatDepth = 0

  for (const row of survey) {
    const rawType = row.type?.trim()
    if (!rawType) continue
    const type = normalizeType(rawType)
    const name = row.$autoname ?? row.name ?? ''

    if (type === 'begin_repeat' || rawType === 'begin repeat') {
      repeatDepth += 1
      continue
    }
    if (type === 'end_repeat' || rawType === 'end repeat') {
      repeatDepth = Math.max(0, repeatDepth - 1)
      continue
    }
    if (type === 'begin_group' || rawType === 'begin group') continue
    if (SKIPPED_TYPES.has(type) || repeatDepth > 0 || !name) continue

    const xpath = name
    const label = METADATA_TYPES.has(type) ? name : (firstLabel(row.label) ?? name)

    add(label, xpath)

    if (type === 'geopoint') {
      for (const part of GEOPOINT_PARTS) add(`_${label}_${part}`, `_${name}_${part}`)
    }
    else if (MEDIA_TYPES.has(type)) {
      add(`${label}_URL`, `${xpath}_URL`)
    }
    else if (type === 'select_multiple') {
      const listName = row.select_from_list_name ?? rawType.split(/\s+/)[1]
      for (const choice of choicesByList.get(listName ?? '') ?? []) {
        const value = choice.$autovalue ?? choice.name
        if (!value) continue
        add(`${label}/${firstLabel(choice.label) ?? value}`, `${xpath}/${value}`)
      }
    }
  }

  return { labelHeaders, xpathHeaders }
}
