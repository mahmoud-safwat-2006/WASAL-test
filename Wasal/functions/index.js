const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { FieldValue, getFirestore } = require("firebase-admin/firestore");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { hasCompanyAdminClaims } = require("./admin-access");
const {
  getServiceAreaPolygons,
  getServiceAreaVertexCount,
  isPointInServiceArea,
} = require("./service-area");

initializeApp();

const db = getFirestore();
const defaultDeliverySettings = {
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
const maxQuantityPerDish = 50;

function roundCurrency(value) {
  return Math.round(value * 100) / 100;
}

function validateOptionalImageUrl(rawUrl, label = "Image URL") {
  if (rawUrl === undefined || rawUrl === null) return "";
  if (typeof rawUrl !== "string") {
    throw new HttpsError("invalid-argument", `${label} is invalid.`);
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  if (trimmed.length > 2048) {
    throw new HttpsError("invalid-argument", `${label} is too long.`);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new HttpsError("invalid-argument", `${label} must use http or https.`);
    }
    return trimmed;
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    throw new HttpsError("invalid-argument", `${label} is invalid.`);
  }
}

function requireSignedIn(request) {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Sign in to continue.");
  }
}

async function requireAdmin(request) {
  requireSignedIn(request);
  if (!hasCompanyAdminClaims(request.auth.token, request.auth.token.email)) {
    throw new HttpsError("permission-denied", "Administrator access is required.");
  }
  let account;
  try {
    account = await getAuth().getUser(request.auth.uid);
  } catch (error) {
    if (error.code === "auth/user-not-found") {
      throw new HttpsError(
        "permission-denied",
        "Administrator access is required."
      );
    }
    throw error;
  }
  if (
    account.disabled ||
    !hasCompanyAdminClaims(account.customClaims, account.email)
  ) {
    throw new HttpsError("permission-denied", "Administrator access is required.");
  }
}

function requiredText(value, label, maxLength) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.trim().length > maxLength
  ) {
    throw new HttpsError("invalid-argument", `${label} is invalid.`);
  }
  return value.trim();
}

function validCoordinate(value, minimum, maximum) {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= minimum &&
    value <= maximum
  );
}

function auditRecord(request, action, resourceId, details = {}) {
  return {
    actorUid: request.auth.uid,
    actorEmail: request.auth.token.email || "",
    action,
    resourceId,
    details,
    createdAt: FieldValue.serverTimestamp(),
  };
}

