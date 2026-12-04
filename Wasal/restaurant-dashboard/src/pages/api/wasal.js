import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const COMPANY_ADMIN_EMAIL = "mahmoudsafwat118@gmail.com";
const MAX_QUANTITY_PER_DISH = 50;
const MAX_DELIVERY_FEE = 100000;
const MAX_DISH_PRICE = 1000000;

const DEFAULT_ALLOWED_ORIGINS = new Set([
  "https://wasal-dashboard-omega.vercel.app",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:8081",
  "http://localhost:19006",
]);

const DEFAULT_DELIVERY_SETTINGS = {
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

class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getAllowedOrigin(req) {
  const origin = req.headers?.origin;
  if (typeof origin !== "string" || !origin.trim()) {
    return null;
  }

  const normalizedOrigin = origin.trim();
  if (DEFAULT_ALLOWED_ORIGINS.has(normalizedOrigin)) {
    return normalizedOrigin;
  }

  const host = req.headers?.host;
  if (typeof host === "string" && host.trim()) {
    const cleanHost = host.trim();
    if (
      normalizedOrigin === `https://${cleanHost}` ||
      normalizedOrigin === `http://${cleanHost}`
    ) {
      return normalizedOrigin;
    }
  }

  const extraOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (extraOrigins.includes(normalizedOrigin)) {
    return normalizedOrigin;
  }

  return null;
}

function getServiceAccountFromEnv() {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (rawJson && rawJson.trim()) {
    let parsed;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      throw new ApiError(
        500,
        "functions/internal",
        "Server credentials configuration is invalid."
      );
    }
    if (
      !isPlainObject(parsed) ||
      typeof parsed.project_id !== "string" ||
      !parsed.project_id.trim() ||
      typeof parsed.client_email !== "string" ||
      !parsed.client_email.trim() ||
      typeof parsed.private_key !== "string" ||
      !parsed.private_key.trim()
    ) {
      throw new ApiError(
        500,
        "functions/internal",
        "Server credentials configuration is incomplete."
      );
    }
    parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
    return parsed;
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;
  if (
    typeof projectId === "string" &&
    projectId.trim() &&
    typeof clientEmail === "string" &&
    clientEmail.trim() &&
    typeof privateKey === "string" &&
    privateKey.trim()
  ) {
    return {
      project_id: projectId.trim(),
      client_email: clientEmail.trim(),
      private_key: privateKey.replace(/\\n/g, "\n"),
    };
  }
  return null;
}

function getFirebaseAdmin() {
  if (!getApps().length) {
    const serviceAccount = getServiceAccountFromEnv();
    if (!serviceAccount) {
      throw new ApiError(
        500,
        "functions/internal",
        "Server credentials are not configured."
      );
    }
    initializeApp({ credential: cert(serviceAccount) });
  }
  return {
    adminAuth: getAuth(),
    db: getFirestore(),
  };
}

function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function isConfiguredCompanyAdminEmail(email) {
  return normalizeEmail(email) === COMPANY_ADMIN_EMAIL;
}

function hasCompanyAdminClaims(claims, email) {
  return (
    isConfiguredCompanyAdminEmail(email) &&
    claims?.companyAdmin === true &&
    isConfiguredCompanyAdminEmail(claims.companyAdminEmail)
  );
}

function roundCurrency(value) {
  return Math.round(value * 100) / 100;
}

function toStrictFiniteNumber(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : NaN;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.trim());
    return Number.isFinite(parsed) ? parsed : NaN;
  }
  return NaN;
}

function requiredText(value, label, maxLength) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.trim().length > maxLength
  ) {
    throw new ApiError(400, "functions/invalid-argument", `${label} is invalid.`);
  }
  return value.trim();
}

function requiredDocId(value, label, maxLength = 128) {
  const cleaned = requiredText(value, label, maxLength);
  if (
    cleaned === "." ||
    cleaned === ".." ||
    cleaned.includes("/") ||
    /^__.*__$/.test(cleaned)
  ) {
    throw new ApiError(400, "functions/invalid-argument", `${label} is invalid.`);
  }
  return cleaned;
}

function requiredEmail(value, label) {
  const email = requiredText(value, label, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, "functions/invalid-argument", `${label} is invalid.`);
  }
  return email;
}

function validateOptionalImageUrl(value) {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value !== "string") {
    throw new ApiError(400, "functions/invalid-argument", "Image URL is invalid.");
  }
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.length > 2048) {
    throw new ApiError(400, "functions/invalid-argument", "Image URL is too long.");
  }
  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      parsed.username ||
      parsed.password
    ) {
      throw new Error("Invalid URL");
    }
  } catch {
    throw new ApiError(
      400,
      "functions/invalid-argument",
      "Image URL must be a valid http or https link."
    );
  }
  return trimmed;
}

