import React, { useState, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Image,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../hooks/use-auth";
import { uploadReceiptBlob } from "../services/receipt-service";

export default function CameraScreen() {
  const { user } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [photo, setPhoto] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const cameraRef = useRef<CameraView>(null);

  if (!permission) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#e94560" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.centered}>
        <Ionicons name="camera-outline" size={64} color="#666" />
        <Text style={styles.permissionText}>
          Camera access is needed to scan receipts
        </Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const takePicture = async () => {
    if (!cameraRef.current) return;

    try {
      const result = await cameraRef.current.takePictureAsync({
        quality: 0.8,
      });
      if (result) {
        // Compress and resize for optimal OCR + storage
        const manipulated = await ImageManipulator.manipulateAsync(
          result.uri,
          [{ resize: { width: 1200 } }],
          { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG }
        );
        setPhoto(manipulated.uri);
      }
    } catch (error) {
      Alert.alert("Error", "Failed to take photo. Please try again.");
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      const manipulated = await ImageManipulator.manipulateAsync(
        result.assets[0].uri,
        [{ resize: { width: 1200 } }],
        { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG }
      );
      setPhoto(manipulated.uri);
    }
  };

  const uploadPhoto = async () => {
    if (!photo || !user) return;

    setUploading(true);
    setUploadProgress(0);

    try {
      const response = await fetch(photo);
      const blob = await response.blob();

      await uploadReceiptBlob(user.uid, blob, "receipt.jpg", (progress) => {
        setUploadProgress(progress);
      });

      Alert.alert(
        "Uploaded",
        "Your receipt is being processed. You'll see it in your receipts list shortly.",
        [{ text: "OK", onPress: () => setPhoto(null) }]
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Upload failed.";
      Alert.alert("Upload Failed", message);
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  // Photo preview mode
  if (photo) {
    return (
      <View style={styles.container}>
        <Image source={{ uri: photo }} style={styles.preview} />

        {uploading ? (
          <View style={styles.uploadingOverlay}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={styles.uploadText}>
              Uploading... {Math.round(uploadProgress)}%
            </Text>
            <View style={styles.progressBar}>
              <View
                style={[styles.progressFill, { width: `${uploadProgress}%` }]}
              />
            </View>
          </View>
        ) : (
          <View style={styles.previewActions}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => setPhoto(null)}
            >
              <Ionicons name="close" size={28} color="#fff" />
              <Text style={styles.actionText}>Retake</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, styles.uploadButton]}
              onPress={uploadPhoto}
            >
              <Ionicons name="cloud-upload" size={28} color="#fff" />
              <Text style={styles.actionText}>Upload</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }

  // Camera mode
  return (
    <View style={styles.container}>
      <CameraView style={styles.camera} ref={cameraRef} facing="back">
        <View style={styles.cameraOverlay}>
          {/* Receipt guide frame */}
          <View style={styles.guideFrame}>
            <Text style={styles.guideText}>
              Position receipt within the frame
            </Text>
          </View>
        </View>

        <View style={styles.cameraControls}>
          <TouchableOpacity style={styles.controlButton} onPress={pickImage}>
            <Ionicons name="images" size={28} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.captureButton}
            onPress={takePicture}
          >
            <View style={styles.captureInner} />
          </TouchableOpacity>

          <View style={styles.controlButton} />
        </View>
      </CameraView>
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
  permissionText: {
    color: "#aaa",
    fontSize: 16,
    textAlign: "center",
    marginVertical: 16,
  },
  button: {
    backgroundColor: "#e94560",
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  guideFrame: {
    width: "85%",
    aspectRatio: 0.65,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.4)",
    borderRadius: 12,
    borderStyle: "dashed",
    justifyContent: "flex-end",
    alignItems: "center",
    paddingBottom: 16,
  },
  guideText: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 14,
  },
  cameraControls: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingBottom: 40,
    paddingHorizontal: 24,
  },
  controlButton: {
    width: 48,
    height: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  captureButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },
  captureInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#fff",
  },
  preview: {
    flex: 1,
    resizeMode: "contain",
  },
  previewActions: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 24,
    paddingHorizontal: 16,
    backgroundColor: "#1a1a2e",
  },
  actionButton: {
    alignItems: "center",
    padding: 12,
  },
  uploadButton: {
    backgroundColor: "#e94560",
    borderRadius: 12,
    paddingHorizontal: 32,
  },
  actionText: {
    color: "#fff",
    fontSize: 14,
    marginTop: 4,
  },
  uploadingOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0,0,0,0.8)",
    padding: 24,
    alignItems: "center",
  },
  uploadText: {
    color: "#fff",
    fontSize: 16,
    marginTop: 12,
  },
  progressBar: {
    width: "100%",
    height: 4,
    backgroundColor: "#333",
    borderRadius: 2,
    marginTop: 12,
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#e94560",
    borderRadius: 2,
  },
});
