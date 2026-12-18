import { addDaysToDateString } from './timezone';

export interface QuizQuestionCandidate {
  id: string;
  subtest: string;
}

export interface QuizQuestionSelectionInput {
  totalQuestions: number;
  primarySubtests: string[];
  mistakeQuestionIds: string[];
  questions: QuizQuestionCandidate[];
  random?: () => number;
}

export interface MistakeReviewUpdate {
  stage: 1 | 3 | 7;
  nextReviewDate: string;
  mastered: boolean;
}

export function getNextMistakeReview(stage: number, today: string): MistakeReviewUpdate {
  if (stage === 1) {
    return { stage: 3, nextReviewDate: addDaysToDateString(today, 3), mastered: false };
  }
  if (stage === 3) {
    return { stage: 7, nextReviewDate: addDaysToDateString(today, 7), mastered: false };
  }
  return { stage: 7, nextReviewDate: today, mastered: true };
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export function selectQuizQuestionIds({
  totalQuestions,
  primarySubtests,
  mistakeQuestionIds,
  questions,
  random = Math.random,
}: QuizQuestionSelectionInput): string[] {
  if (!Number.isInteger(totalQuestions) || totalQuestions < 1) return [];

  const available = new Map(questions.map((question) => [question.id, question]));
  const primarySet = new Set(primarySubtests);
  const primaryPool = questions.filter((question) => primarySet.has(question.subtest));
  const effectivePrimaryPool = primaryPool.length > 0 ? primaryPool : questions;
  const primaryTarget = Math.min(totalQuestions, Math.round(totalQuestions * 0.7));
  const selected = shuffled(effectivePrimaryPool, random)
    .slice(0, primaryTarget)
    .map((question) => question.id);
  const selectedIds = new Set(selected);

  const dueMistakes = shuffled(
    mistakeQuestionIds.filter(
      (questionId) => available.has(questionId) && !selectedIds.has(questionId)
    ),
    random
  );
  for (const questionId of dueMistakes) {
    if (selected.length >= totalQuestions) break;
    selected.push(questionId);
    selectedIds.add(questionId);
  }

  const remaining = shuffled(
    questions.filter((question) => !selectedIds.has(question.id)),
    random
  );
  for (const question of remaining) {
    if (selected.length >= totalQuestions) break;
    selected.push(question.id);
    selectedIds.add(question.id);
  }

  return selected;
}