function validCoordinate(value, minimum, maximum) {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= minimum &&
    value <= maximum
  );
}

function getServiceAreaPolygons(serviceableArea) {
  if (!Array.isArray(serviceableArea) || serviceableArea.length === 0) {
    return null;
  }
  const isMultiPolygon = Array.isArray(serviceableArea[0]);
  const polygons = isMultiPolygon ? serviceableArea : [serviceableArea];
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
        (coordinate) =>
          isPlainObject(coordinate) &&
          validCoordinate(coordinate.latitude, -90, 90) &&
          validCoordinate(coordinate.longitude, -180, 180)
      )
  );

  return valid ? polygons : null;
}

function sanitizeServiceableArea(serviceableArea) {
  if (!Array.isArray(serviceableArea) || serviceableArea.length === 0) {
    return null;
  }
  const isMultiPolygon = Array.isArray(serviceableArea[0]);
  const rawPolygons = isMultiPolygon ? serviceableArea : [serviceableArea];
  if (rawPolygons.length > 10) return null;

  let vertexCount = 0;
  const sanitizedPolygons = [];
  for (const polygon of rawPolygons) {
    if (!Array.isArray(polygon) || polygon.length < 3) {
      return null;
    }
    vertexCount += polygon.length;
    if (vertexCount > 100) return null;

    const cleanPolygon = [];
    for (const point of polygon) {
      if (!isPlainObject(point)) return null;
      const latitude = toStrictFiniteNumber(point.latitude);
      const longitude = toStrictFiniteNumber(point.longitude);
      if (!validCoordinate(latitude, -90, 90) || !validCoordinate(longitude, -180, 180)) {
        return null;
      }
      cleanPolygon.push({ latitude, longitude });
    }
    sanitizedPolygons.push(cleanPolygon);
  }

  return {
    normalizedArea: isMultiPolygon ? sanitizedPolygons : sanitizedPolygons[0],
    vertexCount,
  };
}

function isPointInPolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const current = polygon[i];
    const previous = polygon[j];
    const crosses =
      current.latitude > point.latitude !== previous.latitude > point.latitude;
    if (
      crosses &&
      point.longitude <
        ((previous.longitude - current.longitude) *
          (point.latitude - current.latitude)) /
          (previous.latitude - current.latitude) +
          current.longitude
    ) {
      inside = !inside;
    }
  }
  return inside;
}

function isPointInServiceArea(point, serviceableArea) {
  const polygons = getServiceAreaPolygons(serviceableArea);
  return polygons
    ? polygons.some((polygon) => isPointInPolygon(point, polygon))
    : false;
}

async function getAuthUserOrThrow(adminAuth, uid, errorStatus, errorCode, message) {
  try {
    return await adminAuth.getUser(uid);
  } catch (error) {
    if (error.code === "auth/user-not-found") {
      throw new ApiError(errorStatus, errorCode, message);
    }
    throw error;
  }
}

async function requireSignedIn(req, adminAuth) {
  const authHeader = req.headers?.authorization || "";
  if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
    throw new ApiError(401, "functions/unauthenticated", "Sign in to continue.");
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, "functions/unauthenticated", "Sign in to continue.");
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token, true);
    if (!decoded || typeof decoded.uid !== "string" || !decoded.uid) {
      throw new Error("Missing UID");
    }
    return { uid: decoded.uid, token: decoded };
  } catch (error) {
    if (
      error?.code === "auth/id-token-revoked" ||
      error?.code === "auth/user-disabled"
    ) {
      throw new ApiError(
        401,
        "functions/unauthenticated",
        "Your session expired or was revoked. Sign in again."
      );
    }
    throw new ApiError(401, "functions/unauthenticated", "Sign in to continue.");
  }
}

async function requireAdmin(authCtx, adminAuth) {
  if (!hasCompanyAdminClaims(authCtx.token, authCtx.token.email)) {
    throw new ApiError(
      403,
      "functions/permission-denied",
      "Administrator access is required."
    );
  }
  const account = await getAuthUserOrThrow(
    adminAuth,
    authCtx.uid,
    403,
    "functions/permission-denied",
    "Administrator access is required."
  );
  if (
    account.disabled ||
    !hasCompanyAdminClaims(account.customClaims, account.email)
  ) {
    throw new ApiError(
      403,
      "functions/permission-denied",
      "Administrator access is required."
    );
  }
  return account;
}