exports.createOrder = onCall({ region: "us-central1" }, async (request) => {
  requireSignedIn(request);

  let account;
  try {
    account = await getAuth().getUser(request.auth.uid);
  } catch (error) {
    if (error.code === "auth/user-not-found") {
      throw new HttpsError("unauthenticated", "Sign in to continue.");
    }
    throw error;
  }

  if (account.disabled) {
    throw new HttpsError("permission-denied", "This customer account is disabled.");
  }

  const { orderId, restaurantId, items } = request.data || {};
  if (
    typeof orderId !== "string" ||
    !/^[A-Za-z0-9]{20}$/.test(orderId) ||
    typeof restaurantId !== "string" ||
    !restaurantId.trim() ||
    !Array.isArray(items) ||
    items.length === 0 ||
    items.length > 30
  ) {
    throw new HttpsError("invalid-argument", "The order details are invalid.");
  }

  const cleanRestaurantId = restaurantId.trim();
  const normalizedItems = new Map();
  for (const item of items) {
    if (
      !item ||
      typeof item.dishId !== "string" ||
      !item.dishId.trim() ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > maxQuantityPerDish ||
      normalizedItems.has(item.dishId)
    ) {
      throw new HttpsError("invalid-argument", "The order items are invalid.");
    }
    normalizedItems.set(item.dishId, item.quantity);
  }

  const orderRef = db.collection("orders").doc(orderId);
  const userRef = db.collection("user").doc(request.auth.uid);
  const restaurantRef = db.collection("restaurants").doc(cleanRestaurantId);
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
      if (existingOrder.data().userId !== request.auth.uid) {
        throw new HttpsError("permission-denied", "This order ID is not available.");
      }
      return;
    }

    if (!userSnapshot.exists || !restaurantSnapshot.exists) {
      throw new HttpsError(
        "failed-precondition",
        "Your profile or restaurant is unavailable."
      );
    }

    const user = userSnapshot.data();
    const restaurant = restaurantSnapshot.data();
    const savedSettings = settingsSnapshot.exists
      ? settingsSnapshot.data()
      : {};
    const configuredArea =
      savedSettings.serviceableArea ?? defaultDeliverySettings.serviceableArea;
    const configuredFee = Number(
      savedSettings.deliveryFee ?? defaultDeliverySettings.deliveryFee
    );
    const validPolygons = getServiceAreaPolygons(configuredArea);

    const restaurantLatitude = Number(restaurant.lat);
    const restaurantLongitude = Number(restaurant.lng);
    const userLatitude = Number(user.latitude);
    const userLongitude = Number(user.longitude);

    if (user.accountStatus === "suspended") {
      throw new HttpsError(
        "permission-denied",
        "This customer account is suspended."
      );
    }
    if (restaurant.isActive === false) {
      throw new HttpsError(
        "failed-precondition",
        "This restaurant is not accepting orders."
      );
    }
    if (!Number.isFinite(configuredFee) || configuredFee < 0 || !validPolygons) {
      throw new HttpsError(
        "failed-precondition",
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
      throw new HttpsError(
        "failed-precondition",
        "Complete your profile and delivery location before ordering."
      );
    }
    if (
      !isPointInServiceArea(
        {
          latitude: userLatitude,
          longitude: userLongitude,
        },
        configuredArea
      )
    ) {
      throw new HttpsError(
        "failed-precondition",
        "Your delivery location is outside the service area."
      );
    }

    let subtotal = 0;
    const orderDishes = [];
    dishSnapshots.forEach((dishSnapshot) => {
      if (!dishSnapshot.exists) {
        throw new HttpsError("not-found", "One or more dishes are unavailable.");
      }

      const dish = dishSnapshot.data();
      const quantity = normalizedItems.get(dishSnapshot.id);
      const price = Number(dish.price);
      if (dish.isActive === false) {
        throw new HttpsError(
          "failed-precondition",
          "One of the selected dishes is no longer available."
        );
      }
      if (
        dish.restaurantId !== cleanRestaurantId ||
        !Number.isFinite(price) ||
        price <= 0
      ) {
        throw new HttpsError(
          "failed-precondition",
          "A dish no longer belongs to this restaurant or has an invalid price."
        );
      }

      subtotal = roundCurrency(subtotal + price * quantity);
      orderDishes.push({
        dishId: dishSnapshot.id,
        orderId,
        userId: request.auth.uid,
        restaurantId: cleanRestaurantId,
        quantity,
        dishName: dish.name || "Dish",
        unitPrice: roundCurrency(price),
        image: typeof dish.image === "string" ? dish.image.trim() : "",
      });
    });

    const deliveryFee = roundCurrency(configuredFee);
    const total = roundCurrency(subtotal + deliveryFee);

    transaction.set(orderRef, {
      restaurantName: restaurant.name || "",
      restaurantId: cleanRestaurantId,
      restaurantAddress: restaurant.address || "",
      restaurantImage:
        typeof restaurant.image === "string" ? restaurant.image.trim() : "",
      restaurantLatitude,
      restaurantLongitude,
      userId: request.auth.uid,
      userFirstName: user.firstName,
      userLastName: user.lastName || "",
      userLatitude,
      userLongitude,
      userAddress: user.address || "",
      userPhoneNumber: user.phoneNumber || "",
      status: "PENDING",
      subtotal,
      deliveryFee,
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
});

exports.submitDriverApplication = onCall(
  { region: "us-central1" },
  async (request) => {
    requireSignedIn(request);

    let account;
    try {
      account = await getAuth().getUser(request.auth.uid);
    } catch (error) {
      if (error.code === "auth/user-not-found") {
        throw new HttpsError("unauthenticated", "Sign in to continue.");
      }
      throw error;
    }

    if (account.disabled) {
      throw new HttpsError(
        "permission-denied",
        "This account cannot submit a driver application."
      );
    }
    const email = account.email || request.auth.token.email;
    if (typeof email !== "string" || !email.trim()) {
      throw new HttpsError(
        "failed-precondition",
        "Add an email address to your account before applying."
      );
    }

    const fullName = requiredText(request.data?.fullName, "Full name", 100);
    const phoneNumber = requiredText(
      request.data?.phoneNumber,
      "Phone number",
      24
    );
    const serviceArea = requiredText(
      request.data?.serviceArea,
      "Service area",
      100
    );
    const vehicleType = requiredText(
      request.data?.vehicleType,
      "Vehicle type",
      40
    );
    const licensePlate = requiredText(
      request.data?.licensePlate,
      "Vehicle plate",
      24
    );

    const digitCount = phoneNumber.replace(/\D/g, "").length;
    if (
      !/^[+0-9][0-9\s()-]{8,23}$/.test(phoneNumber) ||
      digitCount < 10 ||
      digitCount > 15
    ) {
      throw new HttpsError("invalid-argument", "Phone number is invalid.");
    }
    if (!["motorcycle", "bicycle", "car", "other"].includes(vehicleType)) {
      throw new HttpsError("invalid-argument", "Vehicle type is invalid.");
    }

    const applicationRef = db
      .collection("driverApplications")
      .doc(request.auth.uid);
    const staffRef = db.collection("staff").doc(request.auth.uid);
    await db.runTransaction(async (transaction) => {
      const [applicationSnapshot, staffSnapshot] = await Promise.all([
        transaction.get(applicationRef),
        transaction.get(staffRef),
      ]);
      if (staffSnapshot.exists) {
        throw new HttpsError(
          "failed-precondition",
          "This account already has an assigned staff role."
        );
      }

      const previousApplication = applicationSnapshot.exists
        ? applicationSnapshot.data()
        : null;
      if (
        previousApplication &&
        previousApplication.status !== "rejected"
      ) {
        throw new HttpsError(
          "failed-precondition",
          "An application is already being reviewed or has been approved."
        );
      }

      const application = {
        uid: request.auth.uid,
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
);

exports.reviewDriverApplication = onCall(
  { region: "us-central1" },
  async (request) => {
    await requireAdmin(request);
    const uid = requiredText(request.data?.uid, "Applicant ID", 128);
    const decision = request.data?.decision;
    const reason =
      typeof request.data?.reason === "string"
        ? request.data.reason.trim()
        : "";
    if (!["approved", "rejected"].includes(decision)) {
      throw new HttpsError("invalid-argument", "Review decision is invalid.");
    }
    if (decision === "rejected" && (!reason || reason.length > 500)) {
      throw new HttpsError(
        "invalid-argument",
        "Provide a rejection reason of at most 500 characters."
      );
    }

    if (decision === "approved") {
      let applicantAccount;
      try {
        applicantAccount = await getAuth().getUser(uid);
      } catch (error) {
        if (error.code === "auth/user-not-found") {
          throw new HttpsError("not-found", "Applicant account was not found.");
        }
        throw error;
      }
      if (applicantAccount.disabled) {
        throw new HttpsError(
          "failed-precondition",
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
        throw new HttpsError("not-found", "Driver application was not found.");
      }
      const application = applicationSnapshot.data();
      if (application.status !== "pending") {
        throw new HttpsError(
          "failed-precondition",
          "Only pending applications can be reviewed."
        );
      }
      if (
        decision === "approved" &&
        staffSnapshot.exists &&
        staffSnapshot.data().role !== "driver"
      ) {
        throw new HttpsError(
          "already-exists",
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
            approvedBy: request.auth.uid,
          },
          { merge: true }
        );
      }

      transaction.update(applicationRef, {
        status: decision,
        reviewReason: decision === "rejected" ? reason : "",
        reviewedAt: FieldValue.serverTimestamp(),
        reviewedBy: request.auth.uid,
      });
      transaction.set(
        auditRef,
        auditRecord(request, `driver_application_${decision}`, uid, {
          reason: decision === "rejected" ? reason : "",
        })
      );
    });

    return { uid, status: decision };
  }
);

exports.setDriverStatus = onCall(
  { region: "us-central1" },
  async (request) => {
    await requireAdmin(request);
    const uid = requiredText(request.data?.uid, "Driver ID", 128);
    const status = request.data?.status;
    if (!["active", "suspended"].includes(status)) {
      throw new HttpsError("invalid-argument", "Driver status is invalid.");
    }

    const staffRef = db.collection("staff").doc(uid);
    const auditRef = db.collection("adminAuditLogs").doc();
    await db.runTransaction(async (transaction) => {
      const staffSnapshot = await transaction.get(staffRef);
      if (!staffSnapshot.exists || staffSnapshot.data().role !== "driver") {
        throw new HttpsError("not-found", "Driver account was not found.");
      }
      transaction.update(staffRef, {
        status,
        statusChangedAt: FieldValue.serverTimestamp(),
        statusChangedBy: request.auth.uid,
      });
      transaction.set(
        auditRef,
        auditRecord(request, `driver_${status}`, uid)
      );
    });
    return { uid, status };
  }
);

exports.setRestaurantManagerStatus = onCall(
  { region: "us-central1" },
  async (request) => {
    await requireAdmin(request);
    const uid = requiredText(request.data?.uid, "Manager ID", 128);
    const status = request.data?.status;
    if (!["active", "suspended"].includes(status)) {
      throw new HttpsError("invalid-argument", "Manager status is invalid.");
    }

    const staffRef = db.collection("staff").doc(uid);
    const auditRef = db.collection("adminAuditLogs").doc();
    await db.runTransaction(async (transaction) => {
      const staffSnapshot = await transaction.get(staffRef);
      if (!staffSnapshot.exists || staffSnapshot.data().role !== "restaurant") {
        throw new HttpsError("not-found", "Restaurant manager was not found.");
      }
      transaction.update(staffRef, {
        status,
        statusChangedAt: FieldValue.serverTimestamp(),
        statusChangedBy: request.auth.uid,
      });
      transaction.set(
        auditRef,
        auditRecord(request, `restaurant_manager_${status}`, uid)
      );
    });
    return { uid, status };
  }
);

exports.setCustomerStatus = onCall(
  { region: "us-central1" },
  async (request) => {
    await requireAdmin(request);
    const uid = requiredText(request.data?.uid, "Customer ID", 128);
    const enabled = request.data?.enabled;
    if (typeof enabled !== "boolean" || uid === request.auth.uid) {
      throw new HttpsError("invalid-argument", "Customer status is invalid.");
    }

    const authClient = getAuth();
    let account;
    try {
      account = await authClient.getUser(uid);
    } catch (error) {
      if (error.code === "auth/user-not-found") {
        throw new HttpsError("not-found", "Customer account was not found.");
      }
      throw error;
    }

    if (hasCompanyAdminClaims(account.customClaims, account.email)) {
      throw new HttpsError(
        "failed-precondition",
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
            accountStatusChangedBy: request.auth.uid,
          });
        }
        transaction.set(
          auditRef,
          auditRecord(
            request,
            `customer_${enabled ? "enabled" : "suspended"}`,
            uid
          )
        );
      });
    if (enabled) {
      await authClient.updateUser(uid, { disabled: false });
      await updateCustomerRecord();
    } else {
      await updateCustomerRecord();
      await authClient.updateUser(uid, { disabled: true });
    }
    await authClient.revokeRefreshTokens(uid);
    return { uid, enabled };
  }
);

exports.upsertRestaurant = onCall(
  { region: "us-central1" },
  async (request) => {
    await requireAdmin(request);
    const data = request.data || {};
    const name = requiredText(data.name, "Restaurant name", 120);
    const address = requiredText(data.address, "Restaurant address", 240);
    const genre = requiredText(data.genre, "Restaurant category", 80);
    const image = validateOptionalImageUrl(data.image, "Restaurant image URL");
    const latitude = Number(data.lat);
    const longitude = Number(data.lng);
    const isActive = data.isActive === undefined ? true : data.isActive;
    if (
      !validCoordinate(latitude, -90, 90) ||
      !validCoordinate(longitude, -180, 180) ||
      typeof isActive !== "boolean"
    ) {
      throw new HttpsError("invalid-argument", "Restaurant details are invalid.");
    }

    const id =
      typeof data.id === "string" && data.id.trim()
        ? requiredText(data.id, "Restaurant ID", 128)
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
          updatedBy: request.auth.uid,
          ...(restaurantSnapshot.exists
            ? {}
            : { createdAt: FieldValue.serverTimestamp() }),
        },
        { merge: true }
      );
      transaction.set(
        auditRef,
        auditRecord(request, "restaurant_saved", id, { isActive })
      );
    });
    return { id };
  }
);

