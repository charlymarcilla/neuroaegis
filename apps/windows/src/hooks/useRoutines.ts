import { useState, useEffect } from 'react';
import { database } from '@neuro/data';
import { Routine, RoutineCategory, StressResponse } from '@neuro/data/models/Routine';
import { Q } from '@nozbe/watermelondb';

export const useRoutines = () => {
    const [routines, setRoutines] = useState<Routine[]>([]);

    // Función para poblar datos iniciales si la tabla está vacía
    const seedRoutines = async () => {
        try {
            const count = await database.get<Routine>('routines').query().fetchCount();
            if (count === 0) {
                console.log("🌱 Base de datos vacía. Sembrando rutinas iniciales...");
                await database.write(async () => {
                    const routinesCollection = database.get<Routine>('routines');

                    const initialRoutines = [
                        { 
                            title: "Desayuno Saludable", 
                            time: "08:00 AM", 
                            isCompleted: true, 
                            iconName: "Sun",
                            category: 'neutral' as RoutineCategory,
                            stressResponse: 'maintain' as StressResponse,
                            recommendedStressMin: 0,
                            recommendedStressMax: 100,
                            effectivenessScore: 70,
                            completionCount: 5,
                            stressBeforeAvg: 15,
                            stressAfterAvg: 14
                        },
                        { 
                            title: "Ejercicio Ligero", 
                            time: "09:30 AM", 
                            isCompleted: true, 
                            iconName: "Activity",
                            category: 'physical' as RoutineCategory,
                            stressResponse: 'reduce' as StressResponse,
                            recommendedStressMin: 10,
                            recommendedStressMax: 60,
                            effectivenessScore: 85,
                            completionCount: 8,
                            stressBeforeAvg: 25,
                            stressAfterAvg: 15
                        },
                        { 
                            title: "Tarea de Matemáticas", 
                            time: "04:00 PM", 
                            isCompleted: false, 
                            iconName: "Brain",
                            category: 'cognitive' as RoutineCategory,
                            stressResponse: 'increase' as StressResponse,
                            recommendedStressMin: 0,
                            recommendedStressMax: 25,
                            effectivenessScore: 60,
                            completionCount: 3,
                            stressBeforeAvg: 18,
                            stressAfterAvg: 28
                        },
                        { 
                            title: "Tiempo de Juego Libre", 
                            time: "06:00 PM", 
                            isCompleted: false, 
                            iconName: "Zap",
                            category: 'calming' as RoutineCategory,
                            stressResponse: 'reduce' as StressResponse,
                            recommendedStressMin: 15,
                            recommendedStressMax: 100,
                            effectivenessScore: 90,
                            completionCount: 12,
                            stressBeforeAvg: 30,
                            stressAfterAvg: 12
                        },
                        { 
                            title: "Rutina de Sueño", 
                            time: "09:00 PM", 
                            isCompleted: false, 
                            iconName: "Moon",
                            category: 'calming' as RoutineCategory,
                            stressResponse: 'reduce' as StressResponse,
                            recommendedStressMin: 0,
                            recommendedStressMax: 40,
                            effectivenessScore: 95,
                            completionCount: 15,
                            stressBeforeAvg: 20,
                            stressAfterAvg: 8
                        },
                    ];

                    for (const r of initialRoutines) {
                        await routinesCollection.create(routine => {
                            routine.title = r.title;
                            routine.time = r.time;
                            routine.isCompleted = r.isCompleted;
                            routine.iconName = r.iconName;
                            routine.category = r.category;
                            routine.stressResponse = r.stressResponse;
                            routine.recommendedStressMin = r.recommendedStressMin;
                            routine.recommendedStressMax = r.recommendedStressMax;
                            routine.effectivenessScore = r.effectivenessScore;
                            routine.completionCount = r.completionCount;
                            routine.stressBeforeAvg = r.stressBeforeAvg;
                            routine.stressAfterAvg = r.stressAfterAvg;
                        });
                    }
                });
                console.log("✅ Datos sembrados correctamente.");
            }
        } catch (error) {
            console.error("Error sembrando datos:", error);
        }
    };

    useEffect(() => {
        // 1. Verificar si necesitamos sembrar datos
        seedRoutines().then(() => {
            // 2. Suscribirse a cambios en tiempo real
            const routinesQuery = database.get<Routine>('routines').query();

            const subscription = routinesQuery.observe().subscribe(newRoutines => {
                setRoutines(newRoutines);
            });

            return () => subscription.unsubscribe();
        });
    }, []);

    // Función para cambiar el estado de completado
    const toggleRoutine = async (routineId: string) => {
        await database.write(async () => {
            const routine = await database.get<Routine>('routines').find(routineId);
            await routine.update(r => {
                r.isCompleted = !r.isCompleted;
            });
        });
    };

    return { routines, toggleRoutine };
};
