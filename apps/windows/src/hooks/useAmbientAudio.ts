import { useEffect, useRef, useState } from 'react';

interface AudioLayer {
    audio: HTMLAudioElement;
    name: string;
    minStress: number;
    maxStress: number;
    baseVolume: number;
}

/**
 * Hook avanzado de audio ambiental con múltiples capas según nivel de estrés.
 * 
 * Capas:
 * - 0-30: Silencio
 * - 30-50: Olas suaves (volumen bajo)
 * - 50-70: Lluvia ligera
 * - 70+: Campana tibetana (invitación a calmarse)
 */
export const useAmbientAudio = (stressLevel: number, isCalmCornerActive: boolean) => {
    const layersRef = useRef<AudioLayer[]>([]);
    const [isInitialized, setIsInitialized] = useState(false);
    const [userInteracted, setUserInteracted] = useState(false);

    // Detectar primera interacción del usuario (para autoplay)
    useEffect(() => {
        const handleInteraction = () => {
            setUserInteracted(true);
            document.removeEventListener('click', handleInteraction);
            document.removeEventListener('keydown', handleInteraction);
        };

        document.addEventListener('click', handleInteraction);
        document.addEventListener('keydown', handleInteraction);

        return () => {
            document.removeEventListener('click', handleInteraction);
            document.removeEventListener('keydown', handleInteraction);
        };
    }, []);

    // Inicializar capas de audio
    useEffect(() => {
        if (!userInteracted || isInitialized) return;

        const initAudioLayers = async () => {
            const layers: AudioLayer[] = [];

            // Capa 1: Olas suaves (30-50)
            try {
                const wavesAudio = new Audio('/sounds/waves_soft.mp3');
                wavesAudio.loop = true;
                wavesAudio.volume = 0;
                layers.push({
                    audio: wavesAudio,
                    name: 'waves',
                    minStress: 30,
                    maxStress: 50,
                    baseVolume: 0.3,
                });
            } catch (e) {
                console.warn('Waves audio not available, using fallback');
            }

            // Capa 2: Lluvia ligera (50-70)
            try {
                const rainAudio = new Audio('/sounds/rain_light.mp3');
                rainAudio.loop = true;
                rainAudio.volume = 0;
                layers.push({
                    audio: rainAudio,
                    name: 'rain',
                    minStress: 50,
                    maxStress: 70,
                    baseVolume: 0.4,
                });
            } catch (e) {
                console.warn('Rain audio not available, using fallback');
            }

            // Capa 3: Campana tibetana (70+)
            try {
                const bellAudio = new Audio('/sounds/tibetan_bell.mp3');
                bellAudio.loop = true;
                bellAudio.volume = 0;
                layers.push({
                    audio: bellAudio,
                    name: 'bell',
                    minStress: 70,
                    maxStress: 100,
                    baseVolume: 0.25,
                });
            } catch (e) {
                console.warn('Bell audio not available, using fallback');
            }

            // Intentar reproducir todas las capas
            for (const layer of layers) {
                try {
                    await layer.audio.play();
                } catch (error) {
                    console.log(`Audio autoplay prevented for ${layer.name}:`, error);
                }
            }

            layersRef.current = layers;
            setIsInitialized(true);
        };

        initAudioLayers();

        return () => {
            layersRef.current.forEach(layer => {
                layer.audio.pause();
                layer.audio.src = '';
            });
            layersRef.current = [];
        };
    }, [userInteracted, isInitialized]);

    // Modular volumen de cada capa basado en estrés
    useEffect(() => {
        if (!isInitialized || layersRef.current.length === 0) return;

        const updateVolumes = () => {
            layersRef.current.forEach(layer => {
                const targetVolume = computeTargetVolume(layer, stressLevel, isCalmCornerActive);
                // Fade suave al volumen objetivo
                smoothFadeVolume(layer.audio, targetVolume);
            });
        };

        updateVolumes();
    }, [stressLevel, isCalmCornerActive, isInitialized]);

    return {
        isAudioActive: isInitialized,
        currentLayers: layersRef.current.map(l => l.name),
    };
};

