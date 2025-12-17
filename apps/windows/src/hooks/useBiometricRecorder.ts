import { useRef, useEffect, useCallback } from 'react';
import { database } from '@neuro/data';
import { BiometricSample } from '@neuro/data/models/BiometricSample';
import { StressEpisode } from '@neuro/data/models/StressEpisode';

export const useBiometricRecorder = (
    bpm: number,
    movement: number,
    stressLevel: number
) => {
    // Guardamos el ID del episodio actual si hay una crisis activa
    const currentEpisodeId = useRef<string | null>(null);

    // Función expuesta para marcar intervención (e.g. abrió Calm Corner)
    const markIntervention = useCallback(async () => {
        if (!currentEpisodeId.current) return;

        try {
            await database.write(async () => {
                const episode = await database.get<StressEpisode>('stress_episodes').find(currentEpisodeId.current!);
                await episode.update(e => {
                    e.interventionUsed = true;
                });
                console.log('🛡️ Intervención registrada en episodio:', currentEpisodeId.current);
            });
        } catch (error) {
            console.error("Error marcando intervención:", error);
        }
    }, []);

    useEffect(() => {
        const recordSample = async () => {
            try {
                await database.write(async () => {
                    // 1. Guardar Muestra Biométrica (Sample)
                    await database.get<BiometricSample>('biometric_samples').create(sample => {
                        sample.bpm = bpm;
                        sample.movement = movement;
                        sample.timestamp = new Date();
                    });

                    // 2. Lógica de Episodios de Estrés
                    if (stressLevel > 25) {
                        // Si NO hay episodio activo, crearlo
                        if (!currentEpisodeId.current) {
                            const newEpisode = await database.get<StressEpisode>('stress_episodes').create(episode => {
                                episode.startedAt = new Date();
                                episode.peakBpm = bpm;
                                episode.interventionUsed = false;
                                episode.triggerContext = 'Simulacion Windows';
                            });
                            currentEpisodeId.current = newEpisode.id;
                            console.log('🚨 Episodio de Estrés INICIADO:', newEpisode.id);
                        } else {
                            // Si YA hay episodio, actualizar el pico de BPM si es necesario
                            const episode = await database.get<StressEpisode>('stress_episodes').find(currentEpisodeId.current);
                            if (bpm > episode.peakBpm) {
                                await episode.update(e => {
                                    e.peakBpm = bpm;
                                });
                            }
                        }
                    } else {
                        // Si el estrés baja y había un episodio activo, cerrarlo
                        if (currentEpisodeId.current) {
                            const episode = await database.get<StressEpisode>('stress_episodes').find(currentEpisodeId.current);
                            await episode.update(e => {
                                e.endedAt = new Date();
                            });
                            console.log('✅ Episodio de Estrés FINALIZADO:', currentEpisodeId.current);
                            currentEpisodeId.current = null;
                        }
                    }
                });
            } catch (error) {
                console.error('Error registrando biometría:', error);
            }
        };

        // Registrar cada 2 segundos
        const interval = setInterval(recordSample, 2000);
        return () => clearInterval(interval);
    }, [bpm, movement, stressLevel]);

    return { isRecording: true, markIntervention };
};

// Helper expuesto para tests: invoca la lógica interna de recordSample sin timers
export async function _forTest_recordSample(bpm: number, movement: number, stressLevel: number) {
    try {
        return await database.write(async () => {
            await database.get('biometric_samples').create(sample => {
                sample.bpm = bpm;
                sample.movement = movement;
                sample.timestamp = new Date();
            });

            if (stressLevel > 25) {
                const newEpisode = await database.get('stress_episodes').create(episode => {
                    episode.startedAt = new Date();
                    episode.peakBpm = bpm;
                    episode.interventionUsed = false;
                    episode.triggerContext = 'Simulacion Windows';
                });
                return { createdEpisodeId: newEpisode.id };
            }

            return { createdEpisodeId: null };
        });
    } catch (e) {
        // rethrow for tests to assert
        throw e;
    }
}
