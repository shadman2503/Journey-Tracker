import type { SubjectId, StudySession, SyllabusTopic } from './types';
import { SYLLABUS_TOPICS } from './syllabusData';
import { formatDuration, calculateAccuracy } from './studySession';

export interface ChapterStudyTime {
  chapter: string;
  section: string;
  subjectId: SubjectId;
  subjectName: string;
  totalMinutes: number;
  formattedDuration: string;
  percentageOfSubjectTime: number; // 0 - 100 (rounded to 1 decimal place)
  percentageOfOverallTime: number; // 0 - 100 (rounded to 1 decimal place)
  sessionCount: number;
  questionsSolved: number;
  correctAnswers: number;
  accuracy: number; // 0 - 100 (rounded to 1 decimal place)
  topicCount: number;
  studiedTopicCount: number;
  lastStudiedAt?: string;
}

export interface SubjectChapterBreakdown {
  subjectId: SubjectId;
  subjectName: string;
  totalMinutes: number;
  formattedDuration: string;
  totalChapters: number;
  studiedChaptersCount: number;
  coveragePercentage: number; // 0 - 100
  topChapter?: ChapterStudyTime;
  chapters: ChapterStudyTime[];
}

export interface ChapterAnalyticsSummary {
  overallTotalMinutes: number;
  formattedOverallDuration: string;
  totalChaptersCount: number;
  studiedChaptersCount: number;
  overallCoveragePercentage: number;
  topOverallChapters: ChapterStudyTime[];
  bySubject: Record<SubjectId, SubjectChapterBreakdown>;
}

export const SUBJECT_DISPLAY_NAMES: Record<SubjectId, string> = {
  math: 'Mathematics',
  physics: 'Physics',
  chemistry: 'Chemistry',
  english: 'English',
  cse: 'Computer Science & Engineering',
};

export const ALL_SUBJECTS: SubjectId[] = ['math', 'physics', 'chemistry', 'english', 'cse'];

/**
 * Calculates aggregated study time analytics broken down by syllabus chapter and subject.
 */
