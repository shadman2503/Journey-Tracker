import type {
  SyllabusChangeTag,
  SyllabusTopic,
  TopicProgress,
  TopicStatus,
} from './types';

export interface SyllabusTagConfig {
  label: string;
  shortLabel: string;
  priorityLabel: string;
  description: string;
  badgeClass: string;
  dotColorClass: string;
}

export const SYLLABUS_TAG_ORDER: SyllabusChangeTag[] = [
  'added',
  'unchanged',
  'removed',
];

export const SYLLABUS_TAG_CONFIG: Record<SyllabusChangeTag, SyllabusTagConfig> = {
  added: {
    label: 'Added (25–26)',
    shortLabel: 'Added · 25–26',
    priorityLabel: 'High Priority · New',
    description: 'Newly added in the 2025–2026 syllabus',
    badgeClass:
      'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    dotColorClass: 'bg-emerald-500',
  },
  unchanged: {
    label: 'Unchanged',
    shortLabel: 'Unchanged',
    priorityLabel: 'Core · High Priority',
    description: 'Present in both 2024–2025 and 2025–2026 syllabi',
    badgeClass:
      'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 border-sky-200 dark:border-sky-800',
    dotColorClass: 'bg-sky-500',
  },
  removed: {
    label: 'Removed (24–25)',
    shortLabel: 'Removed · 24–25',
    priorityLabel: 'Low Priority · Dropped',
    description: 'Present in 2024–2025, removed in 2025–2026',
    badgeClass:
      'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    dotColorClass: 'bg-rose-500',
  },
};

export function getTopicSyllabusTag(topic: SyllabusTopic): SyllabusChangeTag {
  return topic.syllabusTag ?? 'unchanged';
}

export function isCoreSyllabusTopic(topic: SyllabusTopic): boolean {
  return getTopicSyllabusTag(topic) !== 'removed';
}

export interface TagBreakdown {
  added: number;
  unchanged: number;
  removed: number;
  core: number;
  total: number;
}

export function calculateTagBreakdown(topics: SyllabusTopic[]): TagBreakdown {
  const counts: TagBreakdown = {
    added: 0,
    unchanged: 0,
    removed: 0,
    core: 0,
    total: topics.length,
  };

  for (const topic of topics) {
    const tag = getTopicSyllabusTag(topic);
    counts[tag] += 1;
    if (tag !== 'removed') {
      counts.core += 1;
    }
  }

  return counts;
}

export interface StatusConfig {
  label: string;
  labelBn: string;
  description: string;
  colorClass: string;
  badgeClass: string;
  dotColorClass: string;
  borderClass: string;
}

export const STATUS_ORDER: TopicStatus[] = [
  'not_started',
  'learning',
  'practicing',
  'strong',
  'needs_revision',
];

export const STATUS_CONFIG: Record<TopicStatus, StatusConfig> = {
  not_started: {
    label: 'Not Started',
    labelBn: 'শুরু হয়নি',
    description: 'Yet to begin studying this topic',
    colorClass: 'text-slate-600 dark:text-slate-400',
    badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    dotColorClass: 'bg-slate-400',
    borderClass: 'border-slate-200 dark:border-slate-800',
  },
  learning: {
    label: 'Learning',
    labelBn: 'শিখছি',
    description: 'Currently studying the fundamentals and theory',
    colorClass: 'text-blue-600 dark:text-blue-400',
    badgeClass: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    dotColorClass: 'bg-blue-500',
    borderClass: 'border-blue-200 dark:border-blue-800',
  },
  practicing: {
    label: 'Practicing',
    labelBn: 'অনুশীলন করছি',
    description: 'Solving practice problems and past exam questions',
    colorClass: 'text-amber-600 dark:text-amber-400',
    badgeClass: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    dotColorClass: 'bg-amber-500',
    borderClass: 'border-amber-200 dark:border-amber-800',
  },
  strong: {
    label: 'Strong',
    labelBn: 'দক্ষ',
    description: 'High confidence, concepts thoroughly mastered',
    colorClass: 'text-primary',
    badgeClass: 'bg-primary/10 text-primary border-primary/20',
    dotColorClass: 'bg-primary',
    borderClass: 'border-primary/20',
  },
  needs_revision: {
    label: 'Needs Revision',
    labelBn: 'রিভিশন প্রয়োজন',
    description: 'Weak area or forgotten concepts requiring review',
    colorClass: 'text-rose-600 dark:text-rose-400',
    badgeClass: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    dotColorClass: 'bg-rose-500',
    borderClass: 'border-rose-200 dark:border-rose-800',
  },
};

export interface StatusBreakdown {
  not_started: number;
  learning: number;
  practicing: number;
  strong: number;
  needs_revision: number;
  total: number;
}

/**
 * Calculates counts for each status across the provided list of topics.
 */
export function calculateStatusBreakdown(
  topics: SyllabusTopic[],
  progressMap: Record<string, TopicProgress>,
): StatusBreakdown {
  const counts: StatusBreakdown = {
    not_started: 0,
    learning: 0,
    practicing: 0,
    strong: 0,
    needs_revision: 0,
    total: topics.length,
  };

  for (const topic of topics) {
    const status = progressMap[topic.id]?.status ?? 'not_started';
    if (status in counts) {
      counts[status] += 1;
    } else {
      counts.not_started += 1;
    }
  }

  return counts;
}

/**
 * Returns the next status in the cycle:
 * not_started -> learning -> practicing -> strong -> needs_revision -> not_started
 */
export function getNextStatus(current: TopicStatus): TopicStatus {
  const currentIndex = STATUS_ORDER.indexOf(current);
  if (currentIndex === -1 || currentIndex === STATUS_ORDER.length - 1) {
    return STATUS_ORDER[0];
  }
  return STATUS_ORDER[currentIndex + 1];
}