function auditRecord(authCtx, action, resourceId, details = {}) {
  return {
    actorUid: authCtx.uid,
    actorEmail: normalizeEmail(authCtx.token.email),
    action,
    resourceId,
    details,
    createdAt: FieldValue.serverTimestamp(),
  };
}

async function handleSyncCompanyAdminAccess(authCtx, adminAuth) {
  const account = await getAuthUserOrThrow(
    adminAuth,
    authCtx.uid,
    403,
    "functions/permission-denied",
    "Account was not found."
  );
  if (account.disabled || !isConfiguredCompanyAdminEmail(account.email)) {
    return { isAdmin: false };
  }
  if (!hasCompanyAdminClaims(account.customClaims, account.email)) {
    await adminAuth.setCustomUserClaims(account.uid, {
      ...(account.customClaims || {}),
      companyAdmin: true,
      companyAdminEmail: COMPANY_ADMIN_EMAIL,
    });
  }
  return { isAdmin: true };
}

async function handleCreateOrder(authCtx, data, { adminAuth, db }) {
  const account = await getAuthUserOrThrow(
    adminAuth,
    authCtx.uid,
    403,
    "functions/permission-denied",
    "This customer account was not found."
  );
  if (account.disabled) {
    throw new ApiError(
      403,
      "functions/permission-denied",
      "This customer account is disabled."
    );
  }

  const { orderId, restaurantId: rawRestaurantId, items } = data || {};
  if (
    typeof orderId !== "string" ||
    !/^[A-Za-z0-9]{20}$/.test(orderId) ||
    !Array.isArray(items) ||
    items.length === 0 ||
    items.length > 30
  ) {
    throw new ApiError(
      400,
      "functions/invalid-argument",
      "The order details are invalid."
    );
  }
  const restaurantId = requiredDocId(rawRestaurantId, "Restaurant ID", 128);

  const normalizedItems = new Map();
  for (const item of items) {
    if (!isPlainObject(item)) {
      throw new ApiError(
        400,
        "functions/invalid-argument",
        "The order items are invalid."
      );
    }
    const dishId = requiredDocId(item.dishId, "Dish ID", 128);
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > MAX_QUANTITY_PER_DISH ||
      normalizedItems.has(dishId)
    ) {
      throw new ApiError(
        400,
        "functions/invalid-argument",
        "The order items are invalid."
      );
    }
    normalizedItems.set(dishId, item.quantity);
  }

  const orderRef = db.collection("orders").doc(orderId);
  const userRef = db.collection("user").doc(authCtx.uid);
  const restaurantRef = db.collection("restaurants").doc(restaurantId);
  const settingsRef = db.collection("platformSettings").doc("delivery");
  const dishRefs = [...normalizedItems.keys()].map((dishId) =>
    db.collection("dishes").doc(dishId)
  );

  await db.runTransaction(async (transaction) => {
    const [
      existingOrder,
      userSnapshot,
      restaurantSnapshot,
      settingsSnapshot,
      ...dishSnapshots
    ] = await Promise.all([
      transaction.get(orderRef),
      transaction.get(userRef),
      transaction.get(restaurantRef),
      transaction.get(settingsRef),
      ...dishRefs.map((dishRef) => transaction.get(dishRef)),
    ]);

    if (existingOrder.exists) {
      if (existingOrder.data().userId !== authCtx.uid) {
        throw new ApiError(
          403,
          "functions/permission-denied",
          "This order ID is not available."
        );
      }
      return;
    }

    if (!userSnapshot.exists || !restaurantSnapshot.exists) {
      throw new ApiError(
        412,
        "functions/failed-precondition",
        "Your profile or restaurant is unavailable."
      );
    }

    const user = userSnapshot.data();
    const restaurant = restaurantSnapshot.data();
    const savedSettings = settingsSnapshot.exists
      ? settingsSnapshot.data()
      : {};
    const configuredArea =
      savedSettings.serviceableArea ?? DEFAULT_DELIVERY_SETTINGS.serviceableArea;
    const configuredFee = roundCurrency(
      toStrictFiniteNumber(
        savedSettings.deliveryFee ?? DEFAULT_DELIVERY_SETTINGS.deliveryFee
      )
    );
    const validArea = Boolean(getServiceAreaPolygons(configuredArea));
    const restaurantLatitude = toStrictFiniteNumber(restaurant.lat);
    const restaurantLongitude = toStrictFiniteNumber(restaurant.lng);
    const userLatitude = toStrictFiniteNumber(user.latitude);
    const userLongitude = toStrictFiniteNumber(user.longitude);

    if (user.accountStatus === "suspended") {
      throw new ApiError(
        403,
        "functions/permission-denied",
        "This customer account is suspended."
      );
    }
    if (restaurant.isActive === false) {
      throw new ApiError(
        412,
        "functions/failed-precondition",
        "This restaurant is not accepting orders."
      );
    }
    if (
      !Number.isFinite(configuredFee) ||
      configuredFee < 0 ||
      configuredFee > MAX_DELIVERY_FEE ||
      !validArea
    ) {
      throw new ApiError(
        412,
        "functions/failed-precondition",
        "Delivery settings are invalid. Contact support."
      );
    }
    if (
      typeof user.firstName !== "string" ||
      !user.firstName.trim() ||
      !validCoordinate(userLatitude, -90, 90) ||
      !validCoordinate(userLongitude, -180, 180) ||
      !validCoordinate(restaurantLatitude, -90, 90) ||
      !validCoordinate(restaurantLongitude, -180, 180)
    ) {
      throw new ApiError(
        412,
        "functions/failed-precondition",
        "Complete your profile and delivery location before ordering."
      );
    }
    if (
      !isPointInServiceArea(
        { latitude: userLatitude, longitude: userLongitude },
        configuredArea
      )
    ) {
      throw new ApiError(
        412,
        "functions/failed-precondition",
        "Your delivery location is outside the service area."
      );
    }

    let subtotal = 0;
    const orderDishes = [];
    dishSnapshots.forEach((dishSnapshot) => {
      if (!dishSnapshot.exists) {
        throw new ApiError(
          404,
          "functions/not-found",
          "One or more dishes are unavailable."
        );
      }
      const dish = dishSnapshot.data();
      const quantity = normalizedItems.get(dishSnapshot.id);
      const price = toStrictFiniteNumber(dish.price);
      if (dish.isActive === false) {
        throw new ApiError(
          412,
          "functions/failed-precondition",
          "One of the selected dishes is no longer available."
        );
      }
      if (
        dish.restaurantId !== restaurantId ||
        !Number.isFinite(price) ||
        price <= 0 ||
        price > MAX_DISH_PRICE
      ) {
        throw new ApiError(
          412,
          "functions/failed-precondition",
          "A dish no longer belongs to this restaurant or has an invalid price."
        );
      }
      subtotal += price * quantity;
      orderDishes.push({
        dishId: dishSnapshot.id,
        orderId,
        userId: authCtx.uid,
        restaurantId,
        quantity,
        dishName: typeof dish.name === "string" && dish.name.trim() ? dish.name.trim() : "Dish",
        unitPrice: roundCurrency(price),
        image: typeof dish.image === "string" ? dish.image : "",
      });
    });

    subtotal = roundCurrency(subtotal);
    const total = roundCurrency(subtotal + configuredFee);

    transaction.set(orderRef, {
      restaurantName: typeof restaurant.name === "string" ? restaurant.name : "",
      restaurantId,
      restaurantAddress: typeof restaurant.address === "string" ? restaurant.address : "",
      restaurantImage: typeof restaurant.image === "string" ? restaurant.image : "",
      restaurantLatitude,
      restaurantLongitude,
      userId: authCtx.uid,
      userFirstName: user.firstName.trim(),
      userLastName: typeof user.lastName === "string" ? user.lastName : "",
      userLatitude,
      userLongitude,
      userAddress: typeof user.address === "string" ? user.address : "",
      userPhoneNumber: typeof user.phoneNumber === "string" ? user.phoneNumber : "",
      status: "PENDING",
      subtotal,
      deliveryFee: configuredFee,
      total,
      createdAt: FieldValue.serverTimestamp(),
    });

    orderDishes.forEach((dish) => {
      const orderDishRef = db
        .collection("orderDishes")
        .doc(`${orderId}_${dish.dishId}`);
      transaction.set(orderDishRef, dish);
    });
  });

  return { orderId };
}

