import React from "react";
import { ActivityIndicator, View } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../hooks/use-auth";
import {
  RootStackParamList,
  AuthStackParamList,
  MainTabParamList,
  ReceiptStackParamList,
} from "../types/navigation";

import LoginScreen from "../screens/LoginScreen";
import RegisterScreen from "../screens/RegisterScreen";
import ReceiptListScreen from "../screens/ReceiptListScreen";
import ReceiptDetailScreen from "../screens/ReceiptDetailScreen";
import CameraScreen from "../screens/CameraScreen";
import BarcodeScannerScreen from "../screens/BarcodeScannerScreen";
import SettingsScreen from "../screens/SettingsScreen";

const RootStack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const MainTab = createBottomTabNavigator<MainTabParamList>();
const ReceiptStack = createNativeStackNavigator<ReceiptStackParamList>();

function AuthNavigator() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Register" component={RegisterScreen} />
    </AuthStack.Navigator>
  );
}

function ReceiptNavigator() {
  return (
    <ReceiptStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: "#1a1a2e" },
        headerTintColor: "#fff",
        headerTitleStyle: { fontWeight: "600" },
      }}
    >
      <ReceiptStack.Screen
        name="ReceiptList"
        component={ReceiptListScreen}
        options={{ title: "My Receipts" }}
      />
      <ReceiptStack.Screen
        name="ReceiptDetail"
        component={ReceiptDetailScreen}
        options={{ title: "Receipt" }}
      />
      <ReceiptStack.Screen
        name="BarcodeScanner"
        component={BarcodeScannerScreen}
        options={{ title: "Scan Barcode" }}
      />
    </ReceiptStack.Navigator>
  );
}

function MainNavigator() {
  return (
    <MainTab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
            Receipts: "receipt",
            Camera: "camera",
            Settings: "settings",
          };
          return (
            <Ionicons name={icons[route.name]} size={size} color={color} />
          );
        },
        tabBarActiveTintColor: "#e94560",
        tabBarInactiveTintColor: "#666",
        tabBarStyle: {
          backgroundColor: "#16213e",
          borderTopColor: "#2a2a4a",
        },
        headerShown: false,
      })}
    >
      <MainTab.Screen name="Receipts" component={ReceiptNavigator} />
      <MainTab.Screen
        name="Camera"
        component={CameraScreen}
        options={{ headerShown: false }}
      />
      <MainTab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          headerShown: true,
          headerStyle: { backgroundColor: "#1a1a2e" },
          headerTintColor: "#fff",
        }}
      />
    </MainTab.Navigator>
  );
}

export default function AppNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#1a1a2e",
        }}
      >
        <ActivityIndicator size="large" color="#e94560" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        {user ? (
          <RootStack.Screen name="Main" component={MainNavigator} />
        ) : (
          <RootStack.Screen name="Auth" component={AuthNavigator} />
        )}
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
