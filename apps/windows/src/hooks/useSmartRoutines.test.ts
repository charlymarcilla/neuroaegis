// Default mock for @neuro/data to be used in tests (will be overridden per-test when needed)
vi.mock('@neuro/data', () => ({
  database: {
    get: () => ({
      query: () => ({ fetch: async () => [], observe: () => ({ subscribe: () => {} }) }),
      find: async () => null,
    }),
    write: async (cb: any) => cb(),
  },
}));

import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useSmartRoutines, calculateRecommendationScore } from './useSmartRoutines';
import { BiometricReading } from '@neuro/core';
import { Routine, RoutineCategory, StressResponse } from '@neuro/data/models/Routine';
import { SmartRoutineRecommendation, RoutineEffectiveness } from './useSmartRoutines';
import { database } from '@neuro/data';

// Mock de WatermelonDB y otros módulos si es necesario
// Por ahora, nos enfocaremos en la lógica pura de useSmartRoutines

// Mock de una rutina para pruebas
const mockRoutine: Routine = {
  id: 'routine1',
  title: 'Respiración Profunda',
  // description: 'Técnica de relajación', // Removed: 'description' is not a valid property in Routine
  category: 'calming' as RoutineCategory,
  // duration: 10, // Removed: 'duration' is not a valid property in Routine
  icon: '🧘‍♀️',
  isActive: true,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  lastCompletedAt: Date.now() - (2 * 60 * 60 * 1000), // Hace 2 horas
  completionCount: 5,
  stressBeforeAvg: 30,
  stressAfterAvg: 10,
  effectivenessScore: 80,
  recommendedStressMin: 20,
  recommendedStressMax: 40,
  stressResponse: 'reduce' as StressResponse,
  prepareForDelete: vi.fn(),
  update: vi.fn(),
  as: vi.fn(),
  batch: vi.fn(),
  collection: {} as any,
  _raw: {} as any,
};

// Mock de una lectura biométrica
const mockBiometricReading: BiometricReading = {
  bpm: 70,
  movementIntensity: 0.1,
  timestamp: Date.now(),
};

// Mock de datos de efectividad
const mockRoutineEffectiveness: RoutineEffectiveness = {
  routineId: 'routine1',
  effectiveness: 80,
  sampleSize: 5,
  avgStressReduction: 20,
  lastUpdated: Date.now(),
};

