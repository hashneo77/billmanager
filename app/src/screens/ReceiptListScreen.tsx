import React from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { ReceiptStackParamList } from "../types/navigation";
import { Receipt } from "../types/receipt";
import { useAuth } from "../hooks/use-auth";
import { useReceipts } from "../hooks/use-receipts";

type Props = {
  navigation: NativeStackNavigationProp<ReceiptStackParamList, "ReceiptList">;
};

function StatusBadge({ status }: { status: Receipt["status"] }) {
  const config = {
    processing: { color: "#f0a500", icon: "time" as const, label: "Processing" },
    completed: { color: "#4ecca3", icon: "checkmark-circle" as const, label: "Done" },
    failed: { color: "#e94560", icon: "alert-circle" as const, label: "Failed" },
  };

  const { color, icon, label } = config[status];

  return (
    <View style={[styles.badge, { backgroundColor: `${color}20` }]}>
      <Ionicons name={icon} size={14} color={color} />
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

function ReceiptCard({
  receipt,
  onPress,
}: {
  receipt: Receipt;
  onPress: () => void;
}) {
  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "Date unknown";
    const [year, month, day] = dateStr.split("-");
    return `${day}/${month}/${year}`;
  };

  const formatCurrency = (amount: number | null, currency: string) => {
    if (amount === null) return "--";
    const symbol = currency === "GBP" ? "\u00a3" : currency === "EUR" ? "\u20ac" : "$";
    return `${symbol}${amount.toFixed(2)}`;
  };

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.cardLeft}>
        <View style={styles.storeIcon}>
          <Ionicons name="receipt" size={24} color="#e94560" />
        </View>
      </View>

      <View style={styles.cardCenter}>
        <Text style={styles.storeName} numberOfLines={1}>
          {receipt.storeName || "Unknown Store"}
        </Text>
        <Text style={styles.date}>{formatDate(receipt.date)}</Text>
        {receipt.itemCount > 0 && (
          <Text style={styles.itemCount}>
            {receipt.itemCount} item{receipt.itemCount !== 1 ? "s" : ""}
          </Text>
        )}
      </View>

      <View style={styles.cardRight}>
        <Text style={styles.total}>
          {formatCurrency(receipt.total, receipt.currency)}
        </Text>
        <StatusBadge status={receipt.status} />
      </View>
    </TouchableOpacity>
  );
}

export default function ReceiptListScreen({ navigation }: Props) {
  const { user } = useAuth();
  const { receipts, loading, error } = useReceipts(user?.uid);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#e94560" />
        <Text style={styles.loadingText}>Loading receipts...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Ionicons name="alert-circle" size={48} color="#e94560" />
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  if (receipts.length === 0) {
    return (
      <View style={styles.centered}>
        <Ionicons name="receipt-outline" size={64} color="#444" />
        <Text style={styles.emptyTitle}>No receipts yet</Text>
        <Text style={styles.emptySubtitle}>
          Take a photo of a receipt to get started
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={receipts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ReceiptCard
            receipt={item}
            onPress={() =>
              navigation.navigate("ReceiptDetail", { receiptId: item.id })
            }
          />
        )}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={false}
            tintColor="#e94560"
            colors={["#e94560"]}
          />
        }
      />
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
    padding: 24,
  },
  loadingText: {
    color: "#aaa",
    marginTop: 12,
    fontSize: 16,
  },
  errorText: {
    color: "#e94560",
    marginTop: 12,
    fontSize: 16,
    textAlign: "center",
  },
  emptyTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "600",
    marginTop: 16,
  },
  emptySubtitle: {
    color: "#888",
    fontSize: 14,
    marginTop: 8,
    textAlign: "center",
  },
  list: {
    padding: 16,
  },
  card: {
    flexDirection: "row",
    backgroundColor: "#16213e",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: "center",
  },
  cardLeft: {
    marginRight: 12,
  },
  storeIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#1a1a2e",
    justifyContent: "center",
    alignItems: "center",
  },
  cardCenter: {
    flex: 1,
  },
  storeName: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  date: {
    color: "#888",
    fontSize: 13,
    marginTop: 2,
  },
  itemCount: {
    color: "#666",
    fontSize: 12,
    marginTop: 2,
  },
  cardRight: {
    alignItems: "flex-end",
  },
  total: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "600",
    marginLeft: 4,
  },
});
