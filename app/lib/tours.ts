/**
 * Spotlight tours, one per page. Each step highlights the element marked
 * `data-tour="<target>"`; steps whose element isn't on screen are skipped.
 */
export interface TourStep {
  /** `data-tour` id of the element to highlight; omit for a centered step. */
  target?: string
  title: string
  body: string
}

export interface TourDefinition {
  /**
   * Nuxt route name the tour belongs to (`forms-uid` for pages/forms/[uid]),
   * so dynamic pages share one tour. It auto-starts on the first visit.
   */
  routeName: string
  /**
   * `data-tour` id that must be on screen before the tour starts,
   * so tours over fetched data wait for it to load.
   */
  readyTarget?: string
  /** Max ms to wait for readyTarget (default 8s). Raise it for slow loads. */
  readyTimeout?: number
  steps: TourStep[]
}

export const tours = {
  dashboard: {
    routeName: 'index',
    readyTarget: 'kpis',
    steps: [
      {
        title: 'Welcome to KoboFlux',
        body: 'A faster way to browse your KoboToolbox forms, review submissions and bulk-upload data. Here’s a quick 30-second tour.',
      },
      {
        target: 'nav-dashboard',
        title: 'Dashboard',
        body: 'Your home base: totals across every form, plus the forms you changed most recently.',
      },
      {
        target: 'kpis',
        title: 'Numbers at a glance',
        body: 'Total forms, how many are deployed, submissions collected and active collectors.',
      },
      {
        target: 'recent-forms',
        title: 'Recent forms',
        body: 'Click any row to open that form’s details, collection links and exports.',
      },
      {
        target: 'nav-forms',
        title: 'All your forms',
        body: 'Every form on your account, with search and quick actions. It has its own short tour the first time you open it.',
      },
      {
        target: 'nav-settings',
        title: 'Kobo connection',
        body: 'Switch tokens or servers (Global or EU) at any time. Your token stays in a secure HttpOnly cookie on this browser.',
      },
      {
        target: 'user-menu',
        title: 'Your account',
        body: 'See your team, switch between light and dark mode, and replay the tour for any page from here.',
      },
    ],
  },
  forms: {
    routeName: 'forms',
    readyTarget: 'forms-first-row',
    steps: [
      {
        title: 'Your forms',
        body: 'Every form and survey on your Kobo account lives here. Here’s what you can do with them.',
      },
      {
        target: 'forms-search',
        title: 'Find a form fast',
        body: 'Filter by form name or owner as you type. Clear the box to see everything again.',
      },
      {
        target: 'forms-first-row',
        title: 'Open a form',
        body: 'Click a form’s name to see its details, deployment info, collection links and exports.',
      },
      {
        target: 'forms-status',
        title: 'Deployment status',
        body: 'Deployed forms are live and collecting data. Drafts haven’t been published yet, and archived forms no longer accept submissions.',
      },
      {
        target: 'forms-submissions',
        title: 'Submissions so far',
        body: 'How many responses Kobo has received for each form.',
      },
      {
        target: 'forms-actions',
        title: 'Quick actions',
        body: 'Use the ⋯ menu to jump straight to a form’s submissions, or upload rows from an Excel file into it.',
      },
    ],
  },
  formDetail: {
    routeName: 'forms-uid',
    readyTarget: 'form-overview',
    steps: [
      {
        title: 'Inside a form',
        body: 'Everything about a single form lives on this page. Here’s a quick look around.',
      },
      {
        target: 'form-header',
        title: 'Name and status',
        body: 'The form’s name and whether it’s deployed, still a draft, or archived.',
      },
      {
        target: 'form-overview',
        title: 'Overview',
        body: 'The form’s unique ID, owner, submission count and when it was created and last edited.',
      },
      {
        target: 'form-deployment',
        title: 'Deployment',
        body: 'Whether the form is accepting data, which version is live, and when it was last deployed.',
      },
      {
        target: 'form-links',
        title: 'Collection links',
        body: 'Share these web form links with data collectors. Each one opens in a new tab: online, offline, single-page or embeddable.',
      },
      {
        target: 'form-export',
        title: 'Export the form',
        body: 'Download the form itself as an Excel XLSForm, JSON or XML, for backups or to rebuild it elsewhere.',
      },
      {
        target: 'form-upload',
        title: 'Upload data',
        body: 'Add many submissions at once from a spreadsheet. The upload page has its own short tour.',
      },
      {
        target: 'form-submissions',
        title: 'View submissions',
        body: 'Browse the responses collected so far, with the first few answers right in the table, and export them.',
      },
    ],
  },
  formUpload: {
    routeName: 'forms-upload',
    readyTarget: 'upload-dropzone',
    // Expected headers come from a Kobo export job, which often takes 10–30s.
    readyTimeout: 60_000,
    steps: [
      {
        title: 'Upload submissions',
        body: 'Add many submissions at once from an Excel spreadsheet: one row per submission. Here’s how it works.',
      },
      {
        target: 'upload-template',
        title: 'Start from the template',
        body: 'Download an .xlsx that already has exactly the column headers this form expects. Fill in one row per submission.',
      },
      {
        target: 'upload-dropzone',
        title: 'Add your file',
        body: 'Drop your spreadsheet here or click to browse. It’s read in your browser and the headers are checked against the form straight away, so any mismatch is listed before anything is sent.',
      },
      {
        target: 'upload-button',
        title: 'Upload',
        body: 'Turns on once every header matches. Each row is sent as its own submission, and you’ll see progress, per-row results and a downloadable log.',
      },
    ],
  },
} satisfies Record<string, TourDefinition>

export type TourId = keyof typeof tours

export function tourForRoute(routeName: unknown): TourId | null {
  if (typeof routeName !== 'string') return null
  const entry = (Object.entries(tours) as [TourId, TourDefinition][])
    .find(([, tour]) => tour.routeName === routeName)
  return entry?.[0] ?? null
}
