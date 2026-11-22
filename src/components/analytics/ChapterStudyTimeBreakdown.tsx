import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  Clock,
  Award,
  Layers,
  BarChart3,
  Search,
  CheckCircle2,
  Plus,
  ArrowUpDown,
  ChevronDown,
} from 'lucide-react';
import type {
  ChapterAnalyticsSummary,
  ChapterStudyTime,
} from '@/domain/chapterStudyTime';
import { ALL_SUBJECTS, SUBJECT_DISPLAY_NAMES } from '@/domain/chapterStudyTime';
import type { SubjectId } from '@/domain/types';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatDuration } from '@/domain/studySession';

export interface ChapterStudyTimeBreakdownProps {
  summary: ChapterAnalyticsSummary;
  onRecordSession?: () => void;
  className?: string;
  defaultExpanded?: boolean;
}

const SUBJECT_COLORS: Record<
  SubjectId,
  {
    pillActive: string;
    pillInactive: string;
    bar: string;
    badgeBg: string;
    text: string;
  }
> = {
  math: {
    pillActive: 'bg-blue-600 text-white',
    pillInactive: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 hover:bg-blue-500/20',
    bar: 'bg-blue-500',
    badgeBg: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900',
    text: 'text-blue-600 dark:text-blue-400',
  },
  physics: {
    pillActive: 'bg-indigo-600 text-white',
    pillInactive: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20',
    bar: 'bg-indigo-500',
    badgeBg: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-900',
    text: 'text-indigo-600 dark:text-indigo-400',
  },
  chemistry: {
    pillActive: 'bg-amber-600 text-white',
    pillInactive: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20',
    bar: 'bg-amber-500',
    badgeBg: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900',
    text: 'text-amber-600 dark:text-amber-400',
  },
  english: {
    pillActive: 'bg-rose-600 text-white',
    pillInactive: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20',
    bar: 'bg-rose-500',
    badgeBg: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900',
    text: 'text-rose-600 dark:text-rose-400',
  },
  cse: {
    pillActive: 'bg-teal-600 text-white',
    pillInactive: 'bg-teal-500/10 text-teal-700 dark:text-teal-300 hover:bg-teal-500/20',
    bar: 'bg-teal-500',
    badgeBg: 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-900',
    text: 'text-teal-600 dark:text-teal-400',
  },
};

