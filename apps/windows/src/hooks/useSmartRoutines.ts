import { useState, useEffect, useMemo } from 'react';
import { database } from '@neuro/data';
import { Routine, RoutineCategory, StressResponse } from '@neuro/data/models/Routine';
import { BiometricReading } from '@neuro/core';

export interface SmartRoutineRecommendation {
    routine: Routine;
    confidence: number; // 0-100
    reason: string;
    priority: 'high' | 'medium' | 'low';
    estimatedImpact: 'reduce' | 'maintain' | 'increase';
}

export interface RoutineEffectiveness {
    routineId: string;
    effectiveness: number; // 0-100
    sampleSize: number;
    avgStressReduction: number;
    lastUpdated: number;
}

/**
 * Motor de recomendaciones inteligentes para rutinas basado en:
 * - Nivel actual de estrés
 * - Historial de efectividad de rutinas
 * - Patrones temporales
 * - Preferencias del usuario
 */
export const useSmartRoutines = (currentStress: number, currentReading: BiometricReading) => {
    const [routines, setRoutines] = useState<Routine[]>([]);
    const [effectivenessData, setEffectivenessData] = useState<Record<string, RoutineEffectiveness>>({});

    // Cargar rutinas y datos de efectividad
    useEffect(() => {
        const loadData = async () => {
            try {
                // Cargar rutinas
                const routinesQuery = database.get<Routine>('routines').query();
                const loadedRoutines = await routinesQuery.fetch();
                setRoutines(loadedRoutines);

                // Cargar datos de efectividad (simulados por ahora)
                const mockEffectiveness: Record<string, RoutineEffectiveness> = {};
                loadedRoutines.forEach(routine => {
                    mockEffectiveness[routine.id] = {
                        routineId: routine.id,
                        effectiveness: routine.effectivenessScore || 75,
                        sampleSize: routine.completionCount || 5,
                        avgStressReduction: calculateAvgStressReduction(routine),
                        lastUpdated: Date.now()
                    };
                });
                setEffectivenessData(mockEffectiveness);
            } catch (error) {
                console.error('Error loading smart routines data:', error);
            }
        };

        loadData();
    }, []);

    // Motor de recomendaciones principal
    const recommendations = useMemo(() => {
        const recs: SmartRoutineRecommendation[] = [];

        routines.forEach(routine => {
            const effectiveness = effectivenessData[routine.id];
            if (!effectiveness) return;

            const score = calculateRecommendationScore(routine, currentStress, effectiveness, currentReading);
            
            if (score.confidence > 20) { // Umbral mínimo
                recs.push({
                    routine,
                    confidence: score.confidence,
                    reason: score.reason,
                    priority: score.priority,
                    estimatedImpact: score.impact === 'avoid' ? 'maintain' : score.impact
                });
            }
        });

        // Ordenar por confianza y prioridad
        return recs.sort((a, b) => {
            const priorityOrder = { high: 3, medium: 2, low: 1 };
            const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
            if (priorityDiff !== 0) return priorityDiff;
            return b.confidence - a.confidence;
        });
    }, [routines, currentStress, effectivenessData, currentReading]);

    // Filtrar rutinas recomendadas vs no recomendadas
    const recommendedRoutines = recommendations.filter(r => r.priority !== 'low');
    const avoidRoutines = recommendations.filter(r => r.priority === 'low');

    // Función para registrar feedback de una rutina
    const recordRoutineFeedback = async (routineId: string, stressBefore: number, stressAfter: number) => {
        try {
            await database.write(async () => {
                const routine = await database.get<Routine>('routines').find(routineId);
                
                // Actualizar estadísticas
                const newCompletionCount = routine.completionCount + 1;
                const newStressBeforeAvg = routine.stressBeforeAvg 
                    ? (routine.stressBeforeAvg * routine.completionCount + stressBefore) / newCompletionCount
                    : stressBefore;
                const newStressAfterAvg = routine.stressAfterAvg
                    ? (routine.stressAfterAvg * routine.completionCount + stressAfter) / newCompletionCount
                    : stressAfter;

                await routine.update(r => {
                    r.completionCount = newCompletionCount;
                    r.lastCompletedAt = Date.now();
                    r.stressBeforeAvg = newStressBeforeAvg;
                    r.stressAfterAvg = newStressAfterAvg;
                    
                    // Actualizar score de efectividad basado en reducción de estrés
                    const stressReduction = Math.max(0, stressBefore - stressAfter);
                    const effectiveness = Math.min(100, Math.max(0, stressReduction * 2 + 50));
                    r.effectivenessScore = effectiveness;
                });
            });
        } catch (error) {
            console.error('Error recording routine feedback:', error);
        }
    };

    return {
        recommendations,
        recommendedRoutines,
        avoidRoutines,
        recordRoutineFeedback,
        isLoading: routines.length === 0
    };
};

