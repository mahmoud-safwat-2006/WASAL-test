import { useRef, useMemo, useEffect, useState } from "react";
import {
  View,
  Text,
  useWindowDimensions,
  ActivityIndicator,
  Pressable,
  Alert,
  Linking,
} from "react-native";
import BottomSheet, { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { FontAwesome5, Fontisto, MaterialIcons } from "@expo/vector-icons";
import MapLibreGL from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import { useNavigation } from "@react-navigation/native";
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  where,
} from "firebase/firestore";
import { auth, db } from "../../../firebase/firebase";
import DishInfo from "../../components/DishInfo";
import styles from "./styles.js";
import { MAP_STYLE_URL } from "../../mapConfig";

function isValidCoord(lat, lng) {
  return (
    typeof lat === "number" &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    typeof lng === "number" &&
    Number.isFinite(lng) &&
    lng >= -180 &&
    lng <= 180
  );
}

const OrderDelivery = ({ route }) => {
  const initialOrder = route?.params?.order;
  const [order, setOrder] = useState(initialOrder || null);
  const [driverLocation, setDriverLocation] = useState(null);
  const [dishInfo, setDishInfo] = useState([]);
  const [deliveryStatus, setDeliveryStatus] = useState(
    initialOrder?.status || "READY"
  );
  const [locationError, setLocationError] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const navigation = useNavigation();

  const isMountedRef = useRef(true);
  const bottomSheetRef = useRef(null);
  const { width, height } = useWindowDimensions();
  const snapPoints = useMemo(() => ["15%", "95%"], []);
  const mapRef = useRef(null);

  const orderId = order?.id;

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!orderId) return undefined;

    let isCancelled = false;
    let foregroundSubscription;

    const watchDriverLocation = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (isCancelled) return;
        if (status !== "granted") {
          setLocationError(
            "Location permission is required for delivery navigation."
          );
          return;
        }

        const currentLocation = await Location.getCurrentPositionAsync({});
        if (isCancelled) return;
        setDriverLocation({
          latitude: currentLocation.coords.latitude,
          longitude: currentLocation.coords.longitude,
        });

        foregroundSubscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            distanceInterval: 100,
          },
          (updatedLocation) => {
            if (!isCancelled) {
              setDriverLocation({
                latitude: updatedLocation.coords.latitude,
                longitude: updatedLocation.coords.longitude,
              });
            }
          }
        );
        if (isCancelled) {
          foregroundSubscription.remove();
        }
      } catch (error) {
        console.error("Failed to load driver location:", error);
        if (!isCancelled) {
          setLocationError(
            "Could not read your location. Check permissions and try again."
          );
        }
      }
    };

    const loadOrderDishes = async () => {
      try {
        const dishesRef = collection(db, "orderDishes");
        const q = query(dishesRef, where("orderId", "==", orderId));
        const querySnapshot = await getDocs(q);
        if (!isCancelled) {
          setDishInfo(
            querySnapshot.docs.map((dishDoc) => ({
              ...dishDoc.data(),
              _docId: dishDoc.id,
            }))
          );
        }
      } catch (error) {
        console.error("Failed to load order dishes:", error);
        if (!isCancelled) {
          Alert.alert(
            "Order details unavailable",
            "Could not load the dishes for this order."
          );
        }
      }
    };

    const unsubscribeOrder = onSnapshot(
      doc(db, "orders", orderId),
      (snapshot) => {
        if (isCancelled) return;
        if (!snapshot.exists()) {
          Alert.alert("Order removed", "This order is no longer available.");
          return;
        }
        const freshOrder = { ...snapshot.data(), id: snapshot.id };
        setOrder(freshOrder);
        setDeliveryStatus(freshOrder.status);
      },
      (error) => {
        if (!isCancelled) {
          console.error("Failed to subscribe to order updates:", error);
        }
      }
    );

    watchDriverLocation();
    loadOrderDishes();

    return () => {
      isCancelled = true;
      unsubscribeOrder();
      if (foregroundSubscription) {
        foregroundSubscription.remove();
      }
    };
  }, [orderId]);

  const navigateBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate("OrdersScreen");
    }
  };

  if (!orderId) {
    return (
      <View
        style={[
          styles.container,
          { justifyContent: "center", alignItems: "center", padding: 24 },
        ]}
      >
        <Text style={{ textAlign: "center", marginBottom: 16 }}>
          Order details are unavailable.
        </Text>
        <Pressable
          style={[
            styles.buttonContainer,
            { backgroundColor: "#000", width: "100%" },
          ]}
          onPress={navigateBack}
        >
          <Text style={styles.buttonText}>Back to orders</Text>
        </Pressable>
      </View>
    );
  }

  if (!driverLocation) {
    return locationError ? (
      <View
        style={[
          styles.container,
          { justifyContent: "center", alignItems: "center", padding: 24 },
        ]}
      >
        <Text style={{ textAlign: "center", margin: 24 }}>{locationError}</Text>
        <Pressable
          style={[
            styles.buttonContainer,
            { backgroundColor: "#000", width: "100%" },
          ]}
          onPress={navigateBack}
        >
          <Text style={styles.buttonText}>Back to orders</Text>
        </Pressable>
      </View>
    ) : (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#3FC060" />
      </View>
    );
  }

  const hasRestaurantCoords = isValidCoord(
    order.restaurantLatitude,
    order.restaurantLongitude
  );
  const hasCustomerCoords = isValidCoord(order.userLatitude, order.userLongitude);

  const renderButtonTitle = () => {
    if (deliveryStatus === "READY") return "Accept Order ✅";
    if (deliveryStatus === "DRIVERACCEPTED") return "Pick-Up Order 🛵";
    if (deliveryStatus === "DRIVERPICKEDUP") return "Payment Received 💵";
    if (deliveryStatus === "COMPLETE") return "Done 🎉";
    if (deliveryStatus === "CANCELLED") return "Order Cancelled — Back";
    return "Back to Orders";
  };

  const onButtonPressed = async () => {
    if (isUpdating) return;

    if (deliveryStatus === "COMPLETE") {
      navigateBack();
      Alert.alert(
        "Order Delivered 🎉",
        "You delivered the order successfully!",
        [{ text: "OK" }]
      );
      return;
    }

    if (deliveryStatus === "CANCELLED") {
      navigateBack();
      return;
    }

    const nextStatus = {
      READY: "DRIVERACCEPTED",
      DRIVERACCEPTED: "DRIVERPICKEDUP",
      DRIVERPICKEDUP: "COMPLETE",
    }[deliveryStatus];

    if (!nextStatus) {
      navigateBack();
      return;
    }

    const driverUid = auth.currentUser?.uid;
    if (!driverUid) {
      Alert.alert("Session expired", "Sign in again to update this order.");
      return;
    }

    setIsUpdating(true);
    try {
      const orderRef = doc(db, "orders", orderId);
      await runTransaction(db, async (transaction) => {
        const orderSnapshot = await transaction.get(orderRef);
        if (!orderSnapshot.exists()) {
          throw new Error("Order no longer exists.");
        }
        const serverOrder = orderSnapshot.data();
        if (serverOrder.status !== deliveryStatus) {
          throw new Error(
            "This order was updated elsewhere. Return to the order list."
          );
        }
        if (deliveryStatus === "READY" && serverOrder.driverId != null) {
          throw new Error("Another driver already accepted this order.");
        }
        if (deliveryStatus !== "READY" && serverOrder.driverId !== driverUid) {
          throw new Error("This order is assigned to another driver.");
        }

        transaction.update(orderRef, {
          status: nextStatus,
          ...(deliveryStatus === "READY" ? { driverId: driverUid } : {}),
        });
      });

      if (!isMountedRef.current) return;
      setDeliveryStatus(nextStatus);
      bottomSheetRef.current?.collapse();
      if (nextStatus === "DRIVERACCEPTED") {
        mapRef.current?.setCamera({
          centerCoordinate: [driverLocation.longitude, driverLocation.latitude],
          zoomLevel: 15,
          animationDuration: 1000,
        });
      }
    } catch (error) {
      console.error("Failed to update delivery status:", error);
      if (isMountedRef.current) {
        Alert.alert(
          "Order update failed",
          error.code === "permission-denied"
            ? "You do not have permission to update this order."
            : error.message || "Please try again."
        );
      }
    } finally {
      if (isMountedRef.current) {
        setIsUpdating(false);
      }
    }
  };

  const openNavigation = async () => {
    const isGoingToCustomer = deliveryStatus === "DRIVERPICKEDUP";
    const destLat = isGoingToCustomer
      ? order.userLatitude
      : order.restaurantLatitude;
    const destLng = isGoingToCustomer
      ? order.userLongitude
      : order.restaurantLongitude;

    if (!isValidCoord(destLat, destLng)) {
      Alert.alert(
        "Navigation unavailable",
        "Destination coordinates are missing."
      );
      return;
    }

    const url = `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&travelmode=driving`;
    try {
      await Linking.openURL(url);
    } catch (error) {
      console.error("Failed to open navigation:", error);
      Alert.alert("Navigation unavailable", "Could not open a maps app.");
    }
  };

  const callCustomer = async () => {
    const cleanPhone =
      typeof order.userPhoneNumber === "string"
        ? order.userPhoneNumber.replace(/[^\d+]/g, "")
        : "";
    if (!cleanPhone) return;
    try {
      await Linking.openURL(`tel:${cleanPhone}`);
    } catch (error) {
      console.error("Failed to open dialer:", error);
      Alert.alert("Call unavailable", "Could not open the phone dialer.");
    }
  };

  const numericTotal = Number(order.total);
  const formattedTotal = Number.isFinite(numericTotal)
    ? numericTotal.toFixed(2)
    : "0.00";

  return (
    <View style={styles.container}>
      <MapLibreGL.MapView
        style={{ width, height }}
        styleURL={MAP_STYLE_URL}
        localizeLabels
        attributionEnabled
      >
        <MapLibreGL.Camera
          ref={mapRef}
          defaultSettings={{
            centerCoordinate: [
              driverLocation.longitude,
              driverLocation.latitude,
            ],
            zoomLevel: 13,
          }}
          followUserLocation
          followZoomLevel={13}
        />
        <MapLibreGL.UserLocation visible />

        {hasRestaurantCoords ? (
          <MapLibreGL.PointAnnotation
            id={`restaurant-${orderId}`}
            coordinate={[order.restaurantLongitude, order.restaurantLatitude]}
            title={order.restaurantName || "Restaurant"}
            snippet={order.restaurantAddress || ""}
          >
            <View
              style={{ backgroundColor: "green", padding: 5, borderRadius: 20 }}
            >
              <MaterialIcons name="restaurant" size={30} color="white" />
            </View>
          </MapLibreGL.PointAnnotation>
        ) : null}

        {hasCustomerCoords ? (
          <MapLibreGL.PointAnnotation
            id={`customer-${orderId}`}
            coordinate={[order.userLongitude, order.userLatitude]}
            title={
              `${order.userFirstName || ""} ${order.userLastName || ""}`.trim() ||
              "Customer"
            }
            snippet={order.userAddress || ""}
          >
            <View
              style={{ backgroundColor: "green", padding: 7, borderRadius: 20 }}
            >
              <FontAwesome5 name="user" size={28} color="white" />
            </View>
          </MapLibreGL.PointAnnotation>
        ) : null}
      </MapLibreGL.MapView>

      <BottomSheet
        ref={bottomSheetRef}
        snapPoints={snapPoints}
        handleIndicatorStyle={styles.handleIndicator}
      >
        <BottomSheetScrollView contentContainerStyle={{ paddingBottom: 24 }}>
          <View style={styles.handleIndicatorContainer}>
            <FontAwesome5
              name="shopping-bag"
              size={30}
              color="#3FC060"
              style={{ marginHorizontal: 10 }}
            />
            <Text style={styles.routeDetailsText}>Delivery route</Text>
          </View>

          <View style={styles.deliveryDetailsContainer}>
            <Text style={styles.restaurantName}>
              {order.restaurantName || "Restaurant"}
            </Text>
            <View style={styles.adressContainer}>
              <Fontisto name="shopping-store" size={22} color="grey" />
              <Text style={styles.adressText}>
                {order.restaurantAddress || "Address unavailable"}
              </Text>
            </View>

            {deliveryStatus !== "COMPLETE" && deliveryStatus !== "CANCELLED" ? (
              <Pressable
                accessibilityRole="button"
                onPress={openNavigation}
                style={[styles.buttonContainer, styles.navigationButton]}
              >
                <Text style={styles.navigationButtonText}>
                  Navigate to{" "}
                  {deliveryStatus === "DRIVERPICKEDUP"
                    ? "customer"
                    : "restaurant"}
                </Text>
              </Pressable>
            ) : null}

            <View style={styles.adressContainer}>
              <FontAwesome5 name="user" size={28} color="grey" />
              <Text style={styles.adressText}>
                {[order.userFirstName, order.userLastName]
                  .filter(Boolean)
                  .join(" ") || "Customer"}
              </Text>
            </View>

            <View style={styles.adressContainer}>
              <FontAwesome5 name="map-marker-alt" size={30} color="grey" />
              <Text style={styles.adressText}>
                {order.userAddress || "Address unavailable"}
              </Text>
            </View>

            {order.userPhoneNumber ? (
              <Pressable
                accessibilityRole="button"
                onPress={callCustomer}
                style={styles.adressContainer}
              >
                <FontAwesome5 name="phone" size={22} color="#0d6882" />
                <Text style={[styles.adressText, { color: "#0d6882" }]}>
                  {order.userPhoneNumber}
                </Text>
              </Pressable>
            ) : null}

            <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 12 }}>
              Collect (Cash): EGP {formattedTotal}
            </Text>

            <View style={styles.orderDetailsContainer}>
              {dishInfo.map((item) => (
                <DishInfo
                  key={item._docId || item.dishId}
                  id={item.dishId}
                  quantity={item.quantity}
                  name={item.dishName}
                />
              ))}
            </View>
          </View>

          {deliveryStatus !== "COMPLETE" && deliveryStatus !== "CANCELLED" ? (
            <Pressable
              style={[
                styles.buttonContainer,
                { backgroundColor: "#000", marginBottom: 10 },
              ]}
              disabled={isUpdating}
              onPress={navigateBack}
            >
              <Text style={styles.buttonText}>Back</Text>
            </Pressable>
          ) : null}

          <Pressable
            style={[
              styles.buttonContainer,
              {
                backgroundColor:
                  deliveryStatus === "CANCELLED" ? "#b91c1c" : "#3FC060",
                marginTop: 8,
              },
            ]}
            disabled={isUpdating}
            onPress={onButtonPressed}
          >
            <Text style={styles.buttonText}>
              {isUpdating ? "Updating..." : renderButtonTitle()}
            </Text>
          </Pressable>
        </BottomSheetScrollView>
      </BottomSheet>
    </View>
  );
};

export default OrderDelivery;