async function handleSubmitDriverApplication(authCtx, data, { adminAuth, db }) {
  const account = await getAuthUserOrThrow(
    adminAuth,
    authCtx.uid,
    403,
    "functions/permission-denied",
    "This account cannot submit a driver application."
  );
  if (account.disabled) {
    throw new ApiError(
      403,
      "functions/permission-denied",
      "This account cannot submit a driver application."
    );
  }
  const email = account.email || authCtx.token.email;
  if (typeof email !== "string" || !email.trim()) {
    throw new ApiError(
      412,
      "functions/failed-precondition",
      "Add an email address to your account before applying."
    );
  }

  const fullName = requiredText(data?.fullName, "Full name", 100);
  const phoneNumber = requiredText(data?.phoneNumber, "Phone number", 24);
  const serviceArea = requiredText(data?.serviceArea, "Service area", 100);
  const vehicleType = requiredText(data?.vehicleType, "Vehicle type", 40);
  const licensePlate = requiredText(data?.licensePlate, "Vehicle plate", 24);

  const phoneDigits = phoneNumber.replace(/\D/g, "");
  if (
    !/^[+0-9][0-9\s()-]{7,23}$/.test(phoneNumber) ||
    phoneDigits.length < 10 ||
    phoneDigits.length > 15
  ) {
    throw new ApiError(
      400,
      "functions/invalid-argument",
      "Phone number is invalid."
    );
  }
  if (!["motorcycle", "bicycle", "car", "other"].includes(vehicleType)) {
    throw new ApiError(
      400,
      "functions/invalid-argument",
      "Vehicle type is invalid."
    );
  }

  const applicationRef = db.collection("driverApplications").doc(authCtx.uid);
  const staffRef = db.collection("staff").doc(authCtx.uid);

  await db.runTransaction(async (transaction) => {
    const [applicationSnapshot, staffSnapshot] = await Promise.all([
      transaction.get(applicationRef),
      transaction.get(staffRef),
    ]);

    if (staffSnapshot.exists) {
      throw new ApiError(
        412,
        "functions/failed-precondition",
        "This account already has an assigned staff role."
      );
    }

    const previousApplication = applicationSnapshot.exists
      ? applicationSnapshot.data()
      : null;
    if (previousApplication && previousApplication.status !== "rejected") {
      throw new ApiError(
        412,
        "functions/failed-precondition",
        "An application is already being reviewed or has been approved."
      );
    }

    const application = {
      uid: authCtx.uid,
      email: normalizeEmail(email),
      fullName,
      phoneNumber,
      serviceArea,
      vehicleType,
      licensePlate,
      status: "pending",
      submittedAt: FieldValue.serverTimestamp(),
      submissionCount: (previousApplication?.submissionCount || 0) + 1,
      reviewReason: FieldValue.delete(),
      reviewedAt: FieldValue.delete(),
      reviewedBy: FieldValue.delete(),
    };

    if (!previousApplication) {
      application.createdAt = FieldValue.serverTimestamp();
    }

    transaction.set(applicationRef, application, { merge: true });
  });

  return { status: "pending" };
}