// Funciones auxiliares
export function calculateRecommendationScore(
    routine: Routine, 
    currentStress: number, 
    effectiveness: RoutineEffectiveness,
    reading: BiometricReading
): { confidence: number; reason: string; priority: 'high' | 'medium' | 'low'; impact: StressResponse } {
    
    let score = 0;
    let reasons: string[] = [];
    let impact: StressResponse = routine.stressResponse;

    // 1. Efectividad histórica (40% del score)
    const effectivenessScore = effectiveness.effectiveness * 0.4;
    score += effectivenessScore;
    if (effectiveness.effectiveness > 80) {
        reasons.push(`Muy efectiva (${effectiveness.effectiveness.toFixed(0)}%)`);
    }

    // 2. Rango de estrés recomendado (30% del score)
    const isInRecommendedRange = currentStress >= routine.recommendedStressMin && currentStress <= routine.recommendedStressMax;
    if (isInRecommendedRange) {
        score += 30;
        reasons.push('Perfecta para tu nivel actual');
    } else if (currentStress < routine.recommendedStressMin) {
        score += 10;
        reasons.push('Podría ayudar a mantener');
    } else {
        score -= 20;
        reasons.push('Demasiado intensa para ahora');
    }

    // 3. Categoría y respuesta al estrés (20% del score)
    switch (routine.category) {
        case 'calming':
            if (currentStress > 20) {
                score += 20;
                reasons.push('Ayuda a reducir estrés');
            }
            break;
        case 'cognitive':
            if (currentStress > 30) {
                score -= 15;
                reasons.push('Requiere mucha concentración');
            } else {
                score += 10;
                reasons.push('Buena para enfocarte');
            }
            break;
        case 'physical':
            if (reading.movementIntensity < 0.3) { // No muy activo
                score += 10;
                reasons.push('Actividad saludable');
            } else {
                score -= 10;
                reasons.push('Ya estás bastante activo');
            }
            break;
        case 'energizing':
            if (currentStress < 15) {
                score += 15;
                reasons.push('Te dará energía');
            } else {
                score -= 20;
                reasons.push('Podría aumentar tu estrés');
            }
            break;
    }

    // 4. Temporalidad y frecuencia (10% del score)
    const hoursSinceLastCompletion = routine.lastCompletedAt 
        ? (Date.now() - routine.lastCompletedAt) / (1000 * 60 * 60)
        : 999;
    
    if (hoursSinceLastCompletion > 24) {
        score += 10;
        reasons.push('No la has hecho hoy');
    } else if (hoursSinceLastCompletion < 2) {
        score -= 15;
        reasons.push('La acabas de completar');
    }

    // Determinar prioridad
    let priority: 'high' | 'medium' | 'low';
    if (score >= 70) {
        priority = 'high';
    } else if (score >= 40) {
        priority = 'medium';
    } else {
        priority = 'low';
    }

    return {
        confidence: Math.max(0, Math.min(100, score)),
        reason: reasons.join(' • ') || 'Rutina neutral',
        priority,
        impact
    };
}

function calculateAvgStressReduction(routine: Routine): number {
    if (!routine.stressBeforeAvg || !routine.stressAfterAvg) return 0;
    return Math.max(0, routine.stressBeforeAvg - routine.stressAfterAvg);
}