import { useCallback, useEffect, useRef, useState } from "react";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { auth, db } from "../firebase/firebase";

const sections = [
  { id: "drivers", label: "Drivers" },
  { id: "restaurants", label: "Restaurants" },
  { id: "orders", label: "Orders" },
  { id: "customers", label: "Customers" },
  { id: "operations", label: "Operations" },
  { id: "audit", label: "Audit log" },
];

const defaultArea = [
  { latitude: 31.65, longitude: 25.0 },
  { latitude: 31.7, longitude: 34.9 },
  { latitude: 29.5, longitude: 35.0 },
  { latitude: 27.8, longitude: 34.5 },
  { latitude: 24.0, longitude: 35.6 },
  { latitude: 22.0, longitude: 36.9 },
  { latitude: 22.0, longitude: 25.0 },
  { latitude: 25.0, longitude: 24.7 },
  { latitude: 29.0, longitude: 24.7 },
];

const emptyRestaurant = {
  id: "",
  name: "",
  address: "",
  genre: "",
  image: "",
  lat: "",
  lng: "",
  isActive: true,
};

const RESTAURANT_FIELDS = [
  ["name", "Restaurant name", "text", 120],
  ["address", "Address", "text", 240],
  ["genre", "Category", "text", 80],
  ["image", "Image URL (optional)", "url", 2048],
  ["lat", "Latitude", "number", undefined],
  ["lng", "Longitude", "number", undefined],
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const dateLabel = (timestamp) => {
  if (!timestamp?.toDate) return "—";
  return timestamp.toDate().toLocaleString();
};

const formatOrderTotal = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? `EGP ${parsed.toFixed(2)}` : "—";
};

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

function isValidCoordinate(value, min, max) {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );
}

function isValidServiceableArea(area) {
  if (!Array.isArray(area) || area.length === 0) return false;
  const polygons = Array.isArray(area[0]) ? area : [area];
  if (polygons.length > 10) return false;
  const totalVertices = polygons.reduce(
    (sum, polygon) => sum + (Array.isArray(polygon) ? polygon.length : 0),
    0
  );
  if (totalVertices > 100) return false;
  return polygons.every(
    (polygon) =>
      Array.isArray(polygon) &&
      polygon.length >= 3 &&
      polygon.every(
        (point) =>
          point &&
          isValidCoordinate(point.latitude, -90, 90) &&
          isValidCoordinate(point.longitude, -180, 180)
      )
  );
}

