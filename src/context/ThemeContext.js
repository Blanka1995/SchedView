import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage'; // ✅ add this

// === Base color sets ===
export const lightTheme = {
  mode: 'light',
  isDark: false,
  background: '#f9fafb',
  text: '#111',
  card: '#fff',
  input: '#f0f0f0',
  placeholder: '#888',
  border: '#e5e7eb',
  accent: '#4f46e5',
};

export const darkTheme = {
  mode: 'dark',
  isDark: true,
  background: '#121212',
  text: '#f5f5f5',
  card: '#1e1e1e',
  input: '#2a2a2a',
  placeholder: '#aaa',
  border: '#333',
  accent: '#818cf8',
};

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const systemScheme = useColorScheme();
  const [theme, setTheme] = useState(systemScheme === 'dark' ? darkTheme : lightTheme);
  const STORAGE_KEY = '@app_theme';

  // === Load saved theme on start ===
  useEffect(() => {
    const loadStoredTheme = async () => {
      try {
        const savedMode = await AsyncStorage.getItem(STORAGE_KEY);
        if (savedMode === 'dark') setTheme(darkTheme);
        else if (savedMode === 'light') setTheme(lightTheme);
        else setTheme(systemScheme === 'dark' ? darkTheme : lightTheme);
      } catch (error) {
        console.log('Failed to load theme preference:', error);
      }
    };
    loadStoredTheme();
  }, []);

  // === Auto-update with system theme (if no manual override) ===
  useEffect(() => {
    const applySystemTheme = async () => {
      const savedMode = await AsyncStorage.getItem(STORAGE_KEY);
      if (!savedMode) {
        setTheme(systemScheme === 'dark' ? darkTheme : lightTheme);
      }
    };
    applySystemTheme();
  }, [systemScheme]);

  // === Toggle + save preference ===
  const toggleTheme = async () => {
    try {
      const newTheme = theme.mode === 'light' ? darkTheme : lightTheme;
      setTheme(newTheme);
      await AsyncStorage.setItem(STORAGE_KEY, newTheme.mode);
    } catch (error) {
      console.log('Failed to save theme preference:', error);
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