// Helpers expuestos solo para tests: permiten invocar comportamiento interno
export async function _forTest_initAudioLayers(): Promise<AudioLayer[]> {
    const layers: AudioLayer[] = [];

    try {
        const wavesAudio = new Audio('/sounds/waves_soft.mp3');
        wavesAudio.loop = true;
        wavesAudio.volume = 0;
        layers.push({ audio: wavesAudio, name: 'waves', minStress: 30, maxStress: 50, baseVolume: 0.3 });
    } catch (e) {
        console.warn('Waves audio not available, using fallback');
    }

    try {
        const rainAudio = new Audio('/sounds/rain_light.mp3');
        rainAudio.loop = true;
        rainAudio.volume = 0;
        layers.push({ audio: rainAudio, name: 'rain', minStress: 50, maxStress: 70, baseVolume: 0.4 });
    } catch (e) {
        console.warn('Rain audio not available, using fallback');
    }

    try {
        const bellAudio = new Audio('/sounds/tibetan_bell.mp3');
        bellAudio.loop = true;
        bellAudio.volume = 0;
        layers.push({ audio: bellAudio, name: 'bell', minStress: 70, maxStress: 100, baseVolume: 0.25 });
    } catch (e) {
        console.warn('Bell audio not available, using fallback');
    }

    // try to play to trigger autoplay branch
    for (const layer of layers) {
        try {
            await layer.audio.play();
        } catch (error) {
            // swallow errors intentionally
        }
    }

    return layers;
}

/**
 * Función auxiliar para fade suave de volumen
 */
export function smoothFadeVolume(audio: HTMLAudioElement, targetVolume: number) {
    const fadeStep = 0.02;
    const fadeInterval = 100; // ms

    const interval = setInterval(() => {
        if (!audio) {
            clearInterval(interval);
            return;
        }

        if (Math.abs(audio.volume - targetVolume) < fadeStep) {
            audio.volume = targetVolume;
            clearInterval(interval);
        } else if (audio.volume < targetVolume) {
            audio.volume = Math.min(audio.volume + fadeStep, 1);
        } else {
            audio.volume = Math.max(audio.volume - fadeStep, 0);
        }
    }, fadeInterval);

    // Limpiar interval anterior si existe
    return () => clearInterval(interval);
}

// Exportada para facilitar tests unitarios de la lógica de volumen
export function computeTargetVolume(layer: { name: string; minStress: number; maxStress: number; baseVolume: number }, stressLevel: number, isCalmCornerActive: boolean) {
    let targetVolume = 0;

    if (isCalmCornerActive) {
        if (layer.name === 'rain') {
            targetVolume = 0.5;
        }
    } else {
        if (stressLevel >= layer.minStress && stressLevel < layer.maxStress) {
            const progress = (stressLevel - layer.minStress) / (layer.maxStress - layer.minStress);
            targetVolume = layer.baseVolume * Math.min(progress * 1.5, 1);
        } else if (stressLevel >= layer.maxStress) {
            targetVolume = layer.baseVolume;
        }
    }

    return targetVolume;
}

// Helper to build default layers synchronously (useful for unit tests)
export function buildDefaultLayers(): AudioLayer[] {
    const layers: AudioLayer[] = [];

    try {
        const wavesAudio = new Audio('/sounds/waves_soft.mp3');
        wavesAudio.loop = true;
        wavesAudio.volume = 0;
        layers.push({ audio: wavesAudio, name: 'waves', minStress: 30, maxStress: 50, baseVolume: 0.3 });
    } catch (e) {
        console.warn('Waves audio not available, using fallback');
    }

    try {
        const rainAudio = new Audio('/sounds/rain_light.mp3');
        rainAudio.loop = true;
        rainAudio.volume = 0;
        layers.push({ audio: rainAudio, name: 'rain', minStress: 50, maxStress: 70, baseVolume: 0.4 });
    } catch (e) {
        console.warn('Rain audio not available, using fallback');
    }

    try {
        const bellAudio = new Audio('/sounds/tibetan_bell.mp3');
        bellAudio.loop = true;
        bellAudio.volume = 0;
        layers.push({ audio: bellAudio, name: 'bell', minStress: 70, maxStress: 100, baseVolume: 0.25 });
    } catch (e) {
        console.warn('Bell audio not available, using fallback');
    }

    return layers;
}