describe('useSmartRoutines', () => {
  // For tests that need routines, override the module behavior per-test using spyOn

  it('debería inicializarse con recomendaciones si hay datos', async () => {
    // Mockear la base de datos para que retorne una rutina disponible
    vi.spyOn(database, 'get').mockImplementationOnce(() => ({
      query: () => ({ fetch: async () => [mockRoutine], observe: () => ({ subscribe: () => {} }) }),
      find: () => Promise.resolve(mockRoutine),
    } as any));

    // Usar un nivel de estrés dentro del rango recomendado para que haya recomendaciones
    const { result } = renderHook(() => useSmartRoutines(30, mockBiometricReading));

    // Esperar a que se complete la carga asíncrona
    // Nota: usamos un pequeño `setTimeout` para permitir que efectos asíncronos se resuelvan.
    // Los timers pueden ser frágiles en CI; prefiera `waitFor` o timers falsos (`vi.useFakeTimers()`)
    // cuando sea posible para pruebas más deterministas.
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.recommendations).toBeDefined();
    expect(result.current.recommendations.length).toBeGreaterThan(0);
    expect(result.current.recommendedRoutines.length).toBeGreaterThan(0);
  });

  describe('calculateRecommendationScore', () => {
    // Acceder a la función calculateRecommendationScore directamente para probarla
    // Esto requiere exportarla o hacer un mock del módulo para acceder a ella
    // Por simplicidad, asumiremos que podemos importarla directamente para la prueba
    // En un escenario real, se podría refactorizar para que sea una función pura exportada

    // Test 1: Efectividad histórica
    it('debería dar mayor confianza a rutinas con alta efectividad histórica', () => {
      // calculateRecommendationScore is imported at top
      const score = calculateRecommendationScore(
        mockRoutine,
        30, // currentStress
        { ...mockRoutineEffectiveness, effectiveness: 90 }, // Alta efectividad
        mockBiometricReading
      );
      expect(score.confidence).toBeGreaterThan(70); // Un valor esperado basado en el cálculo
      expect(score.reason).toContain('Muy efectiva');
    });

    it('debería dar menor confianza a rutinas con baja efectividad histórica', () => {
      const high = calculateRecommendationScore(
        mockRoutine,
        30,
        { ...mockRoutineEffectiveness, effectiveness: 90 },
        mockBiometricReading
      );
      const low = calculateRecommendationScore(
        mockRoutine,
        30,
        { ...mockRoutineEffectiveness, effectiveness: 20 },
        mockBiometricReading
      );
      expect(low.confidence).toBeLessThan(high.confidence);
      expect(low.reason).not.toContain('Muy efectiva');
    });

    // Test 2: Rango de estrés recomendado
    it('debería dar alta confianza si el estrés actual está en el rango recomendado', () => {
      // calculateRecommendationScore is imported at top
      const score = calculateRecommendationScore(
        { ...mockRoutine, recommendedStressMin: 20, recommendedStressMax: 40 },
        30, // currentStress dentro del rango
        mockRoutineEffectiveness,
        mockBiometricReading
      );
      expect(score.confidence).toBeGreaterThan(70);
      expect(score.reason).toContain('Perfecta para tu nivel actual');
    });

    it('debería dar menor confianza si el estrés actual está por debajo del rango recomendado', () => {
      // calculateRecommendationScore is imported at top
      const score = calculateRecommendationScore(
        { ...mockRoutine, recommendedStressMin: 20, recommendedStressMax: 40 },
        10, // currentStress por debajo del rango
        mockRoutineEffectiveness,
        mockBiometricReading
      );
      expect(score.confidence).toBeLessThan(70);
      expect(score.reason).toContain('Podría ayudar a mantener');
    });

    it('debería dar baja confianza si el estrés actual está por encima del rango recomendado', () => {
      // calculateRecommendationScore is imported at top
      const score = calculateRecommendationScore(
        { ...mockRoutine, recommendedStressMin: 20, recommendedStressMax: 40 },
        50, // currentStress por encima del rango
        mockRoutineEffectiveness,
        mockBiometricReading
      );
      expect(score.confidence).toBeLessThan(50);
      expect(score.reason).toContain('Demasiado intensa para ahora');
    });

    // Test 3: Categoría y respuesta al estrés
    it('debería favorecer rutinas calmantes con estrés alto', () => {
      // calculateRecommendationScore is imported at top
      const score = calculateRecommendationScore(
        { ...mockRoutine, category: 'calming' as RoutineCategory },
        30, // currentStress alto
        mockRoutineEffectiveness,
        mockBiometricReading
      );
      expect(score.confidence).toBeGreaterThan(70);
      expect(score.reason).toContain('Ayuda a reducir estrés');
    });

    it('debería desfavorecer rutinas cognitivas con estrés muy alto', () => {
      // calculateRecommendationScore is imported at top
      const score = calculateRecommendationScore(
        { ...mockRoutine, category: 'cognitive' as RoutineCategory },
        35, // currentStress muy alto
        mockRoutineEffectiveness,
        mockBiometricReading
      );
      expect(score.confidence).toBeLessThan(60);
      expect(score.reason).toContain('Requiere mucha concentración');
    });

    it('debería favorecer rutinas físicas si el movimiento es bajo', () => {
      const lowMovement = calculateRecommendationScore(
        { ...mockRoutine, category: 'physical' as RoutineCategory },
        10,
        mockRoutineEffectiveness,
        { ...mockBiometricReading, movementIntensity: 0.1 }
      );
      const highMovement = calculateRecommendationScore(
        { ...mockRoutine, category: 'physical' as RoutineCategory },
        10,
        mockRoutineEffectiveness,
        { ...mockBiometricReading, movementIntensity: 0.9 }
      );
      expect(lowMovement.confidence).toBeGreaterThan(highMovement.confidence);
      expect(lowMovement.reason).toContain('Actividad saludable');
    });

    it('debería desfavorecer rutinas energizantes con estrés alto', () => {
      // calculateRecommendationScore is imported at top
      const score = calculateRecommendationScore(
        { ...mockRoutine, category: 'energizing' as RoutineCategory },
        20, // currentStress alto
        mockRoutineEffectiveness,
        mockBiometricReading
      );
      expect(score.confidence).toBeLessThan(60);
      expect(score.reason).toContain('Podría aumentar tu estrés');
    });

    // Test 4: Temporalidad y frecuencia
    it('debería favorecer rutinas no completadas recientemente', () => {
      // calculateRecommendationScore is imported at top
      const score = calculateRecommendationScore(
        { ...mockRoutine, lastCompletedAt: Date.now() - (48 * 60 * 60 * 1000) }, // Hace 48 horas
        30,
        mockRoutineEffectiveness,
        mockBiometricReading
      );
      expect(score.confidence).toBeGreaterThan(70);
      expect(score.reason).toContain('No la has hecho hoy');
    });

    it('debería desfavorecer rutinas completadas muy recientemente', () => {
      const recent = calculateRecommendationScore(
        { ...mockRoutine, lastCompletedAt: Date.now() - (30 * 60 * 1000) },
        30,
        mockRoutineEffectiveness,
        mockBiometricReading
      );
      const older = calculateRecommendationScore(
        { ...mockRoutine, lastCompletedAt: Date.now() - (48 * 60 * 60 * 1000) },
        30,
        mockRoutineEffectiveness,
        mockBiometricReading
      );
      expect(recent.confidence).toBeLessThan(older.confidence);
      expect(recent.reason).toContain('La acabas de completar');
    });

    // Test 5: Asignación de prioridad
    it('debería asignar prioridad alta para scores >= 70', () => {
      const score = calculateRecommendationScore(
        { ...mockRoutine, effectivenessScore: 100, recommendedStressMin: 0, recommendedStressMax: 100, lastCompletedAt: 0 },
        50,
        { ...mockRoutineEffectiveness, effectiveness: 100 },
        mockBiometricReading
      );
      expect(score.priority).toBe('high');
    });

    it('debería asignar prioridad media para scores entre 40 y 69', () => {
      // Ajustamos `lastCompletedAt` para que caiga dentro del rango "reciente" (< 2h)
      const score = calculateRecommendationScore(
        { ...mockRoutine, effectivenessScore: 60, recommendedStressMin: 0, recommendedStressMax: 100, lastCompletedAt: Date.now() - (30 * 60 * 1000) },
        50,
        { ...mockRoutineEffectiveness, effectiveness: 60 },
        mockBiometricReading
      );
      expect(score.priority).toBe('medium');
    });

    it('debería asignar prioridad baja para scores < 40', () => {
      const score = calculateRecommendationScore(
        { ...mockRoutine, effectivenessScore: 10, recommendedStressMin: 80, recommendedStressMax: 90, lastCompletedAt: Date.now() - (30 * 60 * 1000) }, // Low score
        50,
        { ...mockRoutineEffectiveness, effectiveness: 10 },
        mockBiometricReading
      );
      expect(score.priority).toBe('low');
    });
  });

  describe('recordRoutineFeedback', () => {
    it('debería actualizar correctamente las estadísticas de la rutina', async () => {
      const mockRoutineToUpdate = {
        ...mockRoutine,
        id: 'routine-feedback-test',
        completionCount: 10,
        stressBeforeAvg: 50,
        stressAfterAvg: 20,
        effectivenessScore: 70,
        update: vi.fn(async (callback) => {
          const mutableRoutine = { ...mockRoutineToUpdate };
          callback(mutableRoutine);
          Object.assign(mockRoutineToUpdate, mutableRoutine); // Simular la actualización
        }),
      };

      // Mockear la base de datos para este test específico (proveer query + find).
      // Usamos mockImplementation (no "once") para que tanto la carga inicial
      // como la búsqueda posterior devuelvan el mismo objeto.
      vi.spyOn(database, 'get').mockImplementation(() => ({
        query: () => ({ fetch: async () => [mockRoutineToUpdate], observe: () => ({ subscribe: () => {} }) }),
        find: () => Promise.resolve(mockRoutineToUpdate),
      } as any));

      const { result } = renderHook(() => useSmartRoutines(mockBiometricReading.bpm, mockBiometricReading));

      const stressBefore = 60;
      const stressAfter = 30;
      const expectedStressReduction = stressBefore - stressAfter;

      await act(async () => {
        await result.current.recordRoutineFeedback(mockRoutineToUpdate.id, stressBefore, stressAfter);
      });

      expect(mockRoutineToUpdate.update).toHaveBeenCalled();
      expect(mockRoutineToUpdate.completionCount).toBe(11);
      expect(mockRoutineToUpdate.lastCompletedAt).toBeGreaterThan(Date.now() - 1000); // Completado recientemente

      // Verificar promedios de estrés
      const expectedStressBeforeAvg = (50 * 10 + 60) / 11;
      const expectedStressAfterAvg = (20 * 10 + 30) / 11;
      expect(mockRoutineToUpdate.stressBeforeAvg).toBeCloseTo(expectedStressBeforeAvg);
      expect(mockRoutineToUpdate.stressAfterAvg).toBeCloseTo(expectedStressAfterAvg);

      // Verificar score de efectividad
      const expectedEffectivenessScore = Math.min(100, Math.max(0, expectedStressReduction * 2 + 50));
      expect(mockRoutineToUpdate.effectivenessScore).toBeCloseTo(expectedEffectivenessScore);
    });

    it('debería manejar el primer registro de feedback correctamente', async () => {
      const mockNewRoutine = {
        ...mockRoutine,
        id: 'routine-new-feedback-test',
        completionCount: 0,
        stressBeforeAvg: 0,
        stressAfterAvg: 0,
        effectivenessScore: 0,
        update: vi.fn(async (callback) => {
          const mutableRoutine = { ...mockNewRoutine };
          callback(mutableRoutine);
          Object.assign(mockNewRoutine, mutableRoutine); // Simular la actualización
        }),
      };

      vi.spyOn(database, 'get').mockImplementation(() => ({
        query: () => ({ fetch: async () => [mockNewRoutine], observe: () => ({ subscribe: () => {} }) }),
        find: () => Promise.resolve(mockNewRoutine),
      } as any));

      const { result } = renderHook(() => useSmartRoutines(mockBiometricReading.bpm, mockBiometricReading));

      const stressBefore = 40;
      const stressAfter = 10;
      const expectedStressReduction = stressBefore - stressAfter;

      await act(async () => {
        await result.current.recordRoutineFeedback(mockNewRoutine.id, stressBefore, stressAfter);
      });

      expect(mockNewRoutine.update).toHaveBeenCalled();
      expect(mockNewRoutine.completionCount).toBe(1);
      expect(mockNewRoutine.lastCompletedAt).toBeGreaterThan(Date.now() - 1000);
      expect(mockNewRoutine.stressBeforeAvg).toBe(stressBefore);
      expect(mockNewRoutine.stressAfterAvg).toBe(stressAfter);

      const expectedEffectivenessScore = Math.min(100, Math.max(0, expectedStressReduction * 2 + 50));
      expect(mockNewRoutine.effectivenessScore).toBeCloseTo(expectedEffectivenessScore);
    });
  });
});

// calculateRecommendationScore importada arriba para tests directos
