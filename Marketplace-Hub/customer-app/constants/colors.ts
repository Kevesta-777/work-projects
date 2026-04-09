// Design system colors matching web frontend
// Primary: #094b9e (hsl(215, 90%, 35%))
// Accent: #FFA500 (hsl(35, 100%, 50%))

export const Colors = {
  // Primary colors
  primary: '#094b9e',
  primaryForeground: '#ffffff',
  
  // Secondary colors
  secondary: '#E6F4FE',
  secondaryForeground: '#063d7d',
  
  // Accent colors
  accent: '#FFA500',
  accentForeground: '#ffffff',
  
  // Background colors
  background: '#FAFBFC',
  card: '#ffffff',
  
  // Text colors
  foreground: '#1a2e4a',
  mutedForeground: '#64748b',
  
  // Border and input
  border: '#e2e8f0',
  input: '#e2e8f0',
  
  // Status colors
  success: '#10b981',
  destructive: '#ef4444',
  warning: '#f59e0b',
  
  // Muted
  muted: '#f1f5f9',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const BorderRadius = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
};

export const Typography = {
  sizes: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
  },
  weights: {
    normal: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
};

