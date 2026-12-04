import { doc, getDoc } from "firebase/firestore";
import { isPointInPolygon } from "geolib";
import { db } from "./firebase";

export const DEFAULT_DELIVERY_SETTINGS = {
  deliveryFee: 40,
  serviceableArea: [
    { latitude: 31.65, longitude: 25.0 },
    { latitude: 31.7, longitude: 34.9 },
    { latitude: 29.5, longitude: 35.0 },
    { latitude: 27.8, longitude: 34.5 },
    { latitude: 24.0, longitude: 35.6 },
    { latitude: 22.0, longitude: 36.9 },
    { latitude: 22.0, longitude: 25.0 },
    { latitude: 25.0, longitude: 24.7 },
    { latitude: 29.0, longitude: 24.7 },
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
  const rawFee = data.deliveryFee ?? DEFAULT_DELIVERY_SETTINGS.deliveryFee;
  const deliveryFee =
    typeof rawFee === "number" && Number.isFinite(rawFee)
      ? Math.round(rawFee * 100) / 100
      : NaN;
  const serviceableArea =
    data.serviceableArea ?? DEFAULT_DELIVERY_SETTINGS.serviceableArea;
  const polygons = getServiceAreaPolygons(serviceableArea);

  if (
    !Number.isFinite(deliveryFee) ||
    deliveryFee < 0 ||
    deliveryFee > 100000 ||
    !polygons
  ) {
    throw new Error("The saved delivery settings are invalid.");
  }

  return { deliveryFee, serviceableArea };
}