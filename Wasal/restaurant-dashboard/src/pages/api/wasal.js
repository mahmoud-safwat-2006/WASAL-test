import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const COMPANY_ADMIN_EMAIL = "mahmoudsafwat118@gmail.com";
const MAX_QUANTITY_PER_DISH = 50;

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

function getServiceAccountFromEnv() {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (rawJson && rawJson.trim()) {
    const parsed = JSON.parse(rawJson);
    if (typeof parsed.private_key === "string") {
      parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
    }
    return parsed;
  }
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;
  if (projectId && clientEmail && privateKey) {
    return {
      project_id: projectId,
      client_email: clientEmail,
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

function requiredText(value, label, maxLength) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new ApiError(400, "functions/invalid-argument", `${label} is invalid.`);
  }
  return value.trim();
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
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error("Invalid protocol");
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
        (coordinate) =>
          coordinate &&
          validCoordinate(coordinate.latitude, -90, 90) &&
          validCoordinate(coordinate.longitude, -180, 180)
      )
  );
  return valid ? polygons : null;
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

function getServiceAreaVertexCount(serviceableArea) {
  const polygons = getServiceAreaPolygons(serviceableArea);
  return polygons
    ? polygons.reduce((total, polygon) => total + polygon.length, 0)
    : 0;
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
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    throw new ApiError(401, "functions/unauthenticated", "Sign in to continue.");
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, "functions/unauthenticated", "Sign in to continue.");
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return { uid: decoded.uid, token: decoded };
  } catch {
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
    actorEmail: authCtx.token.email || "",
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

  const { orderId, restaurantId, items } = data || {};
  if (
    typeof orderId !== "string" ||
    !/^[A-Za-z0-9]{20}$/.test(orderId) ||
    typeof restaurantId !== "string" ||
    !restaurantId ||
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

  const normalizedItems = new Map();
  for (const item of items) {
    if (
      !item ||
      typeof item.dishId !== "string" ||
      !item.dishId ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > MAX_QUANTITY_PER_DISH ||
      normalizedItems.has(item.dishId)
    ) {
      throw new ApiError(
        400,
        "functions/invalid-argument",
        "The order items are invalid."
      );
    }
    normalizedItems.set(item.dishId, item.quantity);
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
      Number(savedSettings.deliveryFee ?? DEFAULT_DELIVERY_SETTINGS.deliveryFee)
    );
    const validArea = Boolean(getServiceAreaPolygons(configuredArea));
    const restaurantLatitude = Number(restaurant.lat);
    const restaurantLongitude = Number(restaurant.lng);
    const userLatitude = Number(user.latitude);
    const userLongitude = Number(user.longitude);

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
    if (!Number.isFinite(configuredFee) || configuredFee < 0 || !validArea) {
      throw new ApiError(
        412,
        "functions/failed-precondition",
        "Delivery settings are invalid. Contact support."
      );
    }
    if (
      !user.firstName ||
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
      const price = Number(dish.price);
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
        price <= 0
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
        dishName: dish.name || "Dish",
        unitPrice: roundCurrency(price),
        image: dish.image || "",
      });
    });

    subtotal = roundCurrency(subtotal);
    const total = roundCurrency(subtotal + configuredFee);

    transaction.set(orderRef, {
      restaurantName: restaurant.name || "",
      restaurantId,
      restaurantAddress: restaurant.address || "",
      restaurantImage: restaurant.image || "",
      restaurantLatitude,
      restaurantLongitude,
      userId: authCtx.uid,
      userFirstName: user.firstName,
      userLastName: user.lastName || "",
      userLatitude,
      userLongitude,
      userAddress: user.address || "",
      userPhoneNumber: user.phoneNumber || "",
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
      email: email.trim().toLowerCase(),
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
  const uid = requiredText(data?.uid, "Applicant ID", 128);
  const decision = data?.decision;
  const reason = typeof data?.reason === "string" ? data.reason.trim() : "";

  if (!["approved", "rejected"].includes(decision)) {
    throw new ApiError(
      400,
      "functions/invalid-argument",
      "Review decision is invalid."
    );
  }
  if (decision === "rejected" && (!reason || reason.length > 500)) {
    throw new ApiError(
      400,
      "functions/invalid-argument",
      "Provide a rejection reason of at most 500 characters."
    );
  }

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
      reviewReason: decision === "rejected" ? reason : "",
      reviewedAt: FieldValue.serverTimestamp(),
      reviewedBy: authCtx.uid,
    });
    transaction.set(
      auditRef,
      auditRecord(authCtx, `driver_application_${decision}`, uid, {
        reason: decision === "rejected" ? reason : "",
      })
    );
  });

  return { uid, status: decision };
}

async function handleSetDriverStatus(authCtx, data, { adminAuth, db }) {
  await requireAdmin(authCtx, adminAuth);
  const uid = requiredText(data?.uid, "Driver ID", 128);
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
  const uid = requiredText(data?.uid, "Manager ID", 128);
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
  const uid = requiredText(data?.uid, "Customer ID", 128);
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
  const latitude = Number(payload.lat);
  const longitude = Number(payload.lng);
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
      ? requiredText(payload.id, "Restaurant ID", 128)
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
  const email = requiredText(data?.email, "Manager email", 254).toLowerCase();
  const restaurantId = requiredText(data?.restaurantId, "Restaurant ID", 128);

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
  const orderId = requiredText(data?.orderId, "Order ID", 128);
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
  const deliveryFee = roundCurrency(Number(data?.deliveryFee));
  const serviceableArea = data?.serviceableArea;
  const vertexCount = getServiceAreaVertexCount(serviceableArea);

  if (
    !Number.isFinite(deliveryFee) ||
    deliveryFee < 0 ||
    deliveryFee > 100000 ||
    !vertexCount
  ) {
    throw new ApiError(
      400,
      "functions/invalid-argument",
      "Delivery fee or service area is invalid."
    );
  }

  const settingsRef = db.collection("platformSettings").doc("delivery");
  const auditRef = db.collection("adminAuditLogs").doc();

  await db.runTransaction(async (transaction) => {
    transaction.set(
      settingsRef,
      {
        deliveryFee,
        serviceableArea,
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
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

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
    const { action, data } = req.body || {};
    const actionHandler = ACTION_HANDLERS[action];

    if (typeof actionHandler !== "function") {
      throw new ApiError(
        400,
        "functions/invalid-argument",
        "Unknown server action."
      );
    }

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