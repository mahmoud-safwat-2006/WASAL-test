import { useState, useEffect, useRef, useMemo } from "react";
import {
  View,
  Text,
  useWindowDimensions,
  Pressable,
  Alert,
} from "react-native";
import BottomSheet, { BottomSheetFlatList } from "@gorhom/bottom-sheet";
import OrderItem from "../../components/OrderItem";
import MapLibreGL from "@maplibre/maplibre-react-native";
import { Entypo } from "@expo/vector-icons";
import { auth, db } from "../../../firebase/firebase.js";
import { MAP_STYLE_URL } from "../../mapConfig";
import * as Location from "expo-location";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";

const ACTIVE_DRIVER_STATUSES = ["DRIVERACCEPTED", "DRIVERPICKEDUP"];
const DEFAULT_MAP_CENTER = [31.2357, 30.0444];

function hasValidRestaurantCoords(order) {
  return (
    typeof order?.restaurantLatitude === "number" &&
    Number.isFinite(order.restaurantLatitude) &&
    order.restaurantLatitude >= -90 &&
    order.restaurantLatitude <= 90 &&
    typeof order?.restaurantLongitude === "number" &&
    Number.isFinite(order.restaurantLongitude) &&
    order.restaurantLongitude >= -180 &&
    order.restaurantLongitude <= 180
  );
}

