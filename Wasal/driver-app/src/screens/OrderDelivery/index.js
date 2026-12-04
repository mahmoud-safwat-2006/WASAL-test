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
import BottomSheet from "@gorhom/bottom-sheet";
import { FontAwesome5, Fontisto } from "@expo/vector-icons";
import MapLibreGL from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import { MaterialIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import {
  doc,
  collection,
  where,
  query,
  getDocs,
  runTransaction,
} from "firebase/firestore";
import { auth, db } from "../../../firebase/firebase";
import DishInfo from "../../components/DishInfo";
import styles from "./styles.js";
import { MAP_STYLE_URL } from "../../mapConfig";

const OrderDelivery = ({ route }) => {
  const { order } = route.params;
  const [driverLocation, setDriverLocation] = useState(null);
  const [dishInfo, setDishInfo] = useState([]);
  const [deliveryStatus, setDeliveryStatus] = useState(order.status || "READY");
  const [locationError, setLocationError] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const navigation = useNavigation();

  const bottomSheetRef = useRef(null);
  const { width, height } = useWindowDimensions();
  const snapPoints = useMemo(() => ["12%", "95%"], []);
  const mapRef = useRef(null);

  const restaurantLocation = {
    latitude: order.restaurantLatitude,
    longitude: order.restaurantLongitude,
  };
  const deliveryLocation = {
    latitude: order.userLatitude,
    longitude: order.userLongitude,
  };

  useEffect(() => {
    let isCancelled = false;
    let foregroundSubscription;

    const watchDriverLocation = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          setLocationError("Location permission is required for delivery navigation.");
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
        if (isCancelled) foregroundSubscription.remove();
      } catch (error) {
        console.error("Failed to load driver location:", error);
        if (!isCancelled) {
          setLocationError("Could not read your location. Check permissions and try again.");
        }
      }
    };

    const loadOrderDishes = async () => {
      try {
        const dishesRef = collection(db, "orderDishes");
        const q = query(dishesRef, where("orderId", "==", order.id));
        const querySnapshot = await getDocs(q);
        if (!isCancelled) {
          setDishInfo(querySnapshot.docs.map((dishDoc) => dishDoc.data()));
        }
      } catch (error) {
        console.error("Failed to load order dishes:", error);
        if (!isCancelled) {
          Alert.alert("Order details unavailable", "Could not load the dishes for this order.");
        }
      }
    };

    watchDriverLocation();
    loadOrderDishes();
    return () => {
      isCancelled = true;
      if (foregroundSubscription) {
        foregroundSubscription.remove();
      }
    };
  }, [order.id]);

  if (!driverLocation) {
    return locationError ? (
      <View style={styles.container}>
        <Text style={{ textAlign: "center", margin: 24 }}>{locationError}</Text>
        <Pressable
          style={styles.buttonContainer}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.buttonText}>Back to orders</Text>
        </Pressable>
      </View>
    ) : (
      <ActivityIndicator size="large" />
    );
  }

  const renderButtonTitle = () => {
    if (deliveryStatus === "READY") {
      return "Accept Order ✅";
    }
    if (deliveryStatus === "DRIVERACCEPTED") {
      return "Pick-Up Order 🛵";
    }
    if (deliveryStatus === "DRIVERPICKEDUP") {
      return "Payment Received 💵";
    }
    if (deliveryStatus === "COMPLETE") {
      return "Done 🎉";
    }
  };
  const onButtonPressed = async () => {
    if (isUpdating) return;
    if (deliveryStatus === "COMPLETE") {
      navigation.goBack();
      Alert.alert(
        "Order Delivered 🎉",
        "You delivered the order successfully!",
        [
          {
            text: "OK",
          },
        ]
      );
      return;
    }

    const nextStatus = {
      READY: "DRIVERACCEPTED",
      DRIVERACCEPTED: "DRIVERPICKEDUP",
      DRIVERPICKEDUP: "COMPLETE",
    }[deliveryStatus];
    if (!nextStatus) return;

    setIsUpdating(true);
    try {
      const orderRef = doc(db, "orders", order.id);
      await runTransaction(db, async (transaction) => {
        const orderSnapshot = await transaction.get(orderRef);
        if (
          !orderSnapshot.exists() ||
          orderSnapshot.data().status !== deliveryStatus
        ) {
          throw new Error("This order was updated elsewhere. Return to the order list.");
        }
        transaction.update(orderRef, {
          status: nextStatus,
          ...(deliveryStatus === "READY"
            ? { driverId: auth.currentUser.uid }
            : {}),
        });
      });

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
      Alert.alert("Order update failed", error.message || "Please try again.");
    } finally {
      setIsUpdating(false);
    }
  };

  const openNavigation = async () => {
    const destination =
      deliveryStatus === "DRIVERPICKEDUP"
        ? deliveryLocation
        : restaurantLocation;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${destination.latitude},${destination.longitude}&travelmode=driving`;
    try {
      await Linking.openURL(url);
    } catch (error) {
      console.error("Failed to open navigation:", error);
      Alert.alert("Navigation unavailable", "Could not open a maps app.");
    }
  };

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
            centerCoordinate: [driverLocation.longitude, driverLocation.latitude],
            zoomLevel: 13,
          }}
          followUserLocation
          followZoomLevel={13}
        />
        <MapLibreGL.UserLocation visible />
        <MapLibreGL.PointAnnotation
          id={`restaurant-${order.id}`}
          coordinate={[order.restaurantLongitude, order.restaurantLatitude]}
          title={order.restaurantName}
          snippet={order.restaurantAddress}
        >
          <View
            style={{ backgroundColor: "green", padding: 5, borderRadius: 20 }}
          >
            <MaterialIcons name="restaurant" size={30} color="white" />
          </View>
        </MapLibreGL.PointAnnotation>

        <MapLibreGL.PointAnnotation
          id={`customer-${order.id}`}
          coordinate={[order.userLongitude, order.userLatitude]}
          title={`${order.userFirstName} ${order.userLastName}`}
          snippet={order.userAddress}
        >
          <View
            style={{ backgroundColor: "green", padding: 7, borderRadius: 20 }}
          >
            <FontAwesome5 name="user" size={28} color="white" />
          </View>
        </MapLibreGL.PointAnnotation>
      </MapLibreGL.MapView>

      <BottomSheet
        ref={bottomSheetRef}
        snapPoints={snapPoints}
        handleIndicatorStyle={styles.handleIndicator}
      >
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
          <Text style={styles.restaurantName}>{order.restaurantName}</Text>
          <View style={styles.adressContainer}>
            <Fontisto name="shopping-store" size={22} color="grey" />
            <Text style={styles.adressText}>{order.restaurantAddress}</Text>
          </View>

          {deliveryStatus !== "COMPLETE" ? (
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
              {order.userFirstName} {order.userLastName}
            </Text>
          </View>

          <View style={styles.adressContainer}>
            <FontAwesome5 name="map-marker-alt" size={30} color="grey" />
            <Text style={styles.adressText}>{order.userAddress}</Text>
          </View>

          <View style={styles.orderDetailsContainer}>
            {dishInfo.map((item, index) => {
              return (
                <DishInfo
                  key={index}
                  id={item.dishId}
                  quantity={item.quantity}
                  name={item.dishName}
                />
              );
            })}
          </View>
        </View>

        {deliveryStatus === "READY" && (
          <Pressable
            style={{
              ...styles.buttonContainer,
              backgroundColor: "#000",
              position: "absolute",
              bottom: 80,
              width: "95%",
            }}
            onPress={() => navigation.navigate("OrdersScreen")}
          >
            <Text style={styles.buttonText}>Back</Text>
          </Pressable>
        )}

        <Pressable
          style={{
            ...styles.buttonContainer,
            backgroundColor: "#3FC060",
          }}
          disabled={isUpdating}
          onPress={onButtonPressed}
        >
          <Text style={styles.buttonText}>
            {isUpdating ? "Updating..." : renderButtonTitle()}
          </Text>
        </Pressable>
      </BottomSheet>
    </View>
  );
};

export default OrderDelivery;
