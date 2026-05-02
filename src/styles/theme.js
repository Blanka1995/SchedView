// styles/theme.js
export const lightTheme = {
  background: '#FFFFFF',
  text: '#111111',
  textSecondary: '#444444', // ✅ for softer secondary text
  card: '#F8F9FA',
  border: '#E5E7EB',
  input: '#F9FAFB',
  accent: '#4F46E5', // purple-blue
  isDark: false, // ✅ helps components detect theme mode
};

export const darkTheme = {
  background: '#111111',
  text: '#F5F5F5',
  textSecondary: '#AAAAAA', // ✅ improves readability in dark mode
  card: '#1E1E1E',
  border: '#333333',
  input: '#2A2A2A', 
  accent: '#818CF8', // lighter purple for contrast
  isDark: true, // ✅ tells chart & badges to switch colors
};
