import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Clipboard,
} from "react-native";
import { BarCodeScanner, BarCodeScannerResult } from "expo-barcode-scanner";
import { Ionicons } from "@expo/vector-icons";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RouteProp } from "@react-navigation/native";
import { ReceiptStackParamList } from "../types/navigation";

type Props = {
  navigation: NativeStackNavigationProp<ReceiptStackParamList, "BarcodeScanner">;
  route: RouteProp<ReceiptStackParamList, "BarcodeScanner">;
};

export default function BarcodeScannerScreen({ navigation }: Props) {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scanned, setScanned] = useState(false);
  const [scannedData, setScannedData] = useState<string | null>(null);
  const [scannedType, setScannedType] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { status } = await BarCodeScanner.requestPermissionsAsync();
      setHasPermission(status === "granted");
    })();
  }, []);

  const handleBarCodeScanned = ({ type, data }: BarCodeScannerResult) => {
    setScanned(true);
    setScannedData(data);
    setScannedType(type);
  };

  const copyToClipboard = () => {
    if (scannedData) {
      Clipboard.setString(scannedData);
      Alert.alert("Copied", "Barcode data copied to clipboard.");
    }
  };

  if (hasPermission === null) {
    return (
      <View style={styles.centered}>
        <Text style={styles.text}>Requesting camera permission...</Text>
      </View>
    );
  }

  if (hasPermission === false) {
    return (
      <View style={styles.centered}>
        <Ionicons name="camera-outline" size={64} color="#666" />
        <Text style={styles.text}>Camera permission is required to scan barcodes</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <BarCodeScanner
        onBarCodeScanned={scanned ? undefined : handleBarCodeScanned}
        style={styles.scanner}
      >
        {!scanned && (
          <View style={styles.overlay}>
            <View style={styles.scanArea}>
              <View style={[styles.corner, styles.topLeft]} />
              <View style={[styles.corner, styles.topRight]} />
              <View style={[styles.corner, styles.bottomLeft]} />
              <View style={[styles.corner, styles.bottomRight]} />
            </View>
            <Text style={styles.scanText}>
              Point camera at barcode on receipt
            </Text>
          </View>
        )}
      </BarCodeScanner>

      {scanned && scannedData && (
        <View style={styles.resultPanel}>
          <Text style={styles.resultTitle}>Barcode Scanned</Text>
          <Text style={styles.resultType}>
            Type: {scannedType || "Unknown"}
          </Text>
          <Text style={styles.resultData} selectable>
            {scannedData}
          </Text>

          <View style={styles.resultActions}>
            <TouchableOpacity
              style={styles.resultButton}
              onPress={copyToClipboard}
            >
              <Ionicons name="copy" size={20} color="#fff" />
              <Text style={styles.resultButtonText}>Copy</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.resultButton, styles.scanAgainButton]}
              onPress={() => {
                setScanned(false);
                setScannedData(null);
              }}
            >
              <Ionicons name="scan" size={20} color="#fff" />
              <Text style={styles.resultButtonText}>Scan Again</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#1a1a2e",
    padding: 24,
  },
  text: {
    color: "#aaa",
    fontSize: 16,
    textAlign: "center",
    marginTop: 16,
  },
  scanner: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  scanArea: {
    width: 280,
    height: 160,
    position: "relative",
  },
  corner: {
    position: "absolute",
    width: 30,
    height: 30,
    borderColor: "#e94560",
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
  },
  scanText: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 14,
    marginTop: 20,
  },
  resultPanel: {
    backgroundColor: "#16213e",
    padding: 24,
    paddingBottom: 40,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  resultTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 8,
  },
  resultType: {
    color: "#888",
    fontSize: 13,
    marginBottom: 8,
  },
  resultData: {
    color: "#4ecca3",
    fontSize: 18,
    fontFamily: "monospace",
    marginBottom: 20,
  },
  resultActions: {
    flexDirection: "row",
    gap: 12,
  },
  resultButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2a2a4a",
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  scanAgainButton: {
    backgroundColor: "#e94560",
  },
  resultButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
});