async function handleReviewDriverApplication(authCtx, data, { adminAuth, db }) {
  await requireAdmin(authCtx, adminAuth);
  const uid = requiredDocId(data?.uid, "Applicant ID", 128);
  const decision = data?.decision;

  if (!["approved", "rejected"].includes(decision)) {
    throw new ApiError(
      400,
      "functions/invalid-argument",
      "Review decision is invalid."
    );
  }
  const reason =
    decision === "rejected"
      ? requiredText(data?.reason, "Rejection reason", 500)
      : "";

  if (decision === "approved") {
    const applicantAccount = await getAuthUserOrThrow(
      adminAuth,
      uid,
      404,
      "functions/not-found",
      "Applicant account was not found."
    );
    if (applicantAccount.disabled) {
      throw new ApiError(
        412,
        "functions/failed-precondition",
        "The applicant account is disabled and cannot be approved."
      );
    }
  }

  const applicationRef = db.collection("driverApplications").doc(uid);
  const staffRef = db.collection("staff").doc(uid);
  const auditRef = db.collection("adminAuditLogs").doc();

  await db.runTransaction(async (transaction) => {
    const [applicationSnapshot, staffSnapshot] = await Promise.all([
      transaction.get(applicationRef),
      transaction.get(staffRef),
    ]);

    if (!applicationSnapshot.exists) {
      throw new ApiError(
        404,
        "functions/not-found",
        "Driver application was not found."
      );
    }
    const application = applicationSnapshot.data();
    if (application.status !== "pending") {
      throw new ApiError(
        412,
        "functions/failed-precondition",
        "Only pending applications can be reviewed."
      );
    }
    if (
      decision === "approved" &&
      staffSnapshot.exists &&
      staffSnapshot.data().role !== "driver"
    ) {
      throw new ApiError(
        409,
        "functions/already-exists",
        "This account already has a different staff role."
      );
    }

    if (decision === "approved") {
      transaction.set(
        staffRef,
        {
          role: "driver",
          status: "active",
          email: application.email,
          fullName: application.fullName,
          phoneNumber: application.phoneNumber,
          serviceArea: application.serviceArea,
          vehicleType: application.vehicleType,
          licensePlate: application.licensePlate,
          approvedAt: FieldValue.serverTimestamp(),
          approvedBy: authCtx.uid,
        },
        { merge: true }
      );
    }

    transaction.update(applicationRef, {
      status: decision,
      reviewReason: reason,
      reviewedAt: FieldValue.serverTimestamp(),
      reviewedBy: authCtx.uid,
    });
    transaction.set(
      auditRef,
      auditRecord(authCtx, `driver_application_${decision}`, uid, {
        reason,
      })
    );
  });

  return { uid, status: decision };
}

