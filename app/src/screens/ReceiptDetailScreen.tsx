import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
  Alert,
  Modal,
} from "react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RouteProp } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { ReceiptStackParamList } from "../types/navigation";
import { useAuth } from "../hooks/use-auth";
import { useReceiptDetail } from "../hooks/use-receipt-detail";
import {
  deleteReceipt,
  reprocessReceipt,
} from "../services/receipt-service";

type Props = {
  navigation: NativeStackNavigationProp<ReceiptStackParamList, "ReceiptDetail">;
  route: RouteProp<ReceiptStackParamList, "ReceiptDetail">;
};

export default function ReceiptDetailScreen({ navigation, route }: Props) {
  const { receiptId } = route.params;
  const { user } = useAuth();
  const { receipt, items, loading, error } = useReceiptDetail(
    user?.uid,
    receiptId
  );
  const [imageModalVisible, setImageModalVisible] = useState(false);
  const [reprocessing, setReprocessing] = useState(false);

  const formatCurrency = (amount: number | null, currency = "GBP") => {
    if (amount === null) return "--";
    const symbol = currency === "GBP" ? "\u00a3" : currency === "EUR" ? "\u20ac" : "$";
    return `${symbol}${amount.toFixed(2)}`;
  };

  const handleDelete = () => {
    Alert.alert(
      "Delete Receipt",
      "This will permanently delete this receipt and its image. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            if (!user) return;
            try {
              await deleteReceipt(user.uid, receiptId);
              navigation.goBack();
            } catch (err) {
              Alert.alert("Error", "Failed to delete receipt.");
            }
          },
        },
      ]
    );
  };

  const handleReprocess = async () => {
    setReprocessing(true);
    try {
      const result = await reprocessReceipt(receiptId);
      if (!result.success) {
        Alert.alert("Error", result.error || "Reprocessing failed.");
      }
    } catch (err) {
      Alert.alert("Error", "Failed to reprocess receipt.");
    } finally {
      setReprocessing(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#e94560" />
      </View>
    );
  }

  if (error || !receipt) {
    return (
      <View style={styles.centered}>
        <Ionicons name="alert-circle" size={48} color="#e94560" />
        <Text style={styles.errorText}>{error || "Receipt not found"}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.storeName}>
            {receipt.storeName || "Unknown Store"}
          </Text>
          {receipt.storeAddress && (
            <Text style={styles.storeAddress}>{receipt.storeAddress}</Text>
          )}
          {receipt.date && (
            <Text style={styles.date}>
              {receipt.date}
              {receipt.time ? ` at ${receipt.time}` : ""}
            </Text>
          )}
        </View>

        {/* Status banner for processing/failed */}
        {receipt.status === "processing" && (
          <View style={[styles.statusBanner, { backgroundColor: "#f0a50020" }]}>
            <ActivityIndicator size="small" color="#f0a500" />
            <Text style={[styles.statusText, { color: "#f0a500" }]}>
              Processing your receipt...
            </Text>
          </View>
        )}

        {receipt.status === "failed" && (
          <View style={[styles.statusBanner, { backgroundColor: "#e9456020" }]}>
            <Ionicons name="alert-circle" size={20} color="#e94560" />
            <Text style={[styles.statusText, { color: "#e94560" }]}>
              {receipt.errorMessage || "Processing failed"}
            </Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={handleReprocess}
              disabled={reprocessing}
            >
              {reprocessing ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.retryText}>Retry</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Receipt image preview */}
        <TouchableOpacity
          style={styles.imagePreview}
          onPress={() => setImageModalVisible(true)}
        >
          <Image
            source={{ uri: receipt.imageUrl }}
            style={styles.thumbnail}
            resizeMode="cover"
          />
          <View style={styles.imageOverlay}>
            <Ionicons name="expand" size={20} color="#fff" />
            <Text style={styles.imageOverlayText}>View Full Image</Text>
          </View>
        </TouchableOpacity>

        {/* Line items */}
        {items.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Items</Text>
            {items.map((item) => (
              <View key={item.id} style={styles.lineItem}>
                <View style={styles.lineItemLeft}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  {item.quantity > 1 && (
                    <Text style={styles.itemQty}>
                      {item.quantity} x {formatCurrency(item.unitPrice, receipt.currency)}
                    </Text>
                  )}
                </View>
                <Text style={styles.itemPrice}>
                  {formatCurrency(item.totalPrice, receipt.currency)}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Totals */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Summary</Text>

          {receipt.subtotal !== null && (
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Subtotal</Text>
              <Text style={styles.totalValue}>
                {formatCurrency(receipt.subtotal, receipt.currency)}
              </Text>
            </View>
          )}

          {receipt.tax !== null && (
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>VAT / Tax</Text>
              <Text style={styles.totalValue}>
                {formatCurrency(receipt.tax, receipt.currency)}
              </Text>
            </View>
          )}

          <View style={[styles.totalRow, styles.grandTotalRow]}>
            <Text style={styles.grandTotalLabel}>Total</Text>
            <Text style={styles.grandTotalValue}>
              {formatCurrency(receipt.total, receipt.currency)}
            </Text>
          </View>

          {receipt.paymentMethod && (
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Paid with</Text>
              <Text style={styles.totalValue}>{receipt.paymentMethod}</Text>
            </View>
          )}
        </View>

        {/* Barcode scanner link */}
        <TouchableOpacity
          style={styles.barcodeButton}
          onPress={() =>
            navigation.navigate("BarcodeScanner", { receiptId })
          }
        >
          <Ionicons name="barcode" size={24} color="#e94560" />
          <Text style={styles.barcodeButtonText}>Scan Barcode for Returns</Text>
          <Ionicons name="chevron-forward" size={20} color="#666" />
        </TouchableOpacity>

        {/* Confidence score */}
        {receipt.confidence > 0 && (
          <Text style={styles.confidenceText}>
            OCR confidence: {(receipt.confidence * 100).toFixed(0)}%
          </Text>
        )}

        {/* Delete */}
        <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
          <Ionicons name="trash" size={20} color="#e94560" />
          <Text style={styles.deleteText}>Delete Receipt</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Full image modal */}
      <Modal
        visible={imageModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setImageModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <TouchableOpacity
            style={styles.modalClose}
            onPress={() => setImageModalVisible(false)}
          >
            <Ionicons name="close" size={32} color="#fff" />
          </TouchableOpacity>
          <Image
            source={{ uri: receipt.imageUrl }}
            style={styles.fullImage}
            resizeMode="contain"
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1a1a2e",
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#1a1a2e",
  },
  errorText: {
    color: "#e94560",
    marginTop: 12,
    fontSize: 16,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  header: {
    alignItems: "center",
    marginBottom: 20,
  },
  storeName: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "700",
  },
  storeAddress: {
    color: "#888",
    fontSize: 14,
    marginTop: 4,
    textAlign: "center",
  },
  date: {
    color: "#aaa",
    fontSize: 14,
    marginTop: 4,
  },
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
    gap: 8,
  },
  statusText: {
    flex: 1,
    fontSize: 14,
  },
  retryButton: {
    backgroundColor: "#e94560",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 8,
  },
  retryText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 13,
  },
  imagePreview: {
    height: 200,
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 20,
  },
  thumbnail: {
    width: "100%",
    height: "100%",
  },
  imageOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
    padding: 8,
    gap: 6,
  },
  imageOverlayText: {
    color: "#fff",
    fontSize: 13,
  },
  section: {
    backgroundColor: "#16213e",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    color: "#888",
    fontSize: 13,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 12,
  },
  lineItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#1a1a2e",
  },
  lineItemLeft: {
    flex: 1,
    marginRight: 12,
  },
  itemName: {
    color: "#fff",
    fontSize: 15,
  },
  itemQty: {
    color: "#888",
    fontSize: 13,
    marginTop: 2,
  },
  itemPrice: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  totalLabel: {
    color: "#888",
    fontSize: 15,
  },
  totalValue: {
    color: "#fff",
    fontSize: 15,
  },
  grandTotalRow: {
    borderTopWidth: 1,
    borderTopColor: "#2a2a4a",
    marginTop: 8,
    paddingTop: 12,
  },
  grandTotalLabel: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },
  grandTotalValue: {
    color: "#4ecca3",
    fontSize: 18,
    fontWeight: "700",
  },
  barcodeButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#16213e",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    gap: 12,
  },
  barcodeButtonText: {
    flex: 1,
    color: "#fff",
    fontSize: 15,
  },
  confidenceText: {
    color: "#555",
    fontSize: 12,
    textAlign: "center",
    marginBottom: 16,
  },
  deleteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    gap: 8,
  },
  deleteText: {
    color: "#e94560",
    fontSize: 15,
    fontWeight: "600",
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
  },
  modalClose: {
    position: "absolute",
    top: 50,
    right: 20,
    zIndex: 10,
    padding: 8,
  },
  fullImage: {
    width: "100%",
    height: "100%",
  },
});