exports.assignRestaurantManager = onCall(
  { region: "us-central1" },
  async (request) => {
    await requireAdmin(request);
    const email = requiredText(request.data?.email, "Manager email", 254)
      .toLowerCase();
    const restaurantId = requiredText(
      request.data?.restaurantId,
      "Restaurant ID",
      128
    );

    let account;
    try {
      account = await getAuth().getUserByEmail(email);
    } catch (error) {
      if (error.code === "auth/user-not-found") {
        throw new HttpsError("not-found", "Manager account was not found.");
      }
      throw error;
    }

    if (account.disabled) {
      throw new HttpsError(
        "failed-precondition",
        "This account is disabled and cannot be assigned."
      );
    }
    if (hasCompanyAdminClaims(account.customClaims, account.email)) {
      throw new HttpsError(
        "failed-precondition",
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
        throw new HttpsError("not-found", "Restaurant was not found.");
      }
      if (
        staffSnapshot.exists &&
        staffSnapshot.data().role !== "restaurant"
      ) {
        throw new HttpsError(
          "failed-precondition",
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
          assignedBy: request.auth.uid,
        },
        { merge: true }
      );
      transaction.set(
        auditRef,
        auditRecord(request, "restaurant_manager_assigned", account.uid, {
          restaurantId,
        })
      );
    });
    return { uid: account.uid, restaurantId };
  }
);