const OrdersScreen = ({ onSignOut }) => {
  const [availableOrders, setAvailableOrders] = useState([]);
  const [activeOrders, setActiveOrders] = useState([]);
  const [ordersError, setOrdersError] = useState("");
  const [locationError, setLocationError] = useState("");
  const [hasLocationPermission, setHasLocationPermission] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let isCancelled = false;
    Location.requestForegroundPermissionsAsync()
      .then(({ status }) => {
        if (isCancelled) return;
        if (status !== "granted") {
          setHasLocationPermission(false);
          setLocationError(
            "Allow location access to show your position on the map."
          );
        } else {
          setHasLocationPermission(true);
          setLocationError("");
        }
      })
      .catch((error) => {
        console.error("Failed to request location permission:", error);
        if (!isCancelled) {
          setHasLocationPermission(false);
          setLocationError("Could not access your location.");
        }
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const ordersRef = collection(db, "orders");
    const driverUid = auth.currentUser?.uid;

    const readyOrdersQuery = query(
      ordersRef,
      where("status", "==", "READY"),
      orderBy("createdAt", "desc"),
      limit(50)
    );

    const unsubscribeReady = onSnapshot(
      readyOrdersQuery,
      (querySnapshot) => {
        if (!isMounted) return;
        setAvailableOrders(
          querySnapshot.docs.map((orderDoc) => ({
            ...orderDoc.data(),
            id: orderDoc.id,
          }))
        );
        setOrdersError("");
      },
      (error) => {
        if (!isMounted) return;
        console.error("Failed to load available orders:", error);
        setOrdersError(
          "Could not load orders. Check your connection and permissions."
        );
      }
    );

    let unsubscribeActive = () => {};
    if (driverUid) {
      const activeOrdersQuery = query(
        ordersRef,
        where("driverId", "==", driverUid),
        where("status", "in", ACTIVE_DRIVER_STATUSES),
        orderBy("createdAt", "desc"),
        limit(20)
      );

      unsubscribeActive = onSnapshot(
        activeOrdersQuery,
        (querySnapshot) => {
          if (!isMounted) return;
          setActiveOrders(
            querySnapshot.docs.map((orderDoc) => ({
              ...orderDoc.data(),
              id: orderDoc.id,
            }))
          );
        },
        (error) => {
          if (!isMounted) return;
          console.error("Failed to load active deliveries:", error);
          setOrdersError("Could not load your active deliveries.");
        }
      );
    }

    return () => {
      isMounted = false;
      unsubscribeReady();
      unsubscribeActive();
    };
  }, []);

  const handleSignOut = async () => {
    if (isSigningOut || !onSignOut) return;
    setIsSigningOut(true);
    try {
      await onSignOut();
    } catch (error) {
      console.error("Driver sign-out failed:", error);
      if (isMountedRef.current) {
        Alert.alert("Sign Out Failed", "Could not sign out. Please try again.");
      }
    } finally {
      if (isMountedRef.current) {
        setIsSigningOut(false);
      }
    }
  };

  const bottomSheetRef = useRef(null);
  const { width, height } = useWindowDimensions();
  const snapPoints = useMemo(() => ["12%", "90%"], []);

  const mapOrders = useMemo(
    () =>
      [...activeOrders, ...availableOrders].filter(hasValidRestaurantCoords),
    [activeOrders, availableOrders]
  );

  return (
    <View style={{ backgroundColor: "white", flex: 1 }}>
      <MapLibreGL.MapView
        style={{ height, width }}
        styleURL={MAP_STYLE_URL}
        localizeLabels
        attributionEnabled
      >
        <MapLibreGL.Camera
          defaultSettings={{
            centerCoordinate: DEFAULT_MAP_CENTER,
            zoomLevel: 11,
          }}
          followUserLocation={hasLocationPermission}
          followZoomLevel={13}
        />
        {hasLocationPermission ? <MapLibreGL.UserLocation visible /> : null}
        {mapOrders.map((order) => (
          <MapLibreGL.PointAnnotation
            key={order.id}
            id={`restaurant-${order.id}`}
            title={order.restaurantName || "Restaurant"}
            snippet={order.restaurantAddress || ""}
            coordinate={[order.restaurantLongitude, order.restaurantLatitude]}
          >
            <View
              style={{ backgroundColor: "green", padding: 5, borderRadius: 20 }}
            >
              <Entypo name="shop" size={24} color="white" />
            </View>
          </MapLibreGL.PointAnnotation>
        ))}
      </MapLibreGL.MapView>

      <Pressable
        accessibilityRole="button"
        disabled={isSigningOut}
        onPress={handleSignOut}
        style={{
          position: "absolute",
          top: 56,
          right: 16,
          zIndex: 10,
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderRadius: 20,
          backgroundColor: "white",
          elevation: 4,
          opacity: isSigningOut ? 0.65 : 1,
        }}
      >
        <Text style={{ color: "#0b847c", fontWeight: "700" }}>
          {isSigningOut ? "Signing out..." : "Sign out"}
        </Text>
      </Pressable>

      <BottomSheet ref={bottomSheetRef} snapPoints={snapPoints}>
        <View style={{ alignItems: "center", marginBottom: 16 }}>
          {ordersError ? (
            <Text style={{ color: "red", marginHorizontal: 16, marginBottom: 8 }}>
              {ordersError}
            </Text>
          ) : null}
          {locationError ? (
            <Text style={{ color: "grey", marginHorizontal: 16, marginBottom: 8 }}>
              {locationError}
            </Text>
          ) : null}
          <Text
            style={{
              fontSize: 20,
              fontWeight: "600",
              letterSpacing: 0.5,
              paddingBottom: 5,
            }}
          >
            You&apos;re Online
          </Text>
          <Text style={{ letterSpacing: 0.5, color: "grey" }}>
            Active: {activeOrders.length} · Available: {availableOrders.length}
          </Text>
        </View>

        <BottomSheetFlatList
          data={availableOrders}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={
            activeOrders.length > 0 ? (
              <View style={{ marginBottom: 12 }}>
                <Text
                  style={{
                    marginHorizontal: 12,
                    marginBottom: 4,
                    fontSize: 15,
                    fontWeight: "700",
                    color: "#0b847c",
                  }}
                >
                  My Active Deliveries (Tap to resume)
                </Text>
                {activeOrders.map((item) => (
                  <OrderItem key={item.id} order={item} />
                ))}
              </View>
            ) : null
          }
          ListEmptyComponent={
            activeOrders.length === 0 ? (
              <Text
                style={{
                  textAlign: "center",
                  color: "grey",
                  marginTop: 24,
                  paddingHorizontal: 16,
                }}
              >
                No orders ready for pickup right now.
              </Text>
            ) : null
          }
          renderItem={({ item }) => <OrderItem order={item} />}
        />
      </BottomSheet>
    </View>
  );
};

export default OrdersScreen;