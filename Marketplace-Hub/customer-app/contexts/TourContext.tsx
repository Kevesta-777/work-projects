import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  TourGuideProvider,
  TourGuideZone,
  useTourGuideController,
} from 'rn-tourguide';
import { StyleSheet } from 'react-native';
import { Colors } from '@/constants/colors';

interface TourContextType {
  startTour: () => void;
  skipTour: () => void;
  resetTour: () => void;
  isTourRunning: boolean;
  TourGuideZone: typeof TourGuideZone;
}

const TourContext = createContext<TourContextType | undefined>(undefined);

const TOUR_STORAGE_KEY = 'localito_business_tour_completed';
const TOUR_TRIGGER_KEY = 'localito_show_business_tour';

export function useTour() {
  const context = useContext(TourContext);
  if (!context) {
    throw new Error('useTour must be used within a TourProvider');
  }
  return context;
}

interface TourProviderInnerProps {
  children: ReactNode;
}

function TourProviderInner({ children }: TourProviderInnerProps) {
  const {
    canStart,
    start,
    stop,
    eventEmitter,
  } = useTourGuideController();
  const [isTourRunning, setIsTourRunning] = useState(false);

  useEffect(() => {
    // Check if tour should auto-start
    const checkTourFlag = async () => {
      try {
        const shouldShowTour = await AsyncStorage.getItem(TOUR_TRIGGER_KEY);
        const tourCompleted = await AsyncStorage.getItem(TOUR_STORAGE_KEY);

        if (shouldShowTour === 'true' && tourCompleted !== 'true' && canStart) {
          // Small delay to ensure components are mounted
          setTimeout(() => {
            start();
          }, 1000);
          // Clear the trigger flag
          await AsyncStorage.removeItem(TOUR_TRIGGER_KEY);
        }
      } catch (error) {
        console.error('Error checking tour flag:', error);
      }
    };

    checkTourFlag();
  }, [canStart, start]);

  useEffect(() => {
    // Listen to tour events
    const startListener = eventEmitter?.on('start', () => {
      setIsTourRunning(true);
    });

    const stopListener = eventEmitter?.on('stop', async () => {
      setIsTourRunning(false);
      // Mark tour as completed
      try {
        await AsyncStorage.setItem(TOUR_STORAGE_KEY, 'true');
      } catch (error) {
        console.error('Error marking tour as completed:', error);
      }
    });

    return () => {
      startListener?.remove();
      stopListener?.remove();
    };
  }, [eventEmitter]);

  const startTour = () => {
    if (canStart) {
      start();
    }
  };

  const skipTour = async () => {
    stop();
    try {
      await AsyncStorage.setItem(TOUR_STORAGE_KEY, 'true');
    } catch (error) {
      console.error('Error marking tour as skipped:', error);
    }
  };

  const resetTour = async () => {
    try {
      await AsyncStorage.removeItem(TOUR_STORAGE_KEY);
      await AsyncStorage.removeItem(TOUR_TRIGGER_KEY);
      setIsTourRunning(false);
    } catch (error) {
      console.error('Error resetting tour:', error);
    }
  };

  return (
    <TourContext.Provider
      value={{
        startTour,
        skipTour,
        resetTour,
        isTourRunning,
        TourGuideZone,
      }}
    >
      {children}
    </TourContext.Provider>
  );
}

interface TourProviderProps {
  children: ReactNode;
}

export function TourProvider({ children }: TourProviderProps) {
  return (
    <TourGuideProvider
      androidStatusBarVisible
      backdropColor={Colors.foreground}
      labels={{
        skip: 'Skip tour',
        next: 'Next',
        previous: 'Back',
        finish: 'Finish',
      }}
      tooltipStyle={styles.tooltip}
      stepNumberStyle={styles.stepNumber}
    >
      <TourProviderInner>{children}</TourProviderInner>
    </TourGuideProvider>
  );
}

const styles = StyleSheet.create({
  tooltip: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  stepNumber: {
    backgroundColor: Colors.primary,
    color: Colors.primaryForeground,
    fontSize: 14,
    fontWeight: 'bold',
  },
});
