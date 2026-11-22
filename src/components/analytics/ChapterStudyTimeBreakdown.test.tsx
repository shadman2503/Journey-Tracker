import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ChapterStudyTimeBreakdown } from './ChapterStudyTimeBreakdown';
import { calculateChapterStudyTime } from '@/domain/chapterStudyTime';
import type { SyllabusTopic, StudySession } from '@/domain/types';

const MOCK_TOPICS: SyllabusTopic[] = [
  { id: 'math-1', subjectId: 'math', section: 'Algebra', chapter: 'Complex Numbers', name: 'Topic 1', order: 1 },
  { id: 'math-2', subjectId: 'math', section: 'Algebra', chapter: 'Quadratic Equations', name: 'Topic 2', order: 2 },
  { id: 'eng-1', subjectId: 'english', section: 'Grammar', chapter: 'Tense', name: 'Present Tense', order: 3 },
  { id: 'phy-1', subjectId: 'physics', section: 'Mechanics', chapter: 'Vectors', name: 'Vectors Basics', order: 4 },
  { id: 'chem-1', subjectId: 'chemistry', section: 'Physical', chapter: 'Atomic Structure', name: 'Atom Model', order: 5 },
  { id: 'cse-1', subjectId: 'cse', section: 'Programming', chapter: 'C Basics', name: 'Pointers', order: 6 },
];