async function handleSetDriverStatus(authCtx, data, { adminAuth, db }) {
  await requireAdmin(authCtx, adminAuth);
  const uid = requiredDocId(data?.uid, "Driver ID", 128);
  const status = data?.status;
  if (!["active", "suspended"].includes(status)) {
    throw new ApiError(
      400,
      "functions/invalid-argument",
      "Driver status is invalid."
    );
  }
  const staffRef = db.collection("staff").doc(uid);
  const auditRef = db.collection("adminAuditLogs").doc();

  await db.runTransaction(async (transaction) => {
    const staffSnapshot = await transaction.get(staffRef);
    if (!staffSnapshot.exists || staffSnapshot.data().role !== "driver") {
      throw new ApiError(
        404,
        "functions/not-found",
        "Driver account was not found."
      );
    }
    transaction.update(staffRef, {
      status,
      statusChangedAt: FieldValue.serverTimestamp(),
      statusChangedBy: authCtx.uid,
    });
    transaction.set(auditRef, auditRecord(authCtx, `driver_${status}`, uid));
  });

  return { uid, status };
}

async function handleSetRestaurantManagerStatus(
  authCtx,
  data,
  { adminAuth, db }
) {
  await requireAdmin(authCtx, adminAuth);
  const uid = requiredDocId(data?.uid, "Manager ID", 128);
  const status = data?.status;
  if (!["active", "suspended"].includes(status)) {
    throw new ApiError(
      400,
      "functions/invalid-argument",
      "Manager status is invalid."
    );
  }
  const staffRef = db.collection("staff").doc(uid);
  const auditRef = db.collection("adminAuditLogs").doc();

  await db.runTransaction(async (transaction) => {
    const staffSnapshot = await transaction.get(staffRef);
    if (!staffSnapshot.exists || staffSnapshot.data().role !== "restaurant") {
      throw new ApiError(
        404,
        "functions/not-found",
        "Restaurant manager was not found."
      );
    }
    transaction.update(staffRef, {
      status,
      statusChangedAt: FieldValue.serverTimestamp(),
      statusChangedBy: authCtx.uid,
    });
    transaction.set(
      auditRef,
      auditRecord(authCtx, `restaurant_manager_${status}`, uid)
    );
  });

  return { uid, status };
}

async function handleSetCustomerStatus(authCtx, data, { adminAuth, db }) {
  await requireAdmin(authCtx, adminAuth);
  const uid = requiredDocId(data?.uid, "Customer ID", 128);
  const enabled = data?.enabled;
  if (typeof enabled !== "boolean" || uid === authCtx.uid) {
    throw new ApiError(
      400,
      "functions/invalid-argument",
      "Customer status is invalid."
    );
  }
  const account = await getAuthUserOrThrow(
    adminAuth,
    uid,
    404,
    "functions/not-found",
    "Customer account was not found."
  );
  if (hasCompanyAdminClaims(account.customClaims, account.email)) {
    throw new ApiError(
      412,
      "functions/failed-precondition",
      "Administrator accounts cannot be disabled here."
    );
  }

  const userRef = db.collection("user").doc(uid);
  const auditRef = db.collection("adminAuditLogs").doc();
  const updateCustomerRecord = () =>
    db.runTransaction(async (transaction) => {
      const userSnapshot = await transaction.get(userRef);
      if (userSnapshot.exists) {
        transaction.update(userRef, {
          accountStatus: enabled ? "active" : "suspended",
          accountStatusChangedAt: FieldValue.serverTimestamp(),
          accountStatusChangedBy: authCtx.uid,
        });
      }
      transaction.set(
        auditRef,
        auditRecord(
          authCtx,
          `customer_${enabled ? "enabled" : "suspended"}`,
          uid
        )
      );
    });

  if (enabled) {
    await adminAuth.updateUser(uid, { disabled: false });
    await updateCustomerRecord();
  } else {
    await updateCustomerRecord();
    await adminAuth.updateUser(uid, { disabled: true });
  }
  await adminAuth.revokeRefreshTokens(uid);

  return { uid, enabled };
}

