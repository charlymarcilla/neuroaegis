import React, { useState, useMemo } from 'react';
import { database } from '@neuro/data';
import { Routine } from '@neuro/data/models/Routine';
import { 
    TrendingUp, 
    TrendingDown, 
    Clock, 
    Award, 
    AlertTriangle, 
    Brain,
    Calendar,
    BarChart3,
    Target,
    Zap,
    Activity
} from 'lucide-react';

export interface RoutineInsight {
    type: 'positive' | 'warning' | 'neutral' | 'trend';
    title: string;
    description: string;
    data: {
        routineName?: string;
        effectiveness?: number;
        frequency?: number;
        stressReduction?: number;
        timeOfDay?: string;
        category?: string;
    };
    recommendation?: string;
    confidence: number; // 0-100
}

export interface PieChartData {
    name: string;
    value: number;
}

export interface WeeklyPattern {
    dayOfWeek: string;
    avgStressLevel: number;
    mostEffectiveRoutine?: string;
    completionRate: number;
    peakStressTime?: string;
}

/**
 * Hook para generar insights inteligentes sobre patrones de rutinas y estrés
 * para el dashboard de padres
 */
export const useRoutineInsights = (daysBack: number = 7) => {
    const [insights, setInsights] = useState<RoutineInsight[]>([]);
    const [weeklyPatterns, setWeeklyPatterns] = useState<PieChartData[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    React.useEffect(() => {
        const loadInsights = async () => {
            try {
                setIsLoading(true);

                // Cargar rutinas y datos históricos
                const routinesQuery = database.get<Routine>('routines').query();
                const allRoutines = await routinesQuery.fetch();

                // Generar insights basados en los datos
                const generatedInsights = generateInsights(allRoutines, daysBack);
                const patterns = generateWeeklyPatterns(allRoutines, daysBack);

                setInsights(generatedInsights);
                setWeeklyPatterns(patterns);
            } catch (error) {
                console.error('Error loading routine insights:', error);
            } finally {
                setIsLoading(false);
            }
        };

        loadInsights();
    }, [daysBack]);

    return {
        insights,
        weeklyPatterns,
        isLoading
    };
};

// Funciones de generación de insights
function generateInsights(routines: Routine[], daysBack: number): RoutineInsight[] {
    const insights: RoutineInsight[] = [];
    const now = Date.now();
    const cutoffTime = now - (daysBack * 24 * 60 * 60 * 1000);

    // 1. Rutinas más efectivas
    const effectiveRoutines = routines
        .filter(r => r.effectivenessScore > 80 && r.completionCount > 3)
        .sort((a, b) => b.effectivenessScore - a.effectivenessScore)
        .slice(0, 2);

    effectiveRoutines.forEach(routine => {
        insights.push({
            type: 'positive',
            title: `🏆 ${routine.title} es muy efectiva`,
            description: `Esta rutina reduce el estrés en un promedio de ${(routine.stressBeforeAvg! - routine.stressAfterAvg!).toFixed(0)} puntos`,
            data: {
                routineName: routine.title,
                effectiveness: routine.effectivenessScore,
                stressReduction: routine.stressBeforeAvg! - routine.stressAfterAvg!
            },
            recommendation: 'Asegúrate de mantener esta rutina en el horario habitual',
            confidence: routine.effectivenessScore
        });
    });

    // 2. Rutinas problemáticas
    const problematicRoutines = routines
        .filter(r => r.effectivenessScore < 50 && r.completionCount > 2)
        .sort((a, b) => a.effectivenessScore - b.effectivenessScore)
        .slice(0, 2);

    problematicRoutines.forEach(routine => {
        insights.push({
            type: 'warning',
            title: `⚠️ ${routine.title} podría estar causando estrés`,
            description: `Esta rutina tiende a aumentar el estrés. Considera ajustar el horario o dividirla en partes más pequeñas`,
            data: {
                routineName: routine.title,
                effectiveness: routine.effectivenessScore,
                category: routine.category
            },
            recommendation: 'Intenta hacer esta rutina cuando el nivel de estrés esté más bajo',
            confidence: 100 - routine.effectivenessScore
        });
    });

    // 3. Patrones temporales
    const timeBasedInsights = analyzeTimePatterns(routines);
    insights.push(...timeBasedInsights);

    // 4. Rutinas nocturnas
    const eveningRoutines = routines.filter(r => {
        const [hours] = r.time.split(':').map(Number);
        return hours >= 19; // 7 PM o después
    });

    const highStressEvening = eveningRoutines.filter(r => r.stressBeforeAvg! > 30);
    if (highStressEvening.length > 0) {
        insights.push({
            type: 'warning',
            title: '🌙 Alta actividad en horas de descanso',
            description: `Las rutinas nocturnas están mostrando niveles altos de estrés`,
            data: {
                frequency: highStressEvening.length,
                avgStress: highStressEvening.reduce((sum, r) => sum + r.stressBeforeAvg!, 0) / highStressEvening.length
            },
            recommendation: 'Considera adelantar estas actividades o crear una rutina de relajación previa',
            confidence: 85
        });
    }

    // 5. Tendencia general
    const recentCompletionRate = calculateRecentCompletionRate(routines, 7);
    if (recentCompletionRate < 60) {
        insights.push({
            type: 'trend',
            title: '📉 Tasa de completitud baja',
            description: `Solo ${recentCompletionRate.toFixed(0)}% de las rutinas se están completando esta semana`,
            data: {
                frequency: recentCompletionRate
            },
            recommendation: 'Revisa si el horario es demasiado apretado o si hay demasiadas rutinas',
            confidence: 90
        });
    }

    return insights.sort((a, b) => b.confidence - a.confidence);
}

function generateWeeklyPatterns(routines: Routine[], daysBack: number): PieChartData[] {
    const categoryCounts: { [key: string]: number } = {};

    routines.forEach(routine => {
        // Solo considerar rutinas completadas en el período de tiempo
        if (routine.lastCompletedAt && (Date.now() - routine.lastCompletedAt) < (daysBack * 24 * 60 * 60 * 1000)) {
            const category = routine.category || 'neutral'; // Asignar 'neutral' si no hay categoría
            categoryCounts[category] = (categoryCounts[category] || 0) + 1;
        }
    });

    return Object.keys(categoryCounts).map(category => ({
        name: category,
        value: categoryCounts[category],
    }));
}

function analyzeTimePatterns(routines: Routine[]): RoutineInsight[] {
    const insights: RoutineInsight[] = [];
    
    // Análisis de rutinas matutinas vs vespertinas
    const morningRoutines = routines.filter(r => {
        const [hours] = r.time.split(':').map(Number);
        return hours < 12;
    });

    const afternoonRoutines = routines.filter(r => {
        const [hours] = r.time.split(':').map(Number);
        return hours >= 12 && hours < 18;
    });

    const eveningRoutines = routines.filter(r => {
        const [hours] = r.time.split(':').map(Number);
        return hours >= 18;
    });

    // Verificar si las rutinas matutinas son más efectivas
    if (morningRoutines.length > 0) {
        const avgMorningEffectiveness = morningRoutines.reduce((sum, r) => sum + r.effectivenessScore, 0) / morningRoutines.length;
        
        if (avgMorningEffectiveness > 80) {
            insights.push({
                type: 'positive',
                title: '🌅 Las mañanas son más productivas',
                description: `Las rutinas matutinas tienen ${avgMorningEffectiveness.toFixed(0)}% de efectividad promedio`,
                data: {
                    timeOfDay: 'mañana',
                    effectiveness: avgMorningEffectiveness,
                    frequency: morningRoutines.length
                },
                recommendation: 'Aprovecha las horas de la mañana para actividades más desafiantes',
                confidence: avgMorningEffectiveness
            });
        }
    }

    // Detectar si hay sobrecarga en la tarde
    if (afternoonRoutines.length > 3) {
        const avgAfternoonStress = afternoonRoutines.reduce((sum, r) => sum + (r.stressBeforeAvg || 0), 0) / afternoonRoutines.length;
        
        if (avgAfternoonStress > 30) {
            insights.push({
                type: 'warning',
                title: '🕐 Sobrecarga en horas de la tarde',
                description: `Demasiadas actividades concentradas después del mediodía`,
                data: {
                    timeOfDay: 'tarde',
                    frequency: afternoonRoutines.length,
                    avgStress: avgAfternoonStress
                },
                recommendation: 'Considera distribuir las actividades o incluir descansos',
                confidence: 80
            });
        }
    }

    return insights;
}

function calculateRecentCompletionRate(routines: Routine[], days: number): number {
    // Simular cálculo de tasa de completitud reciente
    const totalRoutines = routines.length * days;
    const completedRoutines = routines.reduce((sum, r) => sum + (r.isCompleted ? 1 : 0), 0) * days;
    return totalRoutines > 0 ? (completedRoutines / totalRoutines) * 100 : 0;
}