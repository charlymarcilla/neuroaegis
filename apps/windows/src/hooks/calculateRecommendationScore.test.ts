import { describe, it, expect } from 'vitest';
import { calculateRecommendationScore } from './useSmartRoutines';

const baseRoutine: any = {
  id: 'r1',
  category: 'calming',
  recommendedStressMin: 0,
  recommendedStressMax: 100,
  stressResponse: 'reduce',
  effectivenessScore: 50,
  completionCount: 5,
  lastCompletedAt: Date.now() - (25 * 60 * 60 * 1000), // >24h
  stressBeforeAvg: 50,
  stressAfterAvg: 40,
};

const baseEffectiveness = {
  routineId: 'r1',
  effectiveness: 50,
  sampleSize: 5,
  avgStressReduction: 10,
  lastUpdated: Date.now()
};

const mockReading = { bpm: 70, movementIntensity: 0.1 } as any;

describe('calculateRecommendationScore (unit)', () => {
  it('asigna prioridad high para scores >= 70', () => {
    const routine = { ...baseRoutine };
    // efectividad > 80 para que se agregue la razón "Muy efectiva"
    const eff = { ...baseEffectiveness, effectiveness: 81 };
    const score = calculateRecommendationScore(routine, 50, eff, mockReading);
    expect(score.priority).toBe('high');
    expect(score.confidence).toBeGreaterThanOrEqual(70);
    expect(score.reason).toContain('Muy efectiva');
  });

  it('asigna prioridad medium para scores entre 40 y 69', () => {
    const routine = { ...baseRoutine };
    const eff = { ...baseEffectiveness, effectiveness: 50 };
    // Usar stress bajo para evitar la bonificación "calming" (+20)
    const score = calculateRecommendationScore(routine, 10, eff, mockReading);
    expect(score.priority).toBe('medium');
    expect(score.confidence).toBeGreaterThanOrEqual(40);
    expect(score.confidence).toBeLessThan(70);
  });

  it('asigna prioridad low para scores < 40', () => {
    const routine = { ...baseRoutine, recommendedStressMin: 0, recommendedStressMax: 10, lastCompletedAt: Date.now() - (30 * 60 * 1000) };
    const eff = { ...baseEffectiveness, effectiveness: 10 };
    const score = calculateRecommendationScore(routine, 50, eff, mockReading);
    expect(score.priority).toBe('low');
  });

  it('favorece rutinas físicas si movementIntensity es bajo', () => {
    const routine = { ...baseRoutine, category: 'physical' };
    const eff = { ...baseEffectiveness, effectiveness: 50 };
    const lowMovement = { ...mockReading, movementIntensity: 0.1 };
    const highMovement = { ...mockReading, movementIntensity: 0.8 };

    const lowMovementScore = calculateRecommendationScore(routine, 30, eff, lowMovement);
    const highMovementScore = calculateRecommendationScore(routine, 30, eff, highMovement);

    expect(lowMovementScore.confidence).toBeGreaterThan(highMovementScore.confidence);
  });
});