async function handleUpsertRestaurant(authCtx, data, { adminAuth, db }) {
  await requireAdmin(authCtx, adminAuth);
  const payload = data || {};
  const name = requiredText(payload.name, "Restaurant name", 120);
  const address = requiredText(payload.address, "Restaurant address", 240);
  const genre = requiredText(payload.genre, "Restaurant category", 80);
  const image = validateOptionalImageUrl(payload.image);
  const latitude = toStrictFiniteNumber(payload.lat);
  const longitude = toStrictFiniteNumber(payload.lng);
  const isActive = payload.isActive === undefined ? true : payload.isActive;

  if (
    !validCoordinate(latitude, -90, 90) ||
    !validCoordinate(longitude, -180, 180) ||
    typeof isActive !== "boolean"
  ) {
    throw new ApiError(
      400,
      "functions/invalid-argument",
      "Restaurant details are invalid."
    );
  }

  const id =
    typeof payload.id === "string" && payload.id.trim()
      ? requiredDocId(payload.id, "Restaurant ID", 128)
      : db.collection("restaurants").doc().id;
  const restaurantRef = db.collection("restaurants").doc(id);
  const auditRef = db.collection("adminAuditLogs").doc();

  await db.runTransaction(async (transaction) => {
    const restaurantSnapshot = await transaction.get(restaurantRef);
    transaction.set(
      restaurantRef,
      {
        name,
        address,
        genre,
        image,
        lat: latitude,
        lng: longitude,
        isActive,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: authCtx.uid,
        ...(restaurantSnapshot.exists
          ? {}
          : { createdAt: FieldValue.serverTimestamp() }),
      },
      { merge: true }
    );
    transaction.set(
      auditRef,
      auditRecord(authCtx, "restaurant_saved", id, { isActive })
    );
  });

  return { id };
}

async function handleAssignRestaurantManager(authCtx, data, { adminAuth, db }) {
  await requireAdmin(authCtx, adminAuth);
  const email = requiredEmail(data?.email, "Manager email");
  const restaurantId = requiredDocId(data?.restaurantId, "Restaurant ID", 128);

  let account;
  try {
    account = await adminAuth.getUserByEmail(email);
  } catch (error) {
    if (error.code === "auth/user-not-found") {
      throw new ApiError(
        404,
        "functions/not-found",
        "No account found with that email address."
      );
    }
    throw error;
  }

  if (account.disabled) {
    throw new ApiError(
      412,
      "functions/failed-precondition",
      "This account is disabled and cannot be assigned."
    );
  }
  if (hasCompanyAdminClaims(account.customClaims, account.email)) {
    throw new ApiError(
      412,
      "functions/failed-precondition",
      "An administrator cannot be assigned as restaurant staff."
    );
  }

  const restaurantRef = db.collection("restaurants").doc(restaurantId);
  const staffRef = db.collection("staff").doc(account.uid);
  const auditRef = db.collection("adminAuditLogs").doc();

  await db.runTransaction(async (transaction) => {
    const [restaurantSnapshot, staffSnapshot] = await Promise.all([
      transaction.get(restaurantRef),
      transaction.get(staffRef),
    ]);
    if (!restaurantSnapshot.exists) {
      throw new ApiError(
        404,
        "functions/not-found",
        "Restaurant was not found."
      );
    }
    if (staffSnapshot.exists && staffSnapshot.data().role !== "restaurant") {
      throw new ApiError(
        412,
        "functions/failed-precondition",
        "This account already has a different staff role."
      );
    }
    transaction.set(
      staffRef,
      {
        role: "restaurant",
        status: "active",
        restaurantId,
        email: account.email || email,
        assignedAt: FieldValue.serverTimestamp(),
        assignedBy: authCtx.uid,
      },
      { merge: true }
    );
    transaction.set(
      auditRef,
      auditRecord(authCtx, "restaurant_manager_assigned", account.uid, {
        restaurantId,
      })
    );
  });

  return { uid: account.uid, restaurantId };
}

