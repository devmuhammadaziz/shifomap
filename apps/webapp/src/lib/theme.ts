export type AppTheme = 'light' | 'dark'

export const brandPrimary = '#0A2FB8'
export const brandPrimarySoft = '#E0E7FF'

export const lightColors = {
  background: '#ffffff',
  backgroundSecondary: '#f8f9fa',
  backgroundCard: '#ffffff',
  text: '#18181b',
  textSecondary: '#52525b',
  textTertiary: '#71717a',
  border: '#e4e4e7',
  primary: brandPrimary,
  primarySoft: brandPrimarySoft,
  success: '#22c55e',
  warning: '#f59e0b',
  error: '#ef4444',
  overlay: 'rgba(0,0,0,0.45)',
}

export const darkColors = {
  background: '#09090b',
  backgroundSecondary: '#18181b',
  backgroundCard: '#18181b',
  text: '#fafafa',
  textSecondary: '#a1a1aa',
  textTertiary: '#71717a',
  border: '#27272a',
  primary: '#60a5fa',
  primarySoft: '#1e3a8a',
  success: '#22c55e',
  warning: '#f59e0b',
  error: '#ef4444',
  overlay: 'rgba(0,0,0,0.6)',
}

export function getColors(theme: AppTheme) {
  return theme === 'dark' ? darkColors : lightColors
}