describe('ChapterStudyTimeBreakdown', () => {
  it('renders empty state when there are no study sessions recorded', () => {
    const emptySummary = calculateChapterStudyTime([], MOCK_TOPICS);
    const onRecordSession = vi.fn();

    render(
      <ChapterStudyTimeBreakdown
        summary={emptySummary}
        onRecordSession={onRecordSession}
      />
    );

    expect(screen.getByTestId('chapter-study-time-empty')).toBeInTheDocument();
    expect(screen.getByText('No Chapter Study Time Logged Yet')).toBeInTheDocument();

    const emptyCta = screen.getByTestId('empty-record-session-cta');
    fireEvent.click(emptyCta);
    expect(onRecordSession).toHaveBeenCalledTimes(1);
  });

  it('renders metrics and comparative chapter bars when study sessions exist', () => {
    const sessions: StudySession[] = [
      {
        id: 1,
        date: '2026-10-01',
        subjectId: 'math',
        topicId: 'math-1',
        durationMinutes: 120,
        questionsSolved: 30,
        correctAnswers: 25,
        createdAt: '2026-10-01T10:00:00Z',
      },
      {
        id: 2,
        date: '2026-10-02',
        subjectId: 'math',
        topicId: 'math-2',
        durationMinutes: 60,
        questionsSolved: 15,
        correctAnswers: 12,
        createdAt: '2026-10-02T10:00:00Z',
      },
    ];

    const summary = calculateChapterStudyTime(sessions, MOCK_TOPICS);

    render(<ChapterStudyTimeBreakdown summary={summary} />);

    // Metric cards
    expect(screen.getByTestId('metric-total-time')).toHaveTextContent('3h');
    expect(screen.getByTestId('metric-top-chapter')).toHaveTextContent('Complex Numbers');
    expect(screen.getByTestId('metric-chapters-coverage')).toHaveTextContent('2 / 6');

    // Chapter items that have been studied
    expect(screen.getByTestId('chapter-item-complex-numbers')).toBeInTheDocument();
    expect(screen.getByTestId('chapter-item-quadratic-equations')).toBeInTheDocument();

    // Chapters that are NOT yet studied must NOT be shown
    expect(screen.queryByTestId('chapter-item-tense')).not.toBeInTheDocument();
    expect(screen.queryByTestId('chapter-item-vectors')).not.toBeInTheDocument();
    expect(screen.queryByTestId('chapter-item-atomic-structure')).not.toBeInTheDocument();
    expect(screen.queryByTestId('chapter-item-c-basics')).not.toBeInTheDocument();
  });

  it('toggles collapse/expand using the dropdown button in the header', () => {
    const sessions: StudySession[] = [
      {
        id: 1,
        date: '2026-10-01',
        subjectId: 'math',
        topicId: 'math-1',
        durationMinutes: 120,
        questionsSolved: 30,
        correctAnswers: 25,
        createdAt: '2026-10-01T10:00:00Z',
      },
    ];

    const summary = calculateChapterStudyTime(sessions, MOCK_TOPICS);

    render(<ChapterStudyTimeBreakdown summary={summary} />);

    const toggleBtn = screen.getByTestId('chapter-dropdown-toggle-button');
    expect(toggleBtn).toHaveTextContent('Collapse');
    expect(screen.getByTestId('chapters-list')).toBeInTheDocument();

    // Click collapse
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveTextContent('Expand');
    expect(screen.queryByTestId('chapters-list')).not.toBeInTheDocument();
    expect(screen.getByTestId('chapter-collapsed-summary')).toBeInTheDocument();

    // Click expand CTA in collapsed banner
    const expandCta = screen.getByTestId('chapter-expand-cta');
    fireEvent.click(expandCta);
    expect(screen.getByTestId('chapters-list')).toBeInTheDocument();
    expect(toggleBtn).toHaveTextContent('Collapse');
  });

  it('filters chapters using the subject dropdown button', () => {
    const sessions: StudySession[] = [
      {
        id: 1,
        date: '2026-10-01',
        subjectId: 'math',
        topicId: 'math-1',
        durationMinutes: 90,
        questionsSolved: 20,
        correctAnswers: 18,
        createdAt: '2026-10-01T10:00:00Z',
      },
      {
        id: 2,
        date: '2026-10-02',
        subjectId: 'english',
        topicId: 'eng-1',
        durationMinutes: 45,
        questionsSolved: 10,
        correctAnswers: 9,
        createdAt: '2026-10-02T10:00:00Z',
      },
    ];

    const summary = calculateChapterStudyTime(sessions, MOCK_TOPICS);

    render(<ChapterStudyTimeBreakdown summary={summary} />);

    const dropdown = screen.getByTestId('chapter-subject-dropdown-button');
    expect(dropdown).toHaveValue('all');

    // Change to english via dropdown
    fireEvent.change(dropdown, { target: { value: 'english' } });
    expect(screen.getByTestId('metric-total-time')).toHaveTextContent('45m');
    expect(screen.getByTestId('chapter-item-tense')).toBeInTheDocument();
    expect(screen.queryByTestId('chapter-item-complex-numbers')).not.toBeInTheDocument();
  });

  it('filters chapters and updates metrics when a subject tab is selected', () => {
    const sessions: StudySession[] = [
      {
        id: 1,
        date: '2026-10-01',
        subjectId: 'math',
        topicId: 'math-1',
        durationMinutes: 90,
        questionsSolved: 20,
        correctAnswers: 18,
        createdAt: '2026-10-01T10:00:00Z',
      },
      {
        id: 2,
        date: '2026-10-02',
        subjectId: 'english',
        topicId: 'eng-1',
        durationMinutes: 45,
        questionsSolved: 10,
        correctAnswers: 9,
        createdAt: '2026-10-02T10:00:00Z',
      },
    ];

    const summary = calculateChapterStudyTime(sessions, MOCK_TOPICS);

    render(<ChapterStudyTimeBreakdown summary={summary} />);

    // Filter to English
    fireEvent.click(screen.getByTestId('subject-filter-english'));

    expect(screen.getByTestId('metric-total-time')).toHaveTextContent('45m');
    expect(screen.getByTestId('metric-top-chapter')).toHaveTextContent('Tense');
    expect(screen.getByTestId('chapter-item-tense')).toBeInTheDocument();
    expect(screen.queryByTestId('chapter-item-complex-numbers')).not.toBeInTheDocument();

    // Filter to Physics (which has 0 sessions)
    fireEvent.click(screen.getByTestId('subject-filter-physics'));
    expect(screen.getByTestId('chapter-study-time-empty')).toBeInTheDocument();
    expect(screen.getByText('No Study Sessions Logged for Physics')).toBeInTheDocument();
  });

  it('filters chapters using the search input', () => {
    const sessions: StudySession[] = [
      {
        id: 1,
        date: '2026-10-01',
        subjectId: 'math',
        topicId: 'math-1',
        durationMinutes: 60,
        questionsSolved: 10,
        correctAnswers: 8,
        createdAt: '2026-10-01T10:00:00Z',
      },
      {
        id: 2,
        date: '2026-10-02',
        subjectId: 'math',
        topicId: 'math-2',
        durationMinutes: 40,
        questionsSolved: 10,
        correctAnswers: 8,
        createdAt: '2026-10-02T10:00:00Z',
      },
    ];

    const summary = calculateChapterStudyTime(sessions, MOCK_TOPICS);

    render(<ChapterStudyTimeBreakdown summary={summary} />);

    const searchInput = screen.getByTestId('chapter-search-input');
    fireEvent.change(searchInput, { target: { value: 'Quadratic' } });

    expect(screen.getByTestId('chapter-item-quadratic-equations')).toBeInTheDocument();
    expect(screen.queryByTestId('chapter-item-complex-numbers')).not.toBeInTheDocument();
  });

  it('toggles sort order between time and alphabetical', () => {
    const sessions: StudySession[] = [
      {
        id: 1,
        date: '2026-10-01',
        subjectId: 'math',
        topicId: 'math-1',
        durationMinutes: 50,
        questionsSolved: 10,
        correctAnswers: 8,
        createdAt: '2026-10-01T10:00:00Z',
      },
      {
        id: 2,
        date: '2026-10-02',
        subjectId: 'math',
        topicId: 'math-2',
        durationMinutes: 100,
        questionsSolved: 10,
        correctAnswers: 8,
        createdAt: '2026-10-02T10:00:00Z',
      },
    ];

    const summary = calculateChapterStudyTime(sessions, MOCK_TOPICS);

    render(<ChapterStudyTimeBreakdown summary={summary} />);

    const sortButton = screen.getByTestId('chapter-sort-toggle');
    expect(sortButton).toHaveTextContent('Highest Time');

    fireEvent.click(sortButton);
    expect(sortButton).toHaveTextContent('Alphabetical');
  });
});