const AdminDashboard = ({ adminUser, onSignOut }) => {
  const [activeSection, setActiveSection] = useState("drivers");
  const [records, setRecords] = useState([]);
  const [pendingApplications, setPendingApplications] = useState([]);
  const [restaurantManagers, setRestaurantManagers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState("");
  const [restaurantForm, setRestaurantForm] = useState(emptyRestaurant);
  const [managerEmail, setManagerEmail] = useState("");
  const [managerRestaurantId, setManagerRestaurantId] = useState("");
  const [settings, setSettings] = useState({
    deliveryFee: 40,
    serviceableArea: defaultArea,
  });
  const [settingsConfigured, setSettingsConfigured] = useState(false);
  const [areaText, setAreaText] = useState(JSON.stringify(defaultArea, null, 2));
  const [reasonModal, setReasonModal] = useState(null);
  const [reasonText, setReasonText] = useState("");
  const [reasonError, setReasonError] = useState("");

  const requestIdRef = useRef(0);
  const isMountedRef = useRef(true);
  const busyRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!reasonModal) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setReasonModal(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [reasonModal]);

  const callAdminFunction = useCallback(
    async (action, data) => {
      const currentUser = auth.currentUser || adminUser;
      if (!currentUser) {
        throw new Error("Sign in again to continue.");
      }

      const sendRequest = async (forceRefresh) => {
        const token = await currentUser.getIdToken(forceRefresh);
        const response = await fetch("/api/wasal", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ action, data: data || {} }),
        });
        const payload = await response.json().catch(() => ({}));
        return { response, payload };
      };

      let { response, payload } = await sendRequest(false);
      if (response.status === 401) {
        ({ response, payload } = await sendRequest(true));
      }

      if (!response.ok) {
        throw new Error(
          payload?.error?.message || "The action could not be completed."
        );
      }

      return payload?.data;
    },
    [adminUser]
  );

  const loadSection = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    setMessage("");

    try {
      if (activeSection === "drivers") {
        const [applicationsSnapshot, driversSnapshot] = await Promise.all([
          getDocs(
            query(
              collection(db, "driverApplications"),
              where("status", "==", "pending"),
              limit(200)
            )
          ),
          getDocs(
            query(
              collection(db, "staff"),
              where("role", "==", "driver"),
              limit(200)
            )
          ),
        ]);
        if (!isMountedRef.current || requestId !== requestIdRef.current) return false;
        setPendingApplications(
          applicationsSnapshot.docs.map((snapshot) => ({
            ...snapshot.data(),
            id: snapshot.id,
          }))
        );
        setRecords(
          driversSnapshot.docs.map((snapshot) => ({
            ...snapshot.data(),
            id: snapshot.id,
          }))
        );
      } else if (activeSection === "restaurants") {
        const [snapshot, managersSnapshot] = await Promise.all([
          getDocs(query(collection(db, "restaurants"), limit(200))),
          getDocs(
            query(
              collection(db, "staff"),
              where("role", "==", "restaurant"),
              limit(200)
            )
          ),
        ]);
        if (!isMountedRef.current || requestId !== requestIdRef.current) return false;
        setRecords(
          snapshot.docs.map((restaurant) => ({
            ...restaurant.data(),
            id: restaurant.id,
          }))
        );
        setRestaurantManagers(
          managersSnapshot.docs.map((manager) => ({
            ...manager.data(),
            id: manager.id,
          }))
        );
      } else if (activeSection === "orders") {
        const snapshot = await getDocs(
          query(
            collection(db, "orders"),
            orderBy("createdAt", "desc"),
            limit(100)
          )
        );
        if (!isMountedRef.current || requestId !== requestIdRef.current) return false;
        setRecords(
          snapshot.docs.map((order) => ({ ...order.data(), id: order.id }))
        );
      } else if (activeSection === "customers") {
        const snapshot = await getDocs(
          query(collection(db, "user"), limit(100))
        );
        if (!isMountedRef.current || requestId !== requestIdRef.current) return false;
        setRecords(
          snapshot.docs.map((user) => ({ ...user.data(), id: user.id }))
        );
      } else if (activeSection === "operations") {
        const snapshot = await getDoc(doc(db, "platformSettings", "delivery"));
        if (!isMountedRef.current || requestId !== requestIdRef.current) return false;
        setSettingsConfigured(snapshot.exists());
        const savedFee = snapshot.exists() ? snapshot.data().deliveryFee : undefined;
        const nextSettings = snapshot.exists()
          ? {
              deliveryFee:
                typeof savedFee === "number" && Number.isFinite(savedFee)
                  ? savedFee
                  : 40,
              serviceableArea: isValidServiceableArea(snapshot.data().serviceableArea)
                ? snapshot.data().serviceableArea
                : defaultArea,
            }
          : { deliveryFee: 40, serviceableArea: defaultArea };
        setSettings(nextSettings);
        setAreaText(JSON.stringify(nextSettings.serviceableArea, null, 2));
        setRecords([]);
      } else if (activeSection === "audit") {
        const snapshot = await getDocs(
          query(
            collection(db, "adminAuditLogs"),
            orderBy("createdAt", "desc"),
            limit(100)
          )
        );
        if (!isMountedRef.current || requestId !== requestIdRef.current) return false;
        setRecords(
          snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id }))
        );
      }
      return true;
    } catch (loadError) {
      if (!isMountedRef.current || requestId !== requestIdRef.current) return false;
      console.error(`Failed to load admin ${activeSection}:`, loadError);
      setError(
        loadError.code === "permission-denied"
          ? "Access was denied. Sign in with an administrator account."
          : "Could not load this section. Check the connection and try again."
      );
      return false;
    } finally {
      if (isMountedRef.current && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [activeSection]);

  useEffect(() => {
    loadSection();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadSection]);

  const runAction = async (id, action, successMessage) => {
    if (busyRef.current || busyId) return false;
    busyRef.current = true;
    setBusyId(id);
    setError("");
    setMessage("");
    try {
      await action();
      if (!isMountedRef.current) return false;
      const refreshed = await loadSection();
      if (!refreshed || !isMountedRef.current) return false;
      setMessage(successMessage);
      return true;
    } catch (actionError) {
      if (!isMountedRef.current) return false;
      console.error("Company admin action failed:", actionError);
      setError(actionError.message || "The action could not be completed.");
      return false;
    } finally {
      busyRef.current = false;
      if (isMountedRef.current) {
        setBusyId("");
      }
    }
  };

  const openReasonPrompt = (config) => {
    if (busyRef.current || busyId) return;
    setReasonText("");
    setReasonError("");
    setReasonModal(config);
  };

  const submitReasonModal = async (event) => {
    event.preventDefault();
    const trimmedReason = reasonText.trim();
    if (!trimmedReason || trimmedReason.length > 500) {
      setReasonError("Enter a reason between 1 and 500 characters.");
      return;
    }
    const currentModal = reasonModal;
    setReasonModal(null);
    await currentModal.onConfirm(trimmedReason);
  };

  const reviewApplication = (application, decision) => {
    if (decision === "rejected") {
      openReasonPrompt({
        title: "Reject driver application",
        label: "Reason the applicant can act on",
        confirmLabel: "Confirm rejection",
        onConfirm: (reason) =>
          runAction(
            application.id,
            () =>
              callAdminFunction("reviewDriverApplication", {
                uid: application.id,
                decision: "rejected",
                reason,
              }),
            "Application rejected."
          ),
      });
      return;
    }

    runAction(
      application.id,
      () =>
        callAdminFunction("reviewDriverApplication", {
          uid: application.id,
          decision: "approved",
          reason: "",
        }),
      "Application approved."
    );
  };

  const changeDriverStatus = (driver) => {
    const status = driver.status === "suspended" ? "active" : "suspended";
    return runAction(
      driver.id,
      () => callAdminFunction("setDriverStatus", { uid: driver.id, status }),
      `Driver ${status === "active" ? "reactivated" : "suspended"}.`
    );
  };

  const changeRestaurantManagerStatus = (manager) => {
    const status = manager.status === "suspended" ? "active" : "suspended";
    return runAction(
      manager.id,
      () =>
        callAdminFunction("setRestaurantManagerStatus", {
          uid: manager.id,
          status,
        }),
      `Restaurant manager ${status === "active" ? "reactivated" : "suspended"}.`
    );
  };

  const changeCustomerStatus = (customer) => {
    const enabled = customer.accountStatus === "suspended";
    return runAction(
      customer.id,
      () => callAdminFunction("setCustomerStatus", { uid: customer.id, enabled }),
      `Customer ${enabled ? "reactivated" : "suspended"}.`
    );
  };

  const saveRestaurant = (event) => {
    event.preventDefault();
    const trimmedName = restaurantForm.name.trim();
    const trimmedAddress = restaurantForm.address.trim();
    const trimmedGenre = restaurantForm.genre.trim();
    const trimmedImage = restaurantForm.image.trim();
    const latRaw = String(restaurantForm.lat ?? "").trim();
    const lngRaw = String(restaurantForm.lng ?? "").trim();
    const lat = Number(latRaw);
    const lng = Number(lngRaw);

    if (!trimmedName || !trimmedAddress || !trimmedGenre) {
      setError("Restaurant name, address, and category are required.");
      return;
    }
    if (
      !latRaw ||
      !lngRaw ||
      !isValidCoordinate(lat, -90, 90) ||
      !isValidCoordinate(lng, -180, 180)
    ) {
      setError(
        "Latitude must be between -90 and 90, and longitude between -180 and 180."
      );
      return;
    }
    if (trimmedImage && !isValidHttpUrl(trimmedImage)) {
      setError("Image URL must be a valid http or https link.");
      return;
    }

    const data = {
      id: restaurantForm.id,
      name: trimmedName,
      address: trimmedAddress,
      genre: trimmedGenre,
      image: trimmedImage,
      lat,
      lng,
      isActive: Boolean(restaurantForm.isActive),
    };

    return runAction(
      restaurantForm.id || "new-restaurant",
      async () => {
        await callAdminFunction("upsertRestaurant", data);
        if (isMountedRef.current) {
          setRestaurantForm(emptyRestaurant);
        }
      },
      "Restaurant saved."
    );
  };

  const assignManager = (event) => {
    event.preventDefault();
    const trimmedEmail = managerEmail.trim();
    if (!managerRestaurantId || !trimmedEmail) {
      setError("Select a restaurant and enter a manager email.");
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError("Enter a valid manager email address.");
      return;
    }
    return runAction(
      managerRestaurantId,
      () =>
        callAdminFunction("assignRestaurantManager", {
          restaurantId: managerRestaurantId,
          email: trimmedEmail,
        }),
      "Restaurant manager assigned."
    ).then((succeeded) => {
      if (succeeded && isMountedRef.current) {
        setManagerEmail("");
        setManagerRestaurantId("");
      }
    });
  };

  const cancelOrder = (order) => {
    openReasonPrompt({
      title: `Cancel order #${order.id}`,
      label: "Cancellation reason",
      confirmLabel: "Cancel order",
      onConfirm: (reason) =>
        runAction(
          order.id,
          () =>
            callAdminFunction("cancelOrder", {
              orderId: order.id,
              reason,
            }),
          "Order cancelled."
        ),
    });
  };

  const saveOperations = (event) => {
    event.preventDefault();
    const rawFee = String(settings.deliveryFee ?? "").trim();
    const numericFee = Number(rawFee);
    if (
      !rawFee ||
      !Number.isFinite(numericFee) ||
      numericFee < 0 ||
      numericFee > 100000
    ) {
      setError("Delivery fee must be between 0 and 100000.");
      return;
    }
    let serviceableArea;
    try {
      serviceableArea = JSON.parse(areaText);
    } catch {
      setError("Service area must be valid JSON coordinates.");
      return;
    }
    if (!isValidServiceableArea(serviceableArea)) {
      setError(
        "Service area must be a valid polygon or array of polygons (at least 3 valid lat/lng points each, max 100 points total)."
      );
      return;
    }

    return runAction(
      "delivery-settings",
      () =>
        callAdminFunction("updatePlatformSettings", {
          deliveryFee: Math.round(numericFee * 100) / 100,
          serviceableArea,
        }),
      "Delivery settings saved."
    );
  };

  const renderDrivers = () => (
    <>
      <Section title="Applications awaiting review">
        {pendingApplications.length ? (
          pendingApplications.map((application) => (
            <article className="rounded-xl border bg-white p-4" key={application.id}>
              <div className="grid gap-2 sm:grid-cols-2">
                <p><strong>Name:</strong> {application.fullName}</p>
                <p><strong>Email:</strong> {application.email}</p>
                <p><strong>Phone:</strong> {application.phoneNumber}</p>
                <p><strong>Service area:</strong> {application.serviceArea}</p>
                <p><strong>Vehicle:</strong> {application.vehicleType}</p>
                <p><strong>Plate:</strong> {application.licensePlate}</p>
              </div>
              <p className="mt-2 text-sm text-gray-500">
                Submitted {dateLabel(application.submittedAt)}
              </p>
              <div className="mt-4 flex gap-2">
                <ActionButton
                  disabled={Boolean(busyId)}
                  onClick={() => reviewApplication(application, "approved")}
                >
                  Approve
                </ActionButton>
                <ActionButton
                  disabled={Boolean(busyId)}
                  onClick={() => reviewApplication(application, "rejected")}
                  tone="danger"
                >
                  Reject
                </ActionButton>
              </div>
            </article>
          ))
        ) : (
          <EmptyState>No pending applications.</EmptyState>
        )}
      </Section>
      <Section title="Driver access">
        {records.map((driver) => (
          <article
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4"
            key={driver.id}
          >
            <div>
              <p className="font-semibold">{driver.fullName || driver.email}</p>
              <p className="text-sm text-gray-500">
                {driver.email} · {driver.serviceArea || "No area set"}
              </p>
              <p className="text-sm text-gray-500">
                Status: {driver.status || "active"}
              </p>
            </div>
            <ActionButton
              disabled={Boolean(busyId)}
              onClick={() => changeDriverStatus(driver)}
              tone={driver.status === "suspended" ? "primary" : "danger"}
            >
              {driver.status === "suspended" ? "Reactivate" : "Suspend"}
            </ActionButton>
          </article>
        ))}
        {!records.length ? <EmptyState>No approved drivers found.</EmptyState> : null}
      </Section>
    </>
  );

  const renderRestaurants = () => {
    const restaurantNameById = new Map(records.map((item) => [item.id, item.name]));

    return (
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
        <Section title="Restaurant directory">
          {records.map((restaurant) => (
            <article
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4"
              key={restaurant.id}
            >
              <div>
                <p className="font-semibold">{restaurant.name}</p>
                <p className="text-sm text-gray-500">
                  {restaurant.address} · {restaurant.genre}
                </p>
                <p className="text-sm text-gray-500">
                  {restaurant.isActive === false ? "Inactive" : "Active"}
                </p>
              </div>
              <ActionButton
                disabled={Boolean(busyId)}
                onClick={() => {
                  setRestaurantForm({
                    id: restaurant.id || "",
                    name: restaurant.name || "",
                    address: restaurant.address || "",
                    genre: restaurant.genre || "",
                    image: restaurant.image || "",
                    lat:
                      restaurant.lat !== undefined && restaurant.lat !== null
                        ? String(restaurant.lat)
                        : "",
                    lng:
                      restaurant.lng !== undefined && restaurant.lng !== null
                        ? String(restaurant.lng)
                        : "",
                    isActive: restaurant.isActive !== false,
                  });
                }}
              >
                Edit
              </ActionButton>
            </article>
          ))}
          {!records.length ? <EmptyState>No restaurants found.</EmptyState> : null}
        </Section>
        <div className="space-y-6">
          <Section title="Restaurant manager access">
            {restaurantManagers.map((manager) => (
              <article
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4"
                key={manager.id}
              >
                <div>
                  <p className="font-semibold">{manager.email || manager.id}</p>
                  <p className="text-sm text-gray-500">
                    Restaurant:{" "}
                    {restaurantNameById.get(manager.restaurantId) ||
                      manager.restaurantId ||
                      "Unassigned"}{" "}
                    · Status: {manager.status || "active"}
                  </p>
                </div>
                <ActionButton
                  disabled={Boolean(busyId)}
                  onClick={() => changeRestaurantManagerStatus(manager)}
                  tone={manager.status === "suspended" ? "primary" : "danger"}
                >
                  {manager.status === "suspended" ? "Reactivate" : "Suspend"}
                </ActionButton>
              </article>
            ))}
            {!restaurantManagers.length ? (
              <EmptyState>No restaurant managers found.</EmptyState>
            ) : null}
          </Section>
          <Section title={restaurantForm.id ? "Edit restaurant" : "Add restaurant"}>
            <form className="space-y-3" onSubmit={saveRestaurant}>
              {RESTAURANT_FIELDS.map(([name, label, inputType, maxLength]) => (
                <label className="block text-sm font-medium" key={name}>
                  {label}
                  <input
                    className="mt-1 w-full rounded-lg border p-2"
                    maxLength={maxLength}
                    onChange={(event) =>
                      setRestaurantForm((current) => ({
                        ...current,
                        [name]: event.target.value,
                      }))
                    }
                    required={name !== "image"}
                    step={inputType === "number" ? "any" : undefined}
                    type={inputType}
                    value={restaurantForm[name]}
                  />
                </label>
              ))}
              <label className="flex items-center gap-2 text-sm">
                <input
                  checked={restaurantForm.isActive}
                  onChange={(event) =>
                    setRestaurantForm((current) => ({
                      ...current,
                      isActive: event.target.checked,
                    }))
                  }
                  type="checkbox"
                />
                Restaurant is active
              </label>
              <ActionButton disabled={Boolean(busyId)}>
                Save restaurant
              </ActionButton>
              {restaurantForm.id ? (
                <button
                  className="ml-3 text-sm text-gray-600 underline"
                  onClick={() => setRestaurantForm(emptyRestaurant)}
                  type="button"
                >
                  Cancel edit
                </button>
              ) : null}
            </form>
          </Section>

          <Section title="Assign restaurant manager">
            <form className="space-y-3" onSubmit={assignManager}>
              <label className="block text-sm font-medium">
                Restaurant
                <select
                  className="mt-1 w-full rounded-lg border bg-white p-2"
                  onChange={(event) => setManagerRestaurantId(event.target.value)}
                  required
                  value={managerRestaurantId}
                >
                  <option value="">Select a restaurant</option>
                  {records.map((restaurant) => (
                    <option key={restaurant.id} value={restaurant.id}>
                      {restaurant.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium">
                Manager account email
                <input
                  className="mt-1 w-full rounded-lg border p-2"
                  onChange={(event) => setManagerEmail(event.target.value)}
                  placeholder="manager@example.com"
                  required
                  type="email"
                  value={managerEmail}
                />
              </label>
              <ActionButton disabled={Boolean(busyId)}>
                Assign manager
              </ActionButton>
            </form>
          </Section>
        </div>
      </div>
    );
  };

  const renderOrders = () => (
    <Section title="Latest orders (up to 100)">
      {records.map((order) => (
        <article
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4"
          key={order.id}
        >
          <div>
            <p className="font-semibold">
              {order.restaurantName || "Restaurant"} · {order.status}
            </p>
            <p className="text-sm text-gray-500">
              Order {order.id} · Customer {order.userFirstName || order.userId}
            </p>
            <p className="text-sm text-gray-500">
              Total {formatOrderTotal(order.total)} · {dateLabel(order.createdAt)}
            </p>
            {order.status === "CANCELLED" ? (
              <p className="text-sm text-red-700">
                Cancellation: {order.cancellationReason || "No reason provided"}
              </p>
            ) : null}
          </div>
          {!["COMPLETE", "CANCELLED"].includes(order.status) ? (
            <ActionButton
              disabled={Boolean(busyId)}
              onClick={() => cancelOrder(order)}
              tone="danger"
            >
              Cancel order
            </ActionButton>
          ) : null}
        </article>
      ))}
      {!records.length ? <EmptyState>No orders found.</EmptyState> : null}
    </Section>
  );

  const renderCustomers = () => (
    <Section title="Customer accounts (first 100)">
      {records.map((customer) => {
        const isSuspended = customer.accountStatus === "suspended";
        const name = [customer.firstName, customer.lastName]
          .filter(Boolean)
          .join(" ");
        return (
          <article
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4"
            key={customer.id}
          >
            <div>
              <p className="font-semibold">{name || customer.id}</p>
              <p className="text-sm text-gray-500">
                {customer.phoneNumber || "No phone"} · {customer.address || "No address"}
              </p>
              <p className="text-sm text-gray-500">
                {isSuspended ? "Suspended" : "Active"}
              </p>
            </div>
            <ActionButton
              disabled={Boolean(busyId)}
              onClick={() => changeCustomerStatus(customer)}
              tone={isSuspended ? "primary" : "danger"}
            >
              {isSuspended ? "Reactivate" : "Suspend"}
            </ActionButton>
          </article>
        );
      })}
      {!records.length ? <EmptyState>No customers found.</EmptyState> : null}
    </Section>
  );

  const renderOperations = () => (
    <Section title="Delivery settings">
      {!settingsConfigured ? (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          No saved delivery settings yet. The app is using its existing EGP 40 fee and default Egypt service area until you save this form.
        </p>
      ) : null}
      <form className="max-w-3xl space-y-4" onSubmit={saveOperations}>
        <label className="block text-sm font-medium">
          Delivery fee (EGP)
          <input
            className="mt-1 w-full rounded-lg border p-3"
            min="0"
            max="100000"
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                deliveryFee: event.target.value,
              }))
            }
            required
            step="0.01"
            type="number"
            value={settings.deliveryFee}
          />
        </label>
        <label className="block text-sm font-medium">
          Service area polygon (JSON array of latitude/longitude points or polygons)
          <textarea
            className="mt-1 min-h-64 w-full rounded-lg border p-3 font-mono text-xs"
            onChange={(event) => setAreaText(event.target.value)}
            required
            value={areaText}
          />
        </label>
        <p className="text-sm text-gray-500">
          Points must form valid polygon(s). New orders outside this service area are rejected by the server.
        </p>
        <ActionButton disabled={Boolean(busyId)}>
          Save delivery settings
        </ActionButton>
      </form>
    </Section>
  );

  const renderAudit = () => (
    <Section title="Latest privileged actions (up to 100)">
      {records.map((entry) => (
        <article className="rounded-xl border bg-white p-4" key={entry.id}>
          <p className="font-semibold">{entry.action}</p>
          <p className="mt-1 text-sm text-gray-600">
            {entry.actorEmail || entry.actorUid} · {entry.resourceId} · {dateLabel(entry.createdAt)}
          </p>
          {Object.keys(entry.details || {}).length ? (
            <pre className="mt-2 overflow-auto rounded bg-slate-50 p-2 text-xs">
              {JSON.stringify(entry.details, null, 2)}
            </pre>
          ) : null}
        </article>
      ))}
      {!records.length ? <EmptyState>No audit records found.</EmptyState> : null}
    </Section>
  );

  const renderSection = () => {
    if (activeSection === "drivers") return renderDrivers();
    if (activeSection === "restaurants") return renderRestaurants();
    if (activeSection === "orders") return renderOrders();
    if (activeSection === "customers") return renderCustomers();
    if (activeSection === "operations") return renderOperations();
    return renderAudit();
  };

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      {reasonModal ? (
        <div
          aria-labelledby="reason-modal-title"
          aria-modal="true"
          className="fixed inset-0 z-20 flex items-center justify-center bg-black/50 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setReasonModal(null);
            }
          }}
          role="dialog"
        >
          <form
            onSubmit={submitReasonModal}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2 id="reason-modal-title" className="text-lg font-bold text-slate-900">
              {reasonModal.title}
            </h2>
            <label className="block text-sm font-medium text-slate-700">
              {reasonModal.label}
              <textarea
                autoFocus
                className="mt-2 min-h-28 w-full rounded-lg border p-3 text-sm"
                maxLength={500}
                onChange={(event) => {
                  setReasonText(event.target.value);
                  setReasonError("");
                }}
                required
                value={reasonText}
              />
            </label>
            {reasonError ? (
              <p role="alert" className="text-sm text-red-600">
                {reasonError}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="rounded-lg border px-4 py-2 text-sm font-semibold text-slate-700"
                onClick={() => setReasonModal(null)}
              >
                Cancel
              </button>
              <ActionButton tone="danger">{reasonModal.confirmLabel}</ActionButton>
            </div>
          </form>
        </div>
      ) : null}

      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-emerald-800">
            Wasal company administration
          </h1>
          <p className="mt-1 text-sm font-semibold text-slate-700">
            {adminUser?.displayName || "Company administrator"}
          </p>
          <p className="text-sm text-slate-600">{adminUser?.email}</p>
        </div>
        <button
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700"
          onClick={onSignOut}
          type="button"
        >
          Sign out
        </button>
      </header>

      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Administration sections">
        {sections.map((section) => (
          <button
            aria-current={activeSection === section.id ? "page" : undefined}
            className={`rounded-lg px-4 py-2 font-semibold ${
              activeSection === section.id
                ? "bg-emerald-700 text-white"
                : "bg-white text-slate-700 shadow-sm"
            }`}
            key={section.id}
            onClick={() => setActiveSection(section.id)}
            type="button"
          >
            {section.label}
          </button>
        ))}
        <button
          className="rounded-lg border bg-white px-4 py-2 font-semibold text-slate-700"
          disabled={loading}
          onClick={loadSection}
          type="button"
        >
          Refresh
        </button>
      </nav>

      {error ? (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </p>
      ) : null}
      {message ? (
        <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-emerald-800">
          {message}
        </p>
      ) : null}
      {loading ? (
        <p className="py-12 text-center text-slate-600">Loading...</p>
      ) : (
        renderSection()
      )}
    </main>
  );
};

function Section({ title, children }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold text-slate-800">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function EmptyState({ children }) {
  return (
    <p className="rounded-xl border border-dashed bg-white p-6 text-center text-slate-500">
      {children}
    </p>
  );
}

function ActionButton({ children, disabled, onClick, tone = "primary" }) {
  const colors =
    tone === "danger"
      ? "bg-red-700 hover:bg-red-800"
      : "bg-emerald-700 hover:bg-emerald-800";
  return (
    <button
      className={`rounded-lg px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${colors}`}
      disabled={disabled}
      onClick={onClick}
      type={onClick ? "button" : "submit"}
    >
      {children}
    </button>
  );
}

export default AdminDashboard;