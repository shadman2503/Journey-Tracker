import { describe, it, expect } from 'vitest';
import {
  calculateChapterStudyTime,
  getTopStudiedChapters,
} from './chapterStudyTime';
import type { StudySession, SyllabusTopic } from './types';

const MOCK_TOPICS: SyllabusTopic[] = [
  { id: 'math-1', subjectId: 'math', section: 'Algebra', chapter: 'Complex Numbers', name: 'Topic 1', order: 1 },
  { id: 'math-2', subjectId: 'math', section: 'Algebra', chapter: 'Quadratic Equations', name: 'Topic 2', order: 2 },
  { id: 'math-3', subjectId: 'math', section: 'Geometry', chapter: 'Conics', name: 'Parabola', order: 3 },
  { id: 'math-4', subjectId: 'math', section: 'Geometry', chapter: 'Conics', name: 'Ellipse', order: 4 },
  { id: 'eng-1', subjectId: 'english', section: 'Grammar', chapter: 'Tense', name: 'Present Tense', order: 5 },
  { id: 'eng-2', subjectId: 'english', section: 'Grammar', chapter: 'Tense', name: 'Past Tense', order: 6 },
  { id: 'eng-3', subjectId: 'english', section: 'Vocabulary', chapter: 'Synonyms', name: 'Synonyms', order: 7 },
  { id: 'phy-1', subjectId: 'physics', section: 'Mechanics', chapter: 'Vectors', name: 'Vectors Basics', order: 8 },
  { id: 'chem-1', subjectId: 'chemistry', section: 'Physical', chapter: 'Atomic Structure', name: 'Atom Model', order: 9 },
  { id: 'cse-1', subjectId: 'cse', section: 'Programming', chapter: 'C Basics', name: 'Pointers', order: 10 },
];

