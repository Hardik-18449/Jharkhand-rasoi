/**
 * Native replacement for the web ImageSourcePicker / <input type="file">: asks Camera or Gallery, returns an
 * upload-ready file object { uri, name, type, size } (or null when cancelled). Gallery uses the Android system photo
 * picker, which needs no storage permission (media permissions are blocked in app.config.js).
 */
import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { toast } from "./toast";

const MAX_BYTES = 5 * 1024 * 1024;

export async function launchPicker(source, { aspect, allowsEditing = true, quality = 0.7 } = {}) {
  try {
    if (source === "camera") {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        toast.error("Camera permission denied");
        return null;
      }
    }
    const opts = { mediaTypes: ["images"], quality, allowsEditing, ...(aspect ? { aspect } : {}) };
    const res = source === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const a = !res.canceled ? res.assets?.[0] : null;
    if (!a?.uri) return null;
    if (a.fileSize && a.fileSize > MAX_BYTES) {
      toast.error("Image size exceeds 5MB limit.");
      return null;
    }
    const ext = (a.mimeType?.split("/")[1] || a.uri.split(".").pop() || "jpg").toLowerCase().replace("jpeg", "jpg");
    return { uri: a.uri, name: a.fileName || `image-${Date.now()}.${ext}`, type: a.mimeType || `image/${ext === "jpg" ? "jpeg" : ext}`, size: a.fileSize };
  } catch {
    toast.error("Failed to open image picker");
    return null;
  }
}

/** Shows "Take photo / Choose from gallery" and resolves with the picked file (or null). */
export function pickImage(options = {}) {
  return new Promise((resolve) => {
    Alert.alert(options.title || "Select image", undefined, [
      { text: "Camera", onPress: () => launchPicker("camera", options).then(resolve) },
      { text: "Gallery", onPress: () => launchPicker("library", options).then(resolve) },
      { text: "Cancel", style: "cancel", onPress: () => resolve(null) },
    ], { cancelable: true, onDismiss: () => resolve(null) });
  });
}
