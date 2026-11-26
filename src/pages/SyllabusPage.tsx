import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { syllabusRepository } from '@/repositories/syllabusRepository';
import type {
  SubjectId,
  SubjectMeta,
  SyllabusChangeTag,
  SyllabusTopic,
  TopicStatus,
} from '@/domain/types';
import type { SectionGroup } from '@/repositories/interfaces';
import {
  calculateStatusBreakdown,
  calculateTagBreakdown,
  getTopicSyllabusTag,
  isCoreSyllabusTopic,
  STATUS_CONFIG,
  STATUS_ORDER,
  SYLLABUS_TAG_CONFIG,
  SYLLABUS_TAG_ORDER,
} from '@/domain/progress';
import { calculateTopicProgressPercentage } from '@/domain/calculations';
import { useTopicProgressStore } from '@/stores/useTopicProgressStore';
import { SubjectTabs } from '@/components/syllabus/SubjectTabs';
import { SyllabusSearchBar } from '@/components/syllabus/SyllabusSearchBar';
import { ChapterAccordion } from '@/components/syllabus/ChapterAccordion';
import { TopicCard } from '@/components/syllabus/TopicCard';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { BookOpen, SearchX, Filter } from 'lucide-react';
import { cn } from '@/lib/utils';

type SyllabusTagFilter = 'all' | 'core' | SyllabusChangeTag;

