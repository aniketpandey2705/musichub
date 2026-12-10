import React from 'react'
import { NavigationContainer, useNavigation } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { MaterialIcons } from '@expo/vector-icons'
import { View, StyleSheet, Platform } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BlurView } from 'expo-blur'

import {
  Colors,
  Radii,
  Spacing,
  TAB_BAR_HEIGHT,
  MINI_PLAYER_HEIGHT,
  MINI_PLAYER_MARGIN,
  Shadows,
  FontSizes,
  FontWeights,
} from '../constants/theme'
import { useAuthStore } from '../stores/authStore'
import { usePlayerStore } from '../stores/playerStore'
import { MiniPlayer } from '../components/MiniPlayer'
import { ServiceStatusBanner } from '../components/ServiceStatusBanner'

// Auth screens
import { SplashScreen } from '../screens/SplashScreen'
import { LoginScreen } from '../screens/LoginScreen'
import { SignupScreen } from '../screens/SignupScreen'
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen'
import { LegalScreen } from '../screens/LegalScreen'

// Tab screens
import { HomeScreen } from '../screens/HomeScreen'
import { SearchScreen } from '../screens/SearchScreen'
import { SettingsScreen } from '../screens/SettingsScreen'

// Library stack
import { LibraryScreen } from '../screens/LibraryScreen'
import { FavoritesScreen } from '../screens/FavoritesScreen'
import { DownloadsScreen } from '../screens/DownloadsScreen'
import { HistoryScreen } from '../screens/HistoryScreen'
import { TopArtistsScreen } from '../screens/TopArtistsScreen'
import { MadeForYouScreen } from '../screens/MadeForYouScreen'
import { PlaylistListScreen } from '../screens/PlaylistListScreen'
import { PlaylistDetailScreen } from '../screens/PlaylistDetailScreen'
import { StorageDataScreen } from '../screens/StorageDataScreen'
import { PlaybackSettingsScreen } from '../screens/PlaybackSettingsScreen'

// Full player
import { FullPlayerScreen } from '../screens/FullPlayerScreen'

const Stack = createNativeStackNavigator()
const Tab = createBottomTabNavigator()

// ─── Shared dark screen options ────────────────────────────────────────────────

const darkScreenOptions = {
  headerStyle: {
    backgroundColor: Colors.bgBase,
  },
  headerTintColor: Colors.textPrimary,
  headerTitleStyle: {
    fontWeight: FontWeights.semibold as '600',
    color: Colors.textPrimary,
    fontSize: FontSizes.md,
  },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: Colors.bgBase },
  headerBackTitleVisible: false,
}

// ─── Auth stack ───────────────────────────────────────────────────────────────

function AuthStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.bgBase },
        animation: 'fade',
      }}
    >
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="Legal" component={LegalScreen} />
    </Stack.Navigator>
  )
}

// ─── Library stack ────────────────────────────────────────────────────────────

