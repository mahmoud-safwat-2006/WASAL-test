import { doc, getDoc } from "firebase/firestore";
import { isPointInPolygon } from "geolib";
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

function validCoordinate(value, min, max) {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );
}

export function getServiceAreaPolygons(serviceableArea) {
  if (!Array.isArray(serviceableArea) || serviceableArea.length === 0) {
    return null;
  }
  const polygons = Array.isArray(serviceableArea[0])
    ? serviceableArea
    : [serviceableArea];
  if (polygons.length > 10) return null;

  const vertexCount = polygons.reduce(
    (total, polygon) => total + (Array.isArray(polygon) ? polygon.length : 0),
    0
  );
  if (vertexCount > 100) return null;

  const valid = polygons.every(
    (polygon) =>
      Array.isArray(polygon) &&
      polygon.length >= 3 &&
      polygon.every(
        (point) =>
          point &&
          validCoordinate(point.latitude, -90, 90) &&
          validCoordinate(point.longitude, -180, 180)
      )
  );

  return valid ? polygons : null;
}

export function isPointInServiceArea(point, serviceableArea) {
  if (
    !point ||
    !validCoordinate(point.latitude, -90, 90) ||
    !validCoordinate(point.longitude, -180, 180)
  ) {
    return false;
  }
  const polygons = getServiceAreaPolygons(serviceableArea);
  if (!polygons) return false;
  return polygons.some((polygon) =>
    isPointInPolygon(
      { latitude: point.latitude, longitude: point.longitude },
      polygon
    )
  );
}

export async function loadDeliverySettings() {
  const snapshot = await getDoc(doc(db, "platformSettings", "delivery"));
  if (!snapshot.exists()) {
    return DEFAULT_DELIVERY_SETTINGS;
  }

  const data = snapshot.data();
  const deliveryFee = data.deliveryFee ?? DEFAULT_DELIVERY_SETTINGS.deliveryFee;
  const serviceableArea =
    data.serviceableArea ?? DEFAULT_DELIVERY_SETTINGS.serviceableArea;
  const polygons = getServiceAreaPolygons(serviceableArea);

  if (
    typeof deliveryFee !== "number" ||
    !Number.isFinite(deliveryFee) ||
    deliveryFee < 0 ||
    deliveryFee > 100000 ||
    !polygons
  ) {
    throw new Error("The saved delivery settings are invalid.");
  }

  return { deliveryFee, serviceableArea };
}