export const ChapterStudyTimeBreakdown: React.FC<ChapterStudyTimeBreakdownProps> = ({
  summary,
  onRecordSession,
  className,
  defaultExpanded = true,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [selectedSubject, setSelectedSubject] = useState<SubjectId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'time' | 'name'>('time');

  // Determine active dataset based on subject filter
  const currentChapters = useMemo(() => {
    let list: ChapterStudyTime[] = [];

    if (selectedSubject === 'all') {
      for (const subId of ALL_SUBJECTS) {
        list = list.concat(summary.bySubject[subId]?.chapters || []);
      }
    } else {
      list = summary.bySubject[selectedSubject]?.chapters || [];
    }

    // Only show chapters that have been studied
    list = list.filter((ch) => ch.totalMinutes > 0);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (ch) =>
          ch.chapter.toLowerCase().includes(q) ||
          ch.section.toLowerCase().includes(q) ||
          ch.subjectName.toLowerCase().includes(q)
      );
    }

    if (sortOrder === 'time') {
      list.sort((a, b) => b.totalMinutes - a.totalMinutes);
    } else {
      list.sort((a, b) => a.chapter.localeCompare(b.chapter));
    }

    return list;
  }, [summary, selectedSubject, searchQuery, sortOrder]);

  // Max minutes for relative comparison bar sizing
  const maxMinutesInView = useMemo(() => {
    const max = Math.max(0, ...currentChapters.map((c) => c.totalMinutes));
    return max > 0 ? max : 1;
  }, [currentChapters]);

  // Subject-specific or overall high-level stats
  const activeStats = useMemo(() => {
    if (selectedSubject === 'all') {
      return {
        totalMinutes: summary.overallTotalMinutes,
        formattedDuration: summary.formattedOverallDuration,
        totalChapters: summary.totalChaptersCount,
        studiedChapters: summary.studiedChaptersCount,
        coveragePercentage: summary.overallCoveragePercentage,
        topChapter: summary.topOverallChapters[0],
      };
    }
    const sub = summary.bySubject[selectedSubject];
    return {
      totalMinutes: sub?.totalMinutes || 0,
      formattedDuration: sub?.formattedDuration || '0m',
      totalChapters: sub?.totalChapters || 0,
      studiedChapters: sub?.studiedChaptersCount || 0,
      coveragePercentage: sub?.coveragePercentage || 0,
      topChapter: sub?.topChapter,
    };
  }, [summary, selectedSubject]);

  const hasAnyActivity = activeStats.totalMinutes > 0;

  return (
    <div
      data-testid="chapter-study-time-container"
      className={cn('rounded-xl border bg-card text-card-foreground p-6 shadow-sm space-y-6', className)}
    >
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <BarChart3 className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-semibold tracking-tight text-foreground">
              Chapter Study Time Analytics
            </h3>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Calculate and compare total time invested across chapters with subject-wise breakdowns.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {onRecordSession && (
            <Button
              size="sm"
              onClick={onRecordSession}
              className="flex items-center gap-1.5"
              data-testid="chapter-record-session-cta"
            >
              <Plus className="h-4 w-4" />
              <span>Record Study Session</span>
            </Button>
          )}

          {/* Dropdown Toggle Button for Chapter Study Time Analytics */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="flex items-center gap-1.5"
            data-testid="chapter-dropdown-toggle-button"
            aria-expanded={isExpanded}
            aria-label={isExpanded ? 'Collapse Chapter Study Time Analytics' : 'Expand Chapter Study Time Analytics'}
          >
            <span>{isExpanded ? 'Collapse' : 'Expand'}</span>
            <ChevronDown
              className={cn(
                'h-4 w-4 transition-transform duration-200',
                isExpanded && 'rotate-180'
              )}
            />
          </Button>
        </div>
      </div>

      {/* When Collapsed: Quick Summary Strip */}
      {!isExpanded ? (
        <div
          data-testid="chapter-collapsed-summary"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border bg-muted/20 text-xs"
        >
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="h-4 w-4 text-primary" />
            <span>
              Total Prep Time:{' '}
              <strong className="text-foreground font-semibold">
                {summary.formattedOverallDuration}
              </strong>
            </span>
            <span>•</span>
            <span>
              Coverage:{' '}
              <strong className="text-foreground font-semibold">
                {summary.studiedChaptersCount} of {summary.totalChaptersCount} chapters ({summary.overallCoveragePercentage}%)
              </strong>
            </span>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(true)}
            className="h-7 text-xs text-primary hover:text-primary/90 flex items-center gap-1 self-start sm:self-auto"
            data-testid="chapter-expand-cta"
          >
            <span>Show Full Chapter Breakdown</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </Button>
        </div>
      ) : (
        /* When Expanded: Full Chapter Study Time Breakdown UI */
        <>
          {/* Subject Filter Toolbar (Pills + Dropdown Select Button) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t">
            {/* Subject Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedSubject('all')}
                data-testid="subject-filter-all"
                className={cn(
                  'px-3 py-1.5 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5',
                  selectedSubject === 'all'
                    ? 'bg-foreground text-background shadow-xs'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                )}
              >
                <span>All Subjects</span>
                <span className="px-1.5 py-0.2 rounded-full bg-background/20 text-[10px]">
                  {summary.totalChaptersCount}
                </span>
              </button>

              {ALL_SUBJECTS.map((subId) => {
                const subBreakdown = summary.bySubject[subId];
                const isSelected = selectedSubject === subId;
                const styles = SUBJECT_COLORS[subId];

                return (
                  <button
                    key={subId}
                    type="button"
                    onClick={() => setSelectedSubject(subId)}
                    data-testid={`subject-filter-${subId}`}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5',
                      isSelected ? styles.pillActive : styles.pillInactive
                    )}
                  >
                    <span>{SUBJECT_DISPLAY_NAMES[subId]}</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/10 text-[10px]">
                      {subBreakdown?.studiedChaptersCount || 0}/{subBreakdown?.totalChapters || 0}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Subject Dropdown Button */}
            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
              <label htmlFor="chapter-subject-select" className="text-xs text-muted-foreground whitespace-nowrap">
                Subject:
              </label>
              <div className="relative">
                <select
                  id="chapter-subject-select"
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value as SubjectId | 'all')}
                  aria-label="Filter chapters by subject dropdown"
                  data-testid="chapter-subject-dropdown-button"
                  className="appearance-none rounded-lg border border-input bg-background pl-3 pr-8 py-1.5 text-xs font-medium text-foreground shadow-xs focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                >
                  <option value="all">All Subjects ({summary.totalChaptersCount})</option>
                  {ALL_SUBJECTS.map((subId) => (
                    <option key={subId} value={subId}>
                      {SUBJECT_DISPLAY_NAMES[subId]} ({summary.bySubject[subId]?.studiedChaptersCount || 0}/{summary.bySubject[subId]?.totalChapters || 0})
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Metric Spotlight Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-lg border bg-muted/20 p-4 space-y-1">
              <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
                <span>Total Study Time</span>
                <Clock className="h-4 w-4" />
              </div>
              <div className="text-2xl font-bold tracking-tight text-foreground" data-testid="metric-total-time">
                {activeStats.formattedDuration}
              </div>
              <p className="text-xs text-muted-foreground">
                {selectedSubject === 'all'
                  ? 'Across all syllabus chapters'
                  : `In ${SUBJECT_DISPLAY_NAMES[selectedSubject]}`}
              </p>
            </div>

            <div className="rounded-lg border bg-muted/20 p-4 space-y-1">
              <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
                <span>Chapters Studied</span>
                <Layers className="h-4 w-4" />
              </div>
              <div className="text-2xl font-bold tracking-tight text-foreground" data-testid="metric-chapters-coverage">
                {activeStats.studiedChapters} / {activeStats.totalChapters}
              </div>
              <div className="flex items-center gap-2 pt-0.5">
                <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-300"
                    style={{ width: `${activeStats.coveragePercentage}%` }}
                  />
                </div>
                <span className="text-xs font-medium text-muted-foreground">
                  {activeStats.coveragePercentage}%
                </span>
              </div>
            </div>

            <div className="rounded-lg border bg-muted/20 p-4 space-y-1">
              <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
                <span>Top Studied Chapter</span>
                <Award className="h-4 w-4 text-amber-500" />
              </div>
              <div
                className="text-base font-semibold truncate text-foreground"
                data-testid="metric-top-chapter"
                title={activeStats.topChapter ? activeStats.topChapter.chapter : 'None yet'}
              >
                {activeStats.topChapter ? activeStats.topChapter.chapter : 'No chapters studied yet'}
              </div>
              <p className="text-xs text-muted-foreground truncate">
                {activeStats.topChapter
                  ? `${activeStats.topChapter.formattedDuration} (${activeStats.topChapter.percentageOfSubjectTime}% of subject)`
                  : 'Log study sessions to see top chapters'}
              </p>
            </div>

            <div className="rounded-lg border bg-muted/20 p-4 space-y-1">
              <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
                <span>Avg Time / Studied Chapter</span>
                <BookOpen className="h-4 w-4" />
              </div>
              <div className="text-2xl font-bold tracking-tight text-foreground" data-testid="metric-avg-time">
                {activeStats.studiedChapters > 0
                  ? formatDuration(Math.round(activeStats.totalMinutes / activeStats.studiedChapters))
                  : '0m'}
              </div>
              <p className="text-xs text-muted-foreground">
                Across {activeStats.studiedChapters} active chapter{activeStats.studiedChapters === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          {/* Empty State when no sessions in active view */}
          {!hasAnyActivity ? (
            <div
              data-testid="chapter-study-time-empty"
              className="flex flex-col items-center justify-center p-8 rounded-xl border border-dashed bg-muted/10 text-center space-y-3"
            >
              <div className="p-3 rounded-full bg-muted text-muted-foreground">
                <Clock className="h-7 w-7" />
              </div>
              <div className="max-w-md space-y-1">
                <h4 className="text-base font-semibold text-foreground">
                  {selectedSubject === 'all'
                    ? 'No Chapter Study Time Logged Yet'
                    : `No Study Sessions Logged for ${SUBJECT_DISPLAY_NAMES[selectedSubject]}`}
                </h4>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Log your study sessions with their respective syllabus topics to see your time distribution,
                  chapter comparisons, and coverage percentages here.
                </p>
              </div>
              {onRecordSession && (
                <Button
                  size="sm"
                  onClick={onRecordSession}
                  variant="outline"
                  className="mt-2"
                  data-testid="empty-record-session-cta"
                >
                  <Plus className="h-4 w-4 mr-1.5" />
                  Log Your First Study Session
                </Button>
              )}
            </div>
          ) : (
            /* Content View with Visual Comparison Bars & Chapter Cards */
            <div className="space-y-4">
              {/* Sub-bar for search and sort */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search chapters or sections..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 rounded-lg border bg-background text-xs placeholder:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
                    data-testid="chapter-search-input"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Sort by:</span>
                  <button
                    type="button"
                    onClick={() => setSortOrder(sortOrder === 'time' ? 'name' : 'time')}
                    className="px-2.5 py-1.5 rounded-md border bg-muted/30 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors flex items-center gap-1.5"
                    data-testid="chapter-sort-toggle"
                  >
                    <ArrowUpDown className="h-3 w-3" />
                    <span>{sortOrder === 'time' ? 'Highest Time' : 'Alphabetical'}</span>
                  </button>
                </div>
              </div>

              {/* Chapter Comparative Breakdown List */}
              <div className="space-y-3" data-testid="chapters-list">
                {currentChapters.length === 0 ? (
                  <div className="p-6 text-center text-xs text-muted-foreground border rounded-lg">
                    {searchQuery.trim()
                      ? `No studied chapters matching "${searchQuery}"`
                      : 'No studied chapters to display'}
                  </div>
                ) : (
                  currentChapters.map((ch, idx) => {
                    const subStyles = SUBJECT_COLORS[ch.subjectId];
                    const widthPercent = Math.min(100, Math.max(0, (ch.totalMinutes / maxMinutesInView) * 100));
                    const isTop = idx === 0 && sortOrder === 'time';

                    return (
                      <div
                        key={`${ch.subjectId}-${ch.chapter}`}
                        data-testid={`chapter-item-${ch.chapter.replace(/\s+/g, '-').toLowerCase()}`}
                        className="rounded-lg border p-3.5 transition-all space-y-2 bg-card hover:border-primary/40"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            {isTop && (
                              <span
                                title="Most studied chapter"
                                className="inline-flex items-center justify-center p-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0"
                              >
                                <Award className="h-3.5 w-3.5" />
                              </span>
                            )}
                            <h4 className="text-sm font-semibold text-foreground truncate" title={ch.chapter}>
                              {ch.chapter}
                            </h4>
                            <span
                              className={cn(
                                'text-[10px] px-2 py-0.5 rounded-full border font-medium shrink-0',
                                subStyles.badgeBg
                              )}
                            >
                              {ch.section}
                            </span>
                            {selectedSubject === 'all' && (
                              <span className="text-[10px] text-muted-foreground hidden md:inline">
                                • {ch.subjectName}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 shrink-0 text-xs">
                            <div className="text-right">
                              <span className="font-bold text-foreground text-sm">
                                {ch.formattedDuration}
                              </span>
                              <span className="text-[11px] text-muted-foreground ml-1.5">
                                ({ch.percentageOfSubjectTime}% of subject)
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Comparative Proportional Bar */}
                        <div className="space-y-1">
                          <div className="h-2 w-full rounded-full bg-muted/60 overflow-hidden">
                            <div
                              className={cn('h-full rounded-full transition-all duration-300', subStyles.bar)}
                              style={{ width: `${Math.max(2, widthPercent)}%` }}
                              data-testid="chapter-progress-bar"
                            />
                          </div>
                        </div>

                        {/* Secondary Metrics Row */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-[11px] text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                            <span>{ch.sessionCount} session{ch.sessionCount === 1 ? '' : 's'}</span>
                          </div>
                          <div>
                            <span>Questions: </span>
                            <strong className="text-foreground font-medium">{ch.questionsSolved}</strong>
                          </div>
                          {ch.questionsSolved > 0 && (
                            <div>
                              <span>Accuracy: </span>
                              <strong className="text-foreground font-medium">{ch.accuracy}%</strong>
                            </div>
                          )}
                          <div>
                            <span>Topics covered: </span>
                            <strong className="text-foreground font-medium">
                              {ch.studiedTopicCount} / {ch.topicCount}
                            </strong>
                          </div>
                          {ch.lastStudiedAt && (
                            <div className="ml-auto text-[10px] text-muted-foreground">
                              Last studied: {ch.lastStudiedAt}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