describe('chapterStudyTime domain', () => {
  it('returns clean zeroed metrics when sessions list is empty', () => {
    const summary = calculateChapterStudyTime([], MOCK_TOPICS);

    expect(summary.overallTotalMinutes).toBe(0);
    expect(summary.formattedOverallDuration).toBe('0m');
    expect(summary.studiedChaptersCount).toBe(0);
    expect(summary.overallCoveragePercentage).toBe(0);
    expect(summary.topOverallChapters).toEqual([]);

    expect(summary.bySubject.math.totalMinutes).toBe(0);
    expect(summary.bySubject.math.studiedChaptersCount).toBe(0);
    expect(summary.bySubject.math.topChapter).toBeUndefined();
    expect(summary.bySubject.math.chapters.length).toBe(3); // Complex Numbers, Quadratic Equations, Conics
  });

  it('aggregates sessions by chapter accurately across topics', () => {
    const sessions: StudySession[] = [
      // 2 sessions on Conics (different topics: math-3 and math-4)
      {
        id: 1,
        date: '2026-10-01',
        subjectId: 'math',
        topicId: 'math-3',
        durationMinutes: 45,
        questionsSolved: 20,
        correctAnswers: 16,
        createdAt: '2026-10-01T10:00:00Z',
      },
      {
        id: 2,
        date: '2026-10-05',
        subjectId: 'math',
        topicId: 'math-4',
        durationMinutes: 75,
        questionsSolved: 30,
        correctAnswers: 24,
        createdAt: '2026-10-05T10:00:00Z',
      },
      // 1 session on Complex Numbers
      {
        id: 3,
        date: '2026-10-02',
        subjectId: 'math',
        topicId: 'math-1',
        durationMinutes: 60,
        questionsSolved: 10,
        correctAnswers: 8,
        createdAt: '2026-10-02T10:00:00Z',
      },
      // 1 session on English Tense
      {
        id: 4,
        date: '2026-10-03',
        subjectId: 'english',
        topicId: 'eng-1',
        durationMinutes: 30,
        questionsSolved: 25,
        correctAnswers: 25,
        createdAt: '2026-10-03T10:00:00Z',
      },
    ];

    const summary = calculateChapterStudyTime(sessions, MOCK_TOPICS);

    // Overall metrics
    expect(summary.overallTotalMinutes).toBe(210); // 45 + 75 + 60 + 30
    expect(summary.formattedOverallDuration).toBe('3h 30m');
    expect(summary.studiedChaptersCount).toBe(2 + 1); // Conics, Complex Numbers, Tense

    // Math subject
    const math = summary.bySubject.math;
    expect(math.totalMinutes).toBe(180); // 45 + 75 + 60
    expect(math.formattedDuration).toBe('3h');
    expect(math.studiedChaptersCount).toBe(2);
    expect(math.totalChapters).toBe(3);
    expect(math.coveragePercentage).toBe(67); // 2 / 3 = 66.67% -> 67%
    expect(math.topChapter?.chapter).toBe('Conics');
    expect(math.topChapter?.totalMinutes).toBe(120);

    // Conics chapter detailed check
    const conics = math.chapters.find((ch) => ch.chapter === 'Conics')!;
    expect(conics).toBeDefined();
    expect(conics.totalMinutes).toBe(120);
    expect(conics.formattedDuration).toBe('2h');
    expect(conics.sessionCount).toBe(2);
    expect(conics.questionsSolved).toBe(50);
    expect(conics.correctAnswers).toBe(40);
    expect(conics.accuracy).toBe(80);
    expect(conics.percentageOfSubjectTime).toBe(66.7); // 120 / 180 = 66.67%
    expect(conics.percentageOfOverallTime).toBe(57.1); // 120 / 210 = 57.14%
    expect(conics.topicCount).toBe(2);
    expect(conics.studiedTopicCount).toBe(2);
    expect(conics.lastStudiedAt).toBe('2026-10-05');

    // English subject
    const english = summary.bySubject.english;
    expect(english.totalMinutes).toBe(30);
    expect(english.studiedChaptersCount).toBe(1);
    expect(english.totalChapters).toBe(2); // Tense, Synonyms
    expect(english.coveragePercentage).toBe(50);
    expect(english.topChapter?.chapter).toBe('Tense');
  });

  it('sanitizes negative durations and handles unknown topic IDs gracefully', () => {
    const sessions: StudySession[] = [
      {
        id: 1,
        date: '2026-10-01',
        subjectId: 'math',
        topicId: 'math-1',
        durationMinutes: -20, // should become 0
        questionsSolved: -5,
        correctAnswers: -2,
        createdAt: '2026-10-01T10:00:00Z',
      },
      {
        id: 2,
        date: '2026-10-02',
        subjectId: 'math',
        topicId: 'non-existent-topic',
        durationMinutes: 90,
        questionsSolved: 10,
        correctAnswers: 10,
        createdAt: '2026-10-02T10:00:00Z',
      },
    ];

    const summary = calculateChapterStudyTime(sessions, MOCK_TOPICS);
    expect(summary.overallTotalMinutes).toBe(0);
    expect(summary.bySubject.math.totalMinutes).toBe(0);
  });

  it('works with real SYLLABUS_TOPICS dataset', () => {
    const summary = calculateChapterStudyTime([]);
    expect(summary.totalChaptersCount).toBeGreaterThan(50);
    expect(summary.bySubject.math.totalChapters).toBe(36);
    expect(summary.bySubject.physics.totalChapters).toBe(36);
    expect(summary.bySubject.chemistry.totalChapters).toBe(29);
    expect(summary.bySubject.english.totalChapters).toBe(11);
    expect(summary.bySubject.cse.totalChapters).toBe(13);
  });

  it('getTopStudiedChapters returns ordered chapters and respects limit and subject filter', () => {
    const sessions: StudySession[] = [
      { id: 1, date: '2026-10-01', subjectId: 'math', topicId: 'math-1', durationMinutes: 100, questionsSolved: 10, correctAnswers: 8, createdAt: '' },
      { id: 2, date: '2026-10-02', subjectId: 'math', topicId: 'math-2', durationMinutes: 200, questionsSolved: 10, correctAnswers: 8, createdAt: '' },
      { id: 3, date: '2026-10-03', subjectId: 'english', topicId: 'eng-1', durationMinutes: 150, questionsSolved: 10, correctAnswers: 8, createdAt: '' },
      { id: 4, date: '2026-10-04', subjectId: 'physics', topicId: 'phy-1', durationMinutes: 300, questionsSolved: 10, correctAnswers: 8, createdAt: '' },
    ];

    const summary = calculateChapterStudyTime(sessions, MOCK_TOPICS);

    const topOverall = getTopStudiedChapters(summary, 2);
    expect(topOverall.length).toBe(2);
    expect(topOverall[0].chapter).toBe('Vectors'); // 300m
    expect(topOverall[1].chapter).toBe('Quadratic Equations'); // 200m

    const topMath = getTopStudiedChapters(summary, 5, 'math');
    expect(topMath.length).toBe(2);
    expect(topMath[0].chapter).toBe('Quadratic Equations'); // 200m
    expect(topMath[1].chapter).toBe('Complex Numbers'); // 100m
  });
});
