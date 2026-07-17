import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../hooks/use-auth";

export default function SettingsScreen() {
  const { user, signOut } = useAuth();

  const handleSignOut = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: signOut },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.profileSection}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={32} color="#e94560" />
        </View>
        <Text style={styles.email}>{user?.email}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>

        <TouchableOpacity style={styles.row}>
          <Ionicons name="shield-checkmark" size={22} color="#4ecca3" />
          <View style={styles.rowContent}>
            <Text style={styles.rowTitle}>Privacy & Data</Text>
            <Text style={styles.rowSubtitle}>
              Your data is stored securely in Firebase. Receipt images are only
              accessible to you.
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.row}>
          <Ionicons name="document-text" size={22} color="#f0a500" />
          <View style={styles.rowContent}>
            <Text style={styles.rowTitle}>GDPR Data Request</Text>
            <Text style={styles.rowSubtitle}>
              Request a copy of all your stored data
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.row}>
          <Ionicons name="trash" size={22} color="#e94560" />
          <View style={styles.rowContent}>
            <Text style={styles.rowTitle}>Delete All Data</Text>
            <Text style={styles.rowSubtitle}>
              Permanently delete your account and all receipts
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>
        <View style={styles.row}>
          <Ionicons name="information-circle" size={22} color="#888" />
          <View style={styles.rowContent}>
            <Text style={styles.rowTitle}>Version</Text>
            <Text style={styles.rowSubtitle}>1.0.0</Text>
          </View>
        </View>
      </View>

      <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
        <Ionicons name="log-out" size={22} color="#e94560" />
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1a1a2e",
    padding: 16,
  },
  profileSection: {
    alignItems: "center",
    paddingVertical: 24,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#16213e",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  email: {
    color: "#fff",
    fontSize: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: "#888",
    fontSize: 13,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#16213e",
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    gap: 12,
  },
  rowContent: {
    flex: 1,
  },
  rowTitle: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
  rowSubtitle: {
    color: "#888",
    fontSize: 13,
    marginTop: 2,
  },
  signOutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    gap: 8,
    marginTop: "auto",
  },
  signOutText: {
    color: "#e94560",
    fontSize: 16,
    fontWeight: "600",
  },
});