exports.cancelOrder = onCall(
  { region: "us-central1" },
  async (request) => {
    await requireAdmin(request);
    const orderId = requiredText(request.data?.orderId, "Order ID", 128);
    const reason = requiredText(request.data?.reason, "Cancellation reason", 500);
    const orderRef = db.collection("orders").doc(orderId);
    const auditRef = db.collection("adminAuditLogs").doc();
    await db.runTransaction(async (transaction) => {
      const orderSnapshot = await transaction.get(orderRef);
      if (!orderSnapshot.exists) {
        throw new HttpsError("not-found", "Order was not found.");
      }
      const order = orderSnapshot.data();
      if (["COMPLETE", "CANCELLED"].includes(order.status)) {
        throw new HttpsError(
          "failed-precondition",
          "This order cannot be cancelled."
        );
      }
      transaction.update(orderRef, {
        status: "CANCELLED",
        cancellationReason: reason,
        cancelledAt: FieldValue.serverTimestamp(),
        cancelledBy: request.auth.uid,
      });
      transaction.set(
        auditRef,
        auditRecord(request, "order_cancelled", orderId, { reason })
      );
    });
    return { orderId, status: "CANCELLED" };
  }
);

exports.updatePlatformSettings = onCall(
  { region: "us-central1" },
  async (request) => {
    await requireAdmin(request);
    const deliveryFee = Number(request.data?.deliveryFee);
    const serviceableArea = request.data?.serviceableArea;
    const validPolygons = getServiceAreaPolygons(serviceableArea);
    if (
      !Number.isFinite(deliveryFee) ||
      deliveryFee < 0 ||
      deliveryFee > 100000 ||
      !validPolygons
    ) {
      throw new HttpsError(
        "invalid-argument",
        "Delivery fee or service area is invalid."
      );
    }

    const cleanDeliveryFee = roundCurrency(deliveryFee);
    const vertexCount = getServiceAreaVertexCount(serviceableArea);
    const settingsRef = db.collection("platformSettings").doc("delivery");
    const auditRef = db.collection("adminAuditLogs").doc();
    await db.runTransaction(async (transaction) => {
      transaction.set(
        settingsRef,
        {
          deliveryFee: cleanDeliveryFee,
          serviceableArea,
          updatedAt: FieldValue.serverTimestamp(),
          updatedBy: request.auth.uid,
        },
        { merge: true }
      );
      transaction.set(
        auditRef,
        auditRecord(request, "delivery_settings_updated", "delivery", {
          deliveryFee: cleanDeliveryFee,
          vertexCount,
          polygonCount: validPolygons.length,
        })
      );
    });
    return {
      deliveryFee: cleanDeliveryFee,
      vertexCount,
      polygonCount: validPolygons.length,
    };
  }
);