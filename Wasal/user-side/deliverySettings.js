import { doc, getDoc } from "firebase/firestore";
import { db } from "./firebase";

export const DEFAULT_DELIVERY_SETTINGS = {
  deliveryFee: 40,
  serviceableArea: [
    { latitude: 27.45806, longitude: 94.86509 },
    { latitude: 27.43221, longitude: 94.87659 },
    { latitude: 27.42663, longitude: 94.88422 },
    { latitude: 27.42913, longitude: 94.89302 },
    { latitude: 27.43654, longitude: 94.91953 },
    { latitude: 27.46781, longitude: 94.95493 },
    { latitude: 27.50657, longitude: 94.95214 },
    { latitude: 27.50187, longitude: 94.93244 },
    { latitude: 27.49088, longitude: 94.91515 },
    { latitude: 27.46932, longitude: 94.87897 },
  ],
};

export async function loadDeliverySettings() {
  const snapshot = await getDoc(doc(db, "platformSettings", "delivery"));
  if (!snapshot.exists()) {
    return DEFAULT_DELIVERY_SETTINGS;
  }

  const data = snapshot.data();
  const deliveryFee = data.deliveryFee ?? DEFAULT_DELIVERY_SETTINGS.deliveryFee;
  const serviceableArea =
    data.serviceableArea ?? DEFAULT_DELIVERY_SETTINGS.serviceableArea;
  const validArea =
    Array.isArray(serviceableArea) &&
    serviceableArea.length >= 3 &&
    serviceableArea.every(
      (point) =>
        point &&
        typeof point.latitude === "number" &&
        Number.isFinite(point.latitude) &&
        point.latitude >= -90 &&
        point.latitude <= 90 &&
        typeof point.longitude === "number" &&
        Number.isFinite(point.longitude) &&
        point.longitude >= -180 &&
        point.longitude <= 180
    );

  if (
    typeof deliveryFee !== "number" ||
    !Number.isFinite(deliveryFee) ||
    deliveryFee < 0 ||
    !validArea
  ) {
    throw new Error("The saved delivery settings are invalid.");
  }

  return { deliveryFee, serviceableArea };
}