function LibraryStack() {
  return (
    <Stack.Navigator screenOptions={{ ...darkScreenOptions, animation: 'slide_from_right' }}>
      <Stack.Screen name="Library" component={LibraryScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Favorites" component={FavoritesScreen} options={{ title: 'Liked Songs' }} />
      <Stack.Screen name="Downloads" component={DownloadsScreen} options={{ title: 'Downloads' }} />
      <Stack.Screen name="History" component={HistoryScreen} options={{ title: 'History' }} />
      <Stack.Screen name="TopArtists" component={TopArtistsScreen} options={{ title: 'Your Top Artists' }} />
      <Stack.Screen name="MadeForYou" component={MadeForYouScreen} options={{ title: 'Made for You' }} />
      <Stack.Screen name="PlaylistList" component={PlaylistListScreen} options={{ headerShown: false }} />
      <Stack.Screen
        name="PlaylistDetail"
        component={PlaylistDetailScreen}
        options={({ route }: any) => ({
          title: route.params?.title ?? 'Playlist',
          headerShown: false,
        })}
      />
    </Stack.Navigator>
  )
}

// ─── Settings stack ───────────────────────────────────────────────────────────

function SettingsStack() {
  return (
    <Stack.Navigator screenOptions={{ ...darkScreenOptions, animation: 'slide_from_right' }}>
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="StorageData" component={StorageDataScreen} options={{ title: 'Storage & Data' }} />
      <Stack.Screen name="PlaybackSettings" component={PlaybackSettingsScreen} options={{ title: 'Playback' }} />
      <Stack.Screen name="Legal" component={LegalScreen} options={{ headerShown: false }} />
    </Stack.Navigator>
  )
}

// ─── Custom tab bar icon with active indicator ────────────────────────────────

function TabIcon({
  icon,
  focused,
}: {
  icon: keyof typeof MaterialIcons.glyphMap
  focused: boolean
}) {
  return (
    <View style={tabStyles.iconWrap}>
      <MaterialIcons
        name={icon}
        size={24}
        color={focused ? Colors.accent : Colors.textTertiary}
        style={focused ? tabStyles.iconActiveGlow : undefined}
      />
      {focused && <View style={tabStyles.activeDot} />}
    </View>
  )
}

const tabStyles = StyleSheet.create({
  iconWrap: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconActiveGlow: {
    textShadowColor: Colors.accent,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  activeDot: {
    position: 'absolute',
    bottom: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.accent,
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 2,
  },
})

// ─── Bottom tab navigator ─────────────────────────────────────────────────────

function TabNavigator() {
  const navigation = useNavigation<any>()
  const { queue, currentIndex } = usePlayerStore()
  const currentTrack = currentIndex >= 0 ? queue[currentIndex] : null
  const insets = useSafeAreaInsets()

  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        safeAreaInsets={{ bottom: 0, top: 0, left: 0, right: 0 }}
        screenOptions={({ route }) => ({
          ...darkScreenOptions,
          headerShown: false,
          tabBarShowLabel: false,
          animation: 'shift',
          tabBarIcon: ({ focused }) => {
            const icons: Record<string, keyof typeof MaterialIcons.glyphMap> = {
              Home: 'home',
              Search: 'search',
              LibraryTab: 'library-music',
              SettingsTab: 'settings',
            }
            return <TabIcon icon={icons[route.name] ?? 'circle'} focused={focused} />
          },
          tabBarActiveTintColor: Colors.accent,
          tabBarInactiveTintColor: Colors.textTertiary,
          tabBarLabelStyle: {
            fontSize: 10,
            fontWeight: FontWeights.medium as '500',
            marginTop: 2,
          },
          tabBarBackground: () => (
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: '#000000' },
              ]}
            />
          ),
          tabBarStyle: {
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: TAB_BAR_HEIGHT + insets.bottom,
            backgroundColor: '#000000',
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: 'rgba(255,255,255,0.08)',
            elevation: 0, // No shadow for edge-to-edge
            paddingBottom: insets.bottom,
            paddingTop: 0,
          },

          tabBarItemStyle: {
            justifyContent: 'center',
            alignItems: 'center',
            height: TAB_BAR_HEIGHT,
            padding: 0,
            margin: 0,
          },
        })}
      >
        <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Home' }} />
        <Tab.Screen name="Search" component={SearchScreen} options={{ title: 'Search' }} />
        <Tab.Screen name="LibraryTab" component={LibraryStack} options={{ title: 'Library' }} />
        <Tab.Screen name="SettingsTab" component={SettingsStack} options={{ title: 'Profile' }} />
      </Tab.Navigator>

      {/* Mini player floats above the tab bar */}
      {currentTrack && (
        <MiniPlayer onPress={() => navigation.navigate('FullPlayer')} />
      )}
    </View>
  )
}

// ─── Root navigator ────────────────────────────────────────────────────────────

function AppNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.bgBase } }}>
      <Stack.Screen name="Tabs" component={TabNavigator} />
      <Stack.Screen
        name="FullPlayer"
        component={FullPlayerScreen}
        options={{
          presentation: 'transparentModal',
          animation: 'fade_from_bottom',
          contentStyle: { backgroundColor: 'transparent' },
        }}
      />
    </Stack.Navigator>
  )
}

// ─── Root ─────────────────────────────────────────────────────────────────────

export function Navigation() {
  const user = useAuthStore((s) => s.user)
  const isInitialized = useAuthStore((s) => s.isInitialized)

  // Show splash until auth is initialized
  if (!isInitialized) {
    return <SplashScreen />
  }

  return (
    <NavigationContainer
      theme={{
        dark: true,
        colors: {
          primary: Colors.accent,
          background: Colors.bgBase,
          card: Colors.bgBase,
          text: Colors.textPrimary,
          border: Colors.glassBorder,
          notification: Colors.accent,
        },
        fonts: {
          regular: { fontFamily: 'System', fontWeight: '400' },
          medium: { fontFamily: 'System', fontWeight: '500' },
          bold: { fontFamily: 'System', fontWeight: '700' },
          heavy: { fontFamily: 'System', fontWeight: '900' },
        },
      }}
    >
      {/* Global service status banner */}
      <ServiceStatusBanner status="online" />

      {user ? <AppNavigator /> : <AuthStack />}
    </NavigationContainer>
  )
}
