// App.js
import React, { useEffect } from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';

import LoginScreen from './src/screens/LoginScreen';
import SignUpScreen from './src/screens/SignUpScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import HomeScreen from './src/screens/HomeScreen';
import CalendarScreen from './src/screens/CalendarScreen'; 

import notifee from '@notifee/react-native';


const Stack = createNativeStackNavigator();


// 🔹 Inner app wrapped with navigation and theme
function AppNavigator() {
  const { theme } = useTheme(); // get current theme

  // React Navigation supports native dark/light themes
  const navTheme = {
    ...(theme.mode === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...((theme.mode === 'dark' ? DarkTheme : DefaultTheme).colors),
      background: theme.background,
      text: theme.text,
      card: theme.card,
      border: theme.border,
      primary: theme.accent,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator initialRouteName="Login" screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="SignUp" component={SignUpScreen} />
        <Stack.Screen name="Dashboard" component={DashboardScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Jobs" component={DashboardScreen} />
        
        {/* Ensure CalendarScreen re-renders on theme change */}
        <Stack.Screen 
          name="Calendar" 
          component={CalendarScreen} 
          key={theme.mode} 
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

// 🔹 Wrap everything in ThemeProvider
export default function App() {
  // Request notification permission once on app start
  useEffect(() => {
    async function requestNotifeePermission() {
      await notifee.requestPermission();
    }
    requestNotifeePermission();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <AppNavigator />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}