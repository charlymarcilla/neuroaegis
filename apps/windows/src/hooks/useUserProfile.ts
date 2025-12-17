import { useState, useEffect } from 'react';
import { database, UserProfile } from '@neuro/data';

export interface UseUserProfileResult {
    profile: UserProfile | null;
    isLoading: boolean;
    isCalibrated: boolean;
    restingBPM: number;
    stressThreshold: number;
    refreshProfile: () => Promise<void>;
}

export const useUserProfile = (): UseUserProfileResult => {
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const loadProfile = async () => {
        try {
            const profiles = await database.collections
                .get<UserProfile>('user_profiles')
                .query()
                .fetch();

            if (profiles.length > 0) {
                setProfile(profiles[0]); // Tomar el primer perfil
            } else {
                setProfile(null);
            }
        } catch (error) {
            console.error('Error cargando perfil:', error);
            setProfile(null);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadProfile();
    }, []);

    return {
        profile,
        isLoading,
        isCalibrated: profile?.isCalibrated ?? false,
        restingBPM: profile?.restingBPM ?? 60, // Valor por defecto
        stressThreshold: profile?.stressThreshold ?? 15,
        refreshProfile: loadProfile,
    };
};