export function calculateChapterStudyTime(
  sessions: StudySession[] = [],
  topics: SyllabusTopic[] = SYLLABUS_TOPICS
): ChapterAnalyticsSummary {
  // 1. Build map of topicId -> SyllabusTopic
  const topicMap = new Map<string, SyllabusTopic>();
  for (const topic of topics) {
    topicMap.set(topic.id, topic);
  }

  // 2. Discover distinct chapters per subject in syllabus order
  interface ChapterMeta {
    chapter: string;
    section: string;
    subjectId: SubjectId;
    topicIds: Set<string>;
    firstOrder: number;
  }

  const subjectChaptersMap = new Map<SubjectId, Map<string, ChapterMeta>>();
  for (const subjectId of ALL_SUBJECTS) {
    subjectChaptersMap.set(subjectId, new Map());
  }

  for (const topic of topics) {
    const chaptersForSubject = subjectChaptersMap.get(topic.subjectId);
    if (!chaptersForSubject) continue;

    if (!chaptersForSubject.has(topic.chapter)) {
      chaptersForSubject.set(topic.chapter, {
        chapter: topic.chapter,
        section: topic.section,
        subjectId: topic.subjectId,
        topicIds: new Set([topic.id]),
        firstOrder: topic.order,
      });
    } else {
      chaptersForSubject.get(topic.chapter)!.topicIds.add(topic.id);
    }
  }

  // 3. Accumulate session metrics by subject and chapter
  interface ChapterStats {
    totalMinutes: number;
    sessionCount: number;
    questionsSolved: number;
    correctAnswers: number;
    studiedTopics: Set<string>;
    lastStudiedAt?: string;
  }

  const sessionStats = new Map<string, ChapterStats>();
  const makeKey = (subjectId: SubjectId, chapter: string) => `${subjectId}:::${chapter}`;

  for (const session of sessions) {
    const duration = Math.max(0, session.durationMinutes || 0);
    const questions = Math.max(0, session.questionsSolved || 0);
    const correct = Math.max(0, session.correctAnswers || 0);

    const topic = topicMap.get(session.topicId);
    if (!topic) continue;

    const key = makeKey(topic.subjectId, topic.chapter);
    let stats = sessionStats.get(key);
    if (!stats) {
      stats = {
        totalMinutes: 0,
        sessionCount: 0,
        questionsSolved: 0,
        correctAnswers: 0,
        studiedTopics: new Set(),
      };
      sessionStats.set(key, stats);
    }

    stats.totalMinutes += duration;
    stats.sessionCount += 1;
    stats.questionsSolved += questions;
    stats.correctAnswers += correct;
    stats.studiedTopics.add(session.topicId);

    if (session.date) {
      if (!stats.lastStudiedAt || session.date > stats.lastStudiedAt) {
        stats.lastStudiedAt = session.date;
      }
    }
  }

  // 4. Calculate overall and subject-level totals first
  let overallTotalMinutes = 0;
  const subjectTotalMinutes: Record<SubjectId, number> = {
    math: 0,
    physics: 0,
    chemistry: 0,
    english: 0,
    cse: 0,
  };

  for (const subjectId of ALL_SUBJECTS) {
    const chaptersMap = subjectChaptersMap.get(subjectId)!;
    for (const [chapter] of chaptersMap) {
      const stats = sessionStats.get(makeKey(subjectId, chapter));
      const mins = stats ? stats.totalMinutes : 0;
      subjectTotalMinutes[subjectId] += mins;
      overallTotalMinutes += mins;
    }
  }

  // 5. Build ChapterStudyTime structures
  const bySubjectResult: Partial<Record<SubjectId, SubjectChapterBreakdown>> = {};
  const allStudiedChapters: ChapterStudyTime[] = [];
  let totalChaptersCount = 0;
  let studiedChaptersCount = 0;

  for (const subjectId of ALL_SUBJECTS) {
    const chaptersMap = subjectChaptersMap.get(subjectId)!;
    const subjectMinutes = subjectTotalMinutes[subjectId];
    const chapterItems: ChapterStudyTime[] = [];

    for (const [chapter, meta] of chaptersMap) {
      totalChaptersCount += 1;
      const key = makeKey(subjectId, chapter);
      const stats = sessionStats.get(key);

      const totalMins = stats ? stats.totalMinutes : 0;
      const count = stats ? stats.sessionCount : 0;
      const qSolved = stats ? stats.questionsSolved : 0;
      const cAnswers = stats ? stats.correctAnswers : 0;
      const studiedTopicCount = stats ? stats.studiedTopics.size : 0;
      const lastStudiedAt = stats?.lastStudiedAt;

      if (totalMins > 0) {
        studiedChaptersCount += 1;
      }

      const percentageOfSubject =
        subjectMinutes > 0 ? Math.round((totalMins / subjectMinutes) * 1000) / 10 : 0;
      const percentageOfOverall =
        overallTotalMinutes > 0
          ? Math.round((totalMins / overallTotalMinutes) * 1000) / 10
          : 0;

      const item: ChapterStudyTime = {
        chapter,
        section: meta.section,
        subjectId,
        subjectName: SUBJECT_DISPLAY_NAMES[subjectId],
        totalMinutes: totalMins,
        formattedDuration: formatDuration(totalMins),
        percentageOfSubjectTime: percentageOfSubject,
        percentageOfOverallTime: percentageOfOverall,
        sessionCount: count,
        questionsSolved: qSolved,
        correctAnswers: cAnswers,
        accuracy: calculateAccuracy(cAnswers, qSolved),
        topicCount: meta.topicIds.size,
        studiedTopicCount,
        lastStudiedAt,
      };

      chapterItems.push(item);
      if (totalMins > 0) {
        allStudiedChapters.push(item);
      }
    }

    // Sort chapters by totalMinutes descending; tiebreak by syllabus order
    chapterItems.sort((a, b) => {
      if (b.totalMinutes !== a.totalMinutes) {
        return b.totalMinutes - a.totalMinutes;
      }
      const orderA = chaptersMap.get(a.chapter)?.firstOrder ?? 0;
      const orderB = chaptersMap.get(b.chapter)?.firstOrder ?? 0;
      return orderA - orderB;
    });

    const topChapter = chapterItems.find((ch) => ch.totalMinutes > 0);
    const studiedCount = chapterItems.filter((ch) => ch.totalMinutes > 0).length;
    const totalCount = chapterItems.length;
    const coverage =
      totalCount > 0 ? Math.round((studiedCount / totalCount) * 100) : 0;

    bySubjectResult[subjectId] = {
      subjectId,
      subjectName: SUBJECT_DISPLAY_NAMES[subjectId],
      totalMinutes: subjectMinutes,
      formattedDuration: formatDuration(subjectMinutes),
      totalChapters: totalCount,
      studiedChaptersCount: studiedCount,
      coveragePercentage: coverage,
      topChapter,
      chapters: chapterItems,
    };
  }

  // Sort overall studied chapters descending
  allStudiedChapters.sort((a, b) => b.totalMinutes - a.totalMinutes);

  const overallCoverage =
    totalChaptersCount > 0
      ? Math.round((studiedChaptersCount / totalChaptersCount) * 100)
      : 0;

  return {
    overallTotalMinutes,
    formattedOverallDuration: formatDuration(overallTotalMinutes),
    totalChaptersCount,
    studiedChaptersCount,
    overallCoveragePercentage: overallCoverage,
    topOverallChapters: allStudiedChapters.slice(0, 10),
    bySubject: bySubjectResult as Record<SubjectId, SubjectChapterBreakdown>,
  };
}

/**
 * Returns the top N most studied chapters across all subjects or a specific subject.
 */
export function getTopStudiedChapters(
  summary: ChapterAnalyticsSummary,
  limit: number = 5,
  subjectId?: SubjectId
): ChapterStudyTime[] {
  if (subjectId) {
    const subjectData = summary.bySubject[subjectId];
    if (!subjectData) return [];
    return subjectData.chapters.filter((ch) => ch.totalMinutes > 0).slice(0, limit);
  }
  return summary.topOverallChapters.slice(0, limit);
}
