import { describe, expect, it } from 'vitest';
import {
  getNextMistakeReview,
  selectQuizQuestionIds,
  type QuizQuestionCandidate,
} from '../src/lib/quiz';

const questions: QuizQuestionCandidate[] = [
  { id: 'pu-1', subtest: 'Penalaran Umum' },
  { id: 'pu-2', subtest: 'Penalaran Umum' },
  { id: 'pu-3', subtest: 'Penalaran Umum' },
  { id: 'pu-4', subtest: 'Penalaran Umum' },
  { id: 'pu-5', subtest: 'Penalaran Umum' },
  { id: 'pu-6', subtest: 'Penalaran Umum' },
  { id: 'pu-7', subtest: 'Penalaran Umum' },
  { id: 'pku-1', subtest: 'Pengetahuan Kuantitatif' },
  { id: 'pku-2', subtest: 'Pengetahuan Kuantitatif' },
  { id: 'pku-3', subtest: 'Pengetahuan Kuantitatif' },
  { id: 'pku-4', subtest: 'Pengetahuan Kuantitatif' },
  { id: 'pku-5', subtest: 'Pengetahuan Kuantitatif' },
  { id: 'pmm-1', subtest: 'Penalaran Matematika' },
];

describe('Pemilihan soal kuis', () => {
  it('menjadwalkan pengulangan benar setelah 1, 3, lalu 7 hari', () => {
    expect(getNextMistakeReview(1, '2027-01-04')).toEqual({
      stage: 3,
      nextReviewDate: '2027-01-07',
      mastered: false,
    });
    expect(getNextMistakeReview(3, '2027-01-04')).toEqual({
      stage: 7,
      nextReviewDate: '2027-01-11',
      mastered: false,
    });
    expect(getNextMistakeReview(7, '2027-01-04')).toEqual({
      stage: 7,
      nextReviewDate: '2027-01-04',
      mastered: true,
    });
  });

  it('mengutamakan topik yang dipelajari dan mengambil sisanya dari kesalahan lama', () => {
    const ids = selectQuizQuestionIds({
      totalQuestions: 10,
      primarySubtests: ['Penalaran Umum'],
      mistakeQuestionIds: ['pku-1', 'pku-2', 'pku-3'],
      questions,
      random: () => 0,
    });

    expect(ids).toHaveLength(10);
    expect(new Set(ids).size).toBe(10);
    expect(ids.slice(0, 7).every((id) => id.startsWith('pu-'))).toBe(true);
    expect(new Set(ids.slice(7, 10))).toEqual(new Set(['pku-1', 'pku-2', 'pku-3']));
  });

  it('mengisi semua soal tanpa mengulang ketika topik atau kesalahan lama tidak cukup', () => {
    const ids = selectQuizQuestionIds({
      totalQuestions: 5,
      primarySubtests: ['Tidak ada di bank'],
      mistakeQuestionIds: [],
      questions,
      random: () => 0,
    });

    expect(ids).toHaveLength(5);
    expect(new Set(ids).size).toBe(5);
  });

  it('mengembalikan soal yang tersedia jika jumlah bank belum mencapai target', () => {
    const ids = selectQuizQuestionIds({
      totalQuestions: 10,
      primarySubtests: [],
      mistakeQuestionIds: [],
      questions: questions.slice(0, 3),
      random: () => 0,
    });

    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
  });
});