async function handleCancelOrder(authCtx, data, { adminAuth, db }) {
  await requireAdmin(authCtx, adminAuth);
  const orderId = requiredDocId(data?.orderId, "Order ID", 128);
  const reason = requiredText(data?.reason, "Cancellation reason", 500);
  const orderRef = db.collection("orders").doc(orderId);
  const auditRef = db.collection("adminAuditLogs").doc();

  await db.runTransaction(async (transaction) => {
    const orderSnapshot = await transaction.get(orderRef);
    if (!orderSnapshot.exists) {
      throw new ApiError(404, "functions/not-found", "Order was not found.");
    }
    const order = orderSnapshot.data();
    if (["COMPLETE", "CANCELLED"].includes(order.status)) {
      throw new ApiError(
        412,
        "functions/failed-precondition",
        "This order cannot be cancelled."
      );
    }
    transaction.update(orderRef, {
      status: "CANCELLED",
      cancellationReason: reason,
      cancelledAt: FieldValue.serverTimestamp(),
      cancelledBy: authCtx.uid,
    });
    transaction.set(
      auditRef,
      auditRecord(authCtx, "order_cancelled", orderId, { reason })
    );
  });

  return { orderId, status: "CANCELLED" };
}

async function handleUpdatePlatformSettings(authCtx, data, { adminAuth, db }) {
  await requireAdmin(authCtx, adminAuth);
  const deliveryFee = roundCurrency(toStrictFiniteNumber(data?.deliveryFee));
  const sanitizedArea = sanitizeServiceableArea(data?.serviceableArea);

  if (
    !Number.isFinite(deliveryFee) ||
    deliveryFee < 0 ||
    deliveryFee > MAX_DELIVERY_FEE ||
    !sanitizedArea
  ) {
    throw new ApiError(
      400,
      "functions/invalid-argument",
      "Delivery fee or service area is invalid."
    );
  }

  const { normalizedArea, vertexCount } = sanitizedArea;
  const settingsRef = db.collection("platformSettings").doc("delivery");
  const auditRef = db.collection("adminAuditLogs").doc();

  await db.runTransaction(async (transaction) => {
    transaction.set(
      settingsRef,
      {
        deliveryFee,
        serviceableArea: normalizedArea,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: authCtx.uid,
      },
      { merge: true }
    );
    transaction.set(
      auditRef,
      auditRecord(authCtx, "delivery_settings_updated", "delivery", {
        deliveryFee,
        vertexCount,
      })
    );
  });

  return { deliveryFee, vertexCount };
}

const ACTION_HANDLERS = {
  syncCompanyAdminAccess: (authCtx, _data, deps) =>
    handleSyncCompanyAdminAccess(authCtx, deps.adminAuth),
  createOrder: handleCreateOrder,
  submitDriverApplication: handleSubmitDriverApplication,
  reviewDriverApplication: handleReviewDriverApplication,
  setDriverStatus: handleSetDriverStatus,
  setRestaurantManagerStatus: handleSetRestaurantManagerStatus,
  setCustomerStatus: handleSetCustomerStatus,
  upsertRestaurant: handleUpsertRestaurant,
  assignRestaurantManager: handleAssignRestaurantManager,
  cancelOrder: handleCancelOrder,
  updatePlatformSettings: handleUpdatePlatformSettings,
};

export default async function handler(req, res) {
  const allowedOrigin = getAllowedOrigin(req);
  if (allowedOrigin) {
    res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({
      error: {
        code: "functions/invalid-argument",
        message: "Only POST requests are supported.",
      },
    });
  }

  try {
    const deps = getFirebaseAdmin();
    const authCtx = await requireSignedIn(req, deps.adminAuth);

    let body = req.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        throw new ApiError(
          400,
          "functions/invalid-argument",
          "Invalid JSON request body."
        );
      }
    }
    if (!isPlainObject(body)) {
      throw new ApiError(
        400,
        "functions/invalid-argument",
        "Request body is invalid."
      );
    }

    const { action, data } = body;
    if (
      typeof action !== "string" ||
      !Object.prototype.hasOwnProperty.call(ACTION_HANDLERS, action)
    ) {
      throw new ApiError(
        400,
        "functions/invalid-argument",
        "Unknown server action."
      );
    }
    if (data !== undefined && !isPlainObject(data)) {
      throw new ApiError(
        400,
        "functions/invalid-argument",
        "Request data is invalid."
      );
    }

    const actionHandler = ACTION_HANDLERS[action];
    const result = await actionHandler(authCtx, data, deps);
    return res.status(200).json({ data: result });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.status).json({
        error: { code: error.code, message: error.message },
      });
    }
    console.error("Wasal API error:", error);
    return res.status(500).json({
      error: {
        code: "functions/internal",
        message: "Internal server error. Please try again.",
      },
    });
  }
}