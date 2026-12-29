import type { Locale } from '@/app/locale'

export type LocalizedText = Partial<Record<Locale, string>>

export type Capability = 'product' | 'ai' | 'engineering'

/** Work app filter: one discipline or everything. */
export type WorkFilter = 'all' | Capability

/** Where the work actually stopped. Shown as a precise label, never inflated. */
export type Stage = 'live' | 'prototype' | 'prd' | 'concept' | 'method'

export interface Decision {
  id: string
  /** The question the team had to answer. */
  question: LocalizedText
  /** What was chosen. */
  choice: LocalizedText
  /** Why — one or two short reasons. */
  rationale: LocalizedText[]
  /** What the choice cost. Every real decision has one. */
  tradeoff: LocalizedText
  status: 'goal' | 'tested' | 'open'
}

export interface FlowStep {
  label: LocalizedText
  note?: LocalizedText
}

export interface Artifact {
  label: LocalizedText
  kind: 'prototype' | 'demo' | 'document' | 'video' | 'schematic'
  status: 'inline' | 'pending'
  note?: LocalizedText
}

export interface Project {
  id: string
  index: string
  title: LocalizedText
  /** Optional two-line display split at a natural phrase boundary. */
  titleLines?: LocalizedText[]
  shortTitle: LocalizedText
  /** One line that frames the product, not the technology. */
  tagline: LocalizedText
  category: LocalizedText
  role: LocalizedText
  period?: LocalizedText
  /** Only set when the site has a real answer; an unknown team is hidden, never guessed. */
  team?: LocalizedText
  stage: Stage
  stageLabel: LocalizedText
  statusNote: LocalizedText
  capabilities: Capability[]
  summary: LocalizedText
  /** The one calibrated answer the Work pane leads with. */
  verdict: LocalizedText

  problem: {
    body: LocalizedText[]
    users?: { label: LocalizedText; body: LocalizedText }[]
    constraints?: LocalizedText[]
  }

  decisions: Decision[]

  solution: {
    body: LocalizedText[]
    flow: FlowStep[]
    capabilities?: { label: LocalizedText; note: LocalizedText }[]
  }

  engineering: LocalizedText[]

  artifacts: Artifact[]
  outcomes: { kind: 'target' | 'open' | 'result'; text: LocalizedText }[]
  reflection: LocalizedText

  /** Which in-page artifact to render on the detail page. */
  artifact: 'anti-fraud' | 'comic' | 'workflow' | 'evidence' | 'none'
  featured: boolean
}