export const SyllabusPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const subjectParam = searchParams.get('subject') as SubjectId | null;

  const [subjects, setSubjects] = useState<SubjectMeta[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<SubjectId>(() => {
    if (
      subjectParam &&
      ['math', 'physics', 'chemistry', 'english', 'cse'].includes(subjectParam)
    ) {
      return subjectParam;
    }
    return 'math';
  });
  const [sections, setSections] = useState<SectionGroup[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<SyllabusTopic[]>([]);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<
    'all' | TopicStatus
  >('all');
  const [selectedTagFilter, setSelectedTagFilter] =
    useState<SyllabusTagFilter>('all');
  const [includeRemovedInProgress, setIncludeRemovedInProgress] =
    useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  // Sync state if URL search param changes externally
  useEffect(() => {
    if (
      subjectParam &&
      ['math', 'physics', 'chemistry', 'english', 'cse'].includes(
        subjectParam,
      ) &&
      subjectParam !== selectedSubjectId
    ) {
      setSelectedSubjectId(subjectParam);
    }
  }, [subjectParam, selectedSubjectId]);

  const handleSelectSubject = (id: SubjectId) => {
    setSelectedSubjectId(id);
    setSearchParams({ subject: id });
  };

  const loadProgress = useTopicProgressStore((state) => state.loadProgress);
  const progressMap = useTopicProgressStore((state) => state.progressMap);

  // Load subject metadata & topic progress on mount
  useEffect(() => {
    syllabusRepository.getSubjects().then((data) => {
      setSubjects(data);
    });
    loadProgress();
  }, [loadProgress]);

  // Load sections and topics when selected subject changes
  useEffect(() => {
    setLoading(true);
    syllabusRepository.getSectionsBySubject(selectedSubjectId).then((data) => {
      setSections(data);
      setLoading(false);
    });
  }, [selectedSubjectId]);

  // Handle search queries
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    syllabusRepository
      .searchTopics(searchQuery, selectedSubjectId)
      .then((results) => {
        setSearchResults(results);
      });
  }, [searchQuery, selectedSubjectId]);

  const currentSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId),
    [subjects, selectedSubjectId],
  );

  const totalSubjectTopics = useMemo(
    () => currentSubject?.totalTopics ?? 0,
    [currentSubject],
  );

  // Flatten all topics for current subject to compute breakdowns
  const currentSubjectTopics = useMemo(() => {
    return sections.flatMap((sec) => sec.chapters.flatMap((ch) => ch.topics));
  }, [sections]);

  const tagBreakdown = useMemo(() => {
    return calculateTagBreakdown(currentSubjectTopics);
  }, [currentSubjectTopics]);

  const progressTopics = useMemo(() => {
    return includeRemovedInProgress
      ? currentSubjectTopics
      : currentSubjectTopics.filter(isCoreSyllabusTopic);
  }, [currentSubjectTopics, includeRemovedInProgress]);

  const statusBreakdown = useMemo(() => {
    return calculateStatusBreakdown(progressTopics, progressMap);
  }, [progressTopics, progressMap]);

  const subjectPercentage = useMemo(() => {
    return calculateTopicProgressPercentage(
      progressTopics.length,
      progressTopics.map(
        (t) =>
          progressMap[t.id] ?? {
            topicId: t.id,
            status: 'not_started',
            updatedAt: '',
          },
      ),
    );
  }, [progressTopics, progressMap]);

  const matchesTopicFilters = useMemo(() => {
    return (topic: SyllabusTopic) => {
      const statusMatches =
        selectedStatusFilter === 'all' ||
        (progressMap[topic.id]?.status ?? 'not_started') ===
          selectedStatusFilter;
      if (!statusMatches) return false;

      if (selectedTagFilter === 'all') return true;
      if (selectedTagFilter === 'core') return isCoreSyllabusTopic(topic);
      return getTopicSyllabusTag(topic) === selectedTagFilter;
    };
  }, [selectedStatusFilter, selectedTagFilter, progressMap]);

  // Filter sections by status & syllabus tag
  const filteredSections = useMemo(() => {
    if (selectedStatusFilter === 'all' && selectedTagFilter === 'all') {
      return sections;
    }
    return sections
      .map((sec) => ({
        ...sec,
        chapters: sec.chapters
          .map((ch) => ({
            ...ch,
            topics: ch.topics.filter(matchesTopicFilters),
          }))
          .filter((ch) => ch.topics.length > 0),
      }))
      .filter((sec) => sec.chapters.length > 0);
  }, [sections, selectedStatusFilter, selectedTagFilter, matchesTopicFilters]);

  // Filter search results by status & syllabus tag
  const filteredSearchResults = useMemo(() => {
    if (selectedStatusFilter === 'all' && selectedTagFilter === 'all') {
      return searchResults;
    }
    return searchResults.filter(matchesTopicFilters);
  }, [searchResults, selectedStatusFilter, selectedTagFilter, matchesTopicFilters]);

  return (
    <div className='space-y-6 max-w-7xl mx-auto'>
      {/* Header */}
      <div className='flex flex-col gap-1.5'>
        <div className='flex items-center gap-2 text-primary font-medium text-sm'>
          <BookOpen className='h-4 w-4' />
          <span>DUET Admission Syllabus</span>
        </div>
        <h1 className='text-3xl font-extrabold tracking-tight'>
          Syllabus Explorer
        </h1>
        <p className='text-muted-foreground text-sm max-w-2xl'>
          Browse and track preparation mastery across all 5 subjects. Update
          status and take notes on individual topics.
        </p>
      </div>

      {/* Subject Tabs */}
      {subjects.length > 0 && (
        <SubjectTabs
          subjects={subjects}
          selectedSubjectId={selectedSubjectId}
          onSelectSubject={(id) => {
            handleSelectSubject(id);
            setSearchQuery('');
            setSelectedStatusFilter('all');
            setSelectedTagFilter('all');
          }}
        />
      )}

      {/* Search Bar & Filter Controls */}
      <div className='flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3'>
        <div className='max-w-md flex-1'>
          <SyllabusSearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            resultCount={searchQuery ? filteredSearchResults.length : undefined}
            totalCount={totalSubjectTopics}
          />
        </div>

        {/* Status Filter Pills */}
        <div className='flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 text-xs'>
          <button
            type='button'
            onClick={() => setSelectedStatusFilter('all')}
            className={cn(
              'px-2.5 py-1 rounded-full font-medium transition-colors border flex items-center gap-1.5 flex-shrink-0',
              selectedStatusFilter === 'all'
                ? 'bg-foreground text-background border-foreground font-semibold'
                : 'bg-muted/60 text-muted-foreground border-transparent hover:bg-muted',
            )}
          >
            <Filter className='h-3 w-3' />
            <span>All ({statusBreakdown.total})</span>
          </button>

          {STATUS_ORDER.map((statusKey) => {
            const config = STATUS_CONFIG[statusKey];
            const count = statusBreakdown[statusKey];
            const isSelected = selectedStatusFilter === statusKey;

            return (
              <button
                key={statusKey}
                type='button'
                onClick={() =>
                  setSelectedStatusFilter(isSelected ? 'all' : statusKey)
                }
                className={cn(
                  'px-2.5 py-1 rounded-full font-medium transition-colors border flex items-center gap-1.5 flex-shrink-0',
                  isSelected
                    ? cn(
                        config.badgeClass,
                        'font-semibold border-current shadow-sm',
                      )
                    : 'bg-muted/60 text-muted-foreground border-transparent hover:bg-muted',
                )}
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    config.dotColorClass,
                  )}
                />
                <span>{config.label}</span>
                <span className='opacity-80'>({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Syllabus Priority / Diff Tag Filter Pills */}
      <div className='flex flex-wrap items-center gap-1.5 text-xs'>
        <span className='text-muted-foreground font-medium mr-1'>
          Syllabus Priority:
        </span>
        <button
          type='button'
          onClick={() => setSelectedTagFilter('all')}
          className={cn(
            'px-2.5 py-1 rounded-full font-medium transition-colors border flex items-center gap-1.5',
            selectedTagFilter === 'all'
              ? 'bg-foreground text-background border-foreground font-semibold'
              : 'bg-muted/60 text-muted-foreground border-transparent hover:bg-muted',
          )}
        >
          <span>All Topics ({tagBreakdown.total})</span>
        </button>
        <button
          type='button'
          onClick={() =>
            setSelectedTagFilter(
              selectedTagFilter === 'core' ? 'all' : 'core',
            )
          }
          className={cn(
            'px-2.5 py-1 rounded-full font-medium transition-colors border flex items-center gap-1.5',
            selectedTagFilter === 'core'
              ? 'bg-primary text-primary-foreground border-primary font-semibold'
              : 'bg-muted/60 text-muted-foreground border-transparent hover:bg-muted',
          )}
        >
          <span>Core 25–26 ({tagBreakdown.core})</span>
        </button>

        {SYLLABUS_TAG_ORDER.map((tagKey) => {
          const config = SYLLABUS_TAG_CONFIG[tagKey];
          const count = tagBreakdown[tagKey];
          const isSelected = selectedTagFilter === tagKey;

          return (
            <button
              key={tagKey}
              type='button'
              onClick={() =>
                setSelectedTagFilter(isSelected ? 'all' : tagKey)
              }
              className={cn(
                'px-2.5 py-1 rounded-full font-medium transition-colors border flex items-center gap-1.5',
                isSelected
                  ? cn(config.badgeClass, 'font-semibold border-current shadow-sm')
                  : 'bg-muted/60 text-muted-foreground border-transparent hover:bg-muted',
              )}
            >
              <span
                className={cn('h-1.5 w-1.5 rounded-full', config.dotColorClass)}
              />
              <span>{config.label}</span>
              <span className='opacity-80'>({count})</span>
            </button>
          );
        })}
      </div>

      {/* Subject Description & Mastery Breakdown Card */}
      {currentSubject && !searchQuery && (
        <div className='p-4 sm:p-5 rounded-xl border bg-card/60 space-y-3.5'>
          <div className='flex flex-col md:flex-row md:items-center justify-between gap-3'>
            <div className='space-y-1'>
              <h2 className='font-semibold text-foreground text-base'>
                {currentSubject.name}{' '}
                {currentSubject.nameBn && (
                  <span className='text-muted-foreground font-normal'>
                    ({currentSubject.nameBn})
                  </span>
                )}
              </h2>
              <p className='text-xs text-muted-foreground'>
                {currentSubject.description}
              </p>
            </div>

            <div className='flex flex-col items-start md:items-end gap-1 flex-shrink-0'>
              <div className='flex items-baseline gap-2'>
                <span className='text-xs text-muted-foreground font-medium'>
                  Subject Completion:
                </span>
                <span className='text-xl font-bold text-foreground'>
                  {subjectPercentage}%
                </span>
              </div>
              {tagBreakdown.removed > 0 && (
                <button
                  type='button'
                  onClick={() =>
                    setIncludeRemovedInProgress((prev) => !prev)
                  }
                  className='text-[11px] text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors'
                >
                  {includeRemovedInProgress
                    ? 'Scope: Combined (24–25 + 25–26) · Switch to Core'
                    : 'Scope: Core (25–26) · Include 24–25 removed'}
                </button>
              )}
            </div>
          </div>

          <div className='space-y-2 pt-1 border-t'>
            <Progress value={subjectPercentage} className='h-2' />
            <div className='flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5'>
              <div className='flex flex-wrap items-center gap-2'>
                <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium border border-primary/20'>
                  <span className='h-1.5 w-1.5 rounded-full bg-primary' />
                  {statusBreakdown.strong} Strong
                </span>
                <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium border border-amber-500/20'>
                  <span className='h-1.5 w-1.5 rounded-full bg-amber-500' />
                  {statusBreakdown.practicing} Practicing
                </span>
                <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium border border-blue-500/20'>
                  <span className='h-1.5 w-1.5 rounded-full bg-blue-500' />
                  {statusBreakdown.learning} Learning
                </span>
                <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 font-medium border border-rose-500/20'>
                  <span className='h-1.5 w-1.5 rounded-full bg-rose-500' />
                  {statusBreakdown.needs_revision} Needs Revision
                </span>
                <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium border'>
                  <span className='h-1.5 w-1.5 rounded-full bg-zinc-400' />
                  {statusBreakdown.not_started} Not Started
                </span>
              </div>
              <span className='text-xs text-muted-foreground font-medium'>
                {progressTopics.length}{' '}
                {includeRemovedInProgress ? 'Total Topics' : 'Core Topics'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      {loading ? (
        <div className='py-16 text-center text-muted-foreground text-sm'>
          Loading syllabus...
        </div>
      ) : searchQuery.trim() ? (
        /* Search Results View */
        <div className='space-y-4'>
          <div className='flex items-center justify-between'>
            <h3 className='text-sm font-semibold text-foreground'>
              Search Results ({filteredSearchResults.length})
            </h3>
            <Button
              variant='ghost'
              size='sm'
              onClick={() => setSearchQuery('')}
              className='text-xs h-7'
            >
              Clear search
            </Button>
          </div>

          {filteredSearchResults.length === 0 ? (
            <div className='py-12 px-4 text-center rounded-xl border border-dashed bg-card/40 space-y-3'>
              <SearchX className='h-8 w-8 text-muted-foreground mx-auto' />
              <div className='space-y-1'>
                <p className='font-medium text-sm text-foreground'>
                  No matching topics found
                </p>
                <p className='text-xs text-muted-foreground'>
                  No topics in {currentSubject?.name} match &ldquo;{searchQuery}
                  &rdquo;
                  {selectedStatusFilter !== 'all'
                    ? ` with status "${STATUS_CONFIG[selectedStatusFilter].label}"`
                    : ''}
                  .
                </p>
              </div>
              <Button
                variant='outline'
                size='sm'
                onClick={() => {
                  setSearchQuery('');
                  setSelectedStatusFilter('all');
                  setSelectedTagFilter('all');
                }}
                className='text-xs'
              >
                Reset Filters
              </Button>
            </div>
          ) : (
            <div
              className={cn(
                'grid gap-2.5',
                filteredSearchResults.length === 1
                  ? 'grid-cols-1'
                  : 'grid-cols-1 lg:grid-cols-2',
              )}
            >
              {filteredSearchResults.map((topic) => (
                <TopicCard key={topic.id} topic={topic} />
              ))}
            </div>
          )}
        </div>
      ) : (selectedStatusFilter !== 'all' || selectedTagFilter !== 'all') &&
        filteredSections.length === 0 ? (
        /* Empty Filter View */
        <div className='py-12 px-4 text-center rounded-xl border border-dashed bg-card/40 space-y-3'>
          <Filter className='h-8 w-8 text-muted-foreground mx-auto' />
          <div className='space-y-1'>
            <p className='font-medium text-sm text-foreground'>
              {selectedStatusFilter !== 'all'
                ? `No topics with status “${STATUS_CONFIG[selectedStatusFilter].label}”`
                : 'No matching topics for selected priority filter'}
            </p>
            <p className='text-xs text-muted-foreground'>
              Try clearing or adjusting your active filters in{' '}
              {currentSubject?.name}.
            </p>
          </div>
          <Button
            variant='outline'
            size='sm'
            onClick={() => {
              setSelectedStatusFilter('all');
              setSelectedTagFilter('all');
            }}
            className='text-xs'
          >
            Show All Topics
          </Button>
        </div>
      ) : (
        /* Default Hierarchy View */
        <ChapterAccordion sections={filteredSections} />
      )}
    </div>
  );
};
