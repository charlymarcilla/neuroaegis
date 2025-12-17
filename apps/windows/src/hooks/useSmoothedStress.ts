import { useState, useEffect, useRef } from 'react';
import { calculateStress, BiometricReading } from '@neuro/core';

export const useSmoothedStress = (
    reading: BiometricReading,
    windowSize: number = 10,
    restingBPM: number = 60 // BPM de reposo personalizado
) => {
    // windowSize: numero de muestras a promediar.
    // Si el simulador emite eventos frecuentes, esto ajusta la inercia del valor.

    const historyRef = useRef<number[]>([]);
    const [smoothedLevel, setSmoothedLevel] = useState(0);

    useEffect(() => {
        const instantStress = calculateStress(reading, restingBPM);

        // Agregar al historial
        historyRef.current.push(instantStress);

        // Mantener tamaño de ventana (FIFO)
        if (historyRef.current.length > windowSize) {
            historyRef.current.shift();
        }

        // Calcular promedio simple
        const sum = historyRef.current.reduce((a, b) => a + b, 0);
        const avg = sum / historyRef.current.length;

        setSmoothedLevel(avg);
    }, [reading, windowSize, restingBPM]);

    return { smoothedLevel, instantStress: calculateStress(reading, restingBPM) };
};
