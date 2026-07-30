import React from 'react'
import { NavigationContainer, useNavigation } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { MaterialIcons } from '@expo/vector-icons'
import { TouchableOpacity, View } from 'react-native'

import { Colors, Radii, Spacing, TAB_BAR_HEIGHT, MINI_PLAYER_HEIGHT, BorderWidths } from '../constants/theme'
import { useAuthStore } from '../stores/authStore'
import { usePlayerStore } from '../stores/playerStore'
import { MiniPlayer } from '../components/MiniPlayer'

// Auth screens
import { LoginScreen } from '../screens/LoginScreen'
import { SignupScreen } from '../screens/SignupScreen'

// Tab screens
import { HomeScreen } from '../screens/HomeScreen'
import { SearchScreen } from '../screens/SearchScreen'
import { LibraryScreen } from '../screens/LibraryScreen'
import { DownloadsScreen } from '../screens/DownloadsScreen'
import { SettingsScreen } from '../screens/SettingsScreen'

// Library sub-screens
import { FavoritesScreen } from '../screens/FavoritesScreen'
import { HistoryScreen } from '../screens/HistoryScreen'
import { PlaylistListScreen } from '../screens/PlaylistListScreen'
import { PlaylistDetailScreen } from '../screens/PlaylistDetailScreen'

// Full player
import { FullPlayerScreen } from '../screens/FullPlayerScreen'

const Stack = createNativeStackNavigator()
const Tab = createBottomTabNavigator()

// ─── Auth stack ──────────────────────────────────────────────────────────────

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
    </Stack.Navigator>
  )
}

// ─── Library stack ───────────────────────────────────────────────────────────

function LibraryStack() {
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen name="Library" component={LibraryScreen} options={{ title: 'Library' }} />
      <Stack.Screen name="Favorites" component={FavoritesScreen} options={{ title: 'Favorites' }} />
      <Stack.Screen name="History" component={HistoryScreen} options={{ title: 'History' }} />
      <Stack.Screen name="PlaylistList" component={PlaylistListScreen} options={{ title: 'Playlists', headerShown: false }} />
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

// ─── Bottom tab navigator ────────────────────────────────────────────────────

function TabNavigator() {
  const { queue, currentIndex } = usePlayerStore()
  const navigation = useNavigation<any>()
  const currentTrack = currentIndex >= 0 ? queue[currentIndex] : null

  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          ...screenOptions,
          tabBarIcon: ({ color, size }) => {
            const icons: Record<string, keyof typeof MaterialIcons.glyphMap> = {
              Home:        'home',
              Search:      'search',
              LibraryTab:  'library-music',
              Downloads:   'download',
              Settings:    'settings',
            }
            return <MaterialIcons name={icons[route.name] ?? 'circle'} size={size} color={color} />
          },
          tabBarActiveTintColor: Colors.accent,
          tabBarInactiveTintColor: Colors.textTertiary,
          tabBarStyle: {
            backgroundColor: Colors.white,
            borderTopWidth: BorderWidths.base,
            borderTopColor: Colors.black,
            height: TAB_BAR_HEIGHT,
            paddingBottom: 8,
          },
          tabBarLabelStyle: { fontSize: 10 },
        })}
      >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Home', headerShown: false }} />
        <Tab.Screen name="Search" component={SearchScreen} options={{ title: 'Search', headerShown: false }} />
        <Tab.Screen name="LibraryTab" component={LibraryStack} options={{ title: 'Library', headerShown: false }} />
        <Tab.Screen name="Downloads" component={DownloadsScreen} options={{ title: 'Downloads', headerShown: false }} />
        <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings', headerShown: false }} />
      </Tab.Navigator>

      {/* Mini player floats above the tab bar */}
      {currentTrack && (
        <MiniPlayer onPress={() => navigation.navigate('FullPlayer')} />
      )}
    </View>
  )
}

// ─── Root navigator (handles full-screen player modal) ───────────────────────

function AppNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.bgBase } }}>
      <Stack.Screen name="Tabs" component={TabNavigator} />
      <Stack.Screen
        name="FullPlayer"
        component={FullPlayerScreen}
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
    </Stack.Navigator>
  )
}

// ─── Root ────────────────────────────────────────────────────────────────────

export function Navigation() {
  const user = useAuthStore((s) => s.user)
  const isInitialized = useAuthStore((s) => s.isInitialized)

  if (!isInitialized) return null

  return (
    <NavigationContainer
      theme={{
        dark: true,
        colors: {
          primary: Colors.accent,
          background: Colors.bgBase,
          card: Colors.white,
          text: Colors.textPrimary,
          border: Colors.black,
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
      {user ? <AppNavigator /> : <AuthStack />}
    </NavigationContainer>
  )
}

// Shared header styles
const screenOptions = {
  headerStyle: { backgroundColor: Colors.white, borderBottomWidth: BorderWidths.base, borderBottomColor: Colors.black },
  headerTintColor: Colors.textPrimary,
  headerTitleStyle: { fontWeight: '600' as const, color: Colors.textPrimary },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: Colors.bgBase },
}
