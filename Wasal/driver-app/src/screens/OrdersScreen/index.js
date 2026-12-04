import { useState, useEffect, useRef, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  useWindowDimensions,
  Pressable,
} from "react-native";
import BottomSheet from "@gorhom/bottom-sheet";
import OrderItem from "../../components/OrderItem";
import MapLibreGL from "@maplibre/maplibre-react-native";
import { Entypo } from "@expo/vector-icons";
import { db } from "../../../firebase/firebase.js";
import { MAP_STYLE_URL } from "../../mapConfig";
import * as Location from "expo-location";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
} from "firebase/firestore";

const OrdersScreen = ({ onSignOut }) => {
  const [orders, setOrders] = useState([]);
  const [ordersError, setOrdersError] = useState("");
  const [locationError, setLocationError] = useState("");

  useEffect(() => {
    let isCancelled = false;
    Location.requestForegroundPermissionsAsync()
      .then(({ status }) => {
        if (!isCancelled && status !== "granted") {
          setLocationError("Allow location access to show your position on the map.");
        }
      })
      .catch((error) => {
        console.error("Failed to request location permission:", error);
        if (!isCancelled) {
          setLocationError("Could not access your location.");
        }
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    const ordersRef = collection(db, "orders");
    const q = query(
      ordersRef,
      where("status", "==", "READY"),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        setOrders(querySnapshot.docs.map((orderDoc) => ({
          ...orderDoc.data(),
          id: orderDoc.id,
        })));
        setOrdersError("");
      },
      (error) => {
        console.error("Failed to load available orders:", error);
        setOrdersError("Could not load orders. Check your connection and permissions.");
      }
    );

    return unsubscribe; // Cleanup function to unsubscribe from real-time updates
  }, []);


  const bottomSheetRef = useRef(null);
  const { width, height } = useWindowDimensions();

  const snapPoints = useMemo(() => ["12%", "90%"], []);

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
            centerCoordinate: [94.9, 27.47],
            zoomLevel: 11,
          }}
          followUserLocation
          followZoomLevel={13}
        />
        <MapLibreGL.UserLocation visible />
        {orders.map((order, index) => (
          <MapLibreGL.PointAnnotation
            key={order.id}
            id={`restaurant-${order.id}`}
            title={order.restaurantName}
            snippet={order.restaurantAddress}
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
        onPress={onSignOut}
        style={{
          position: "absolute",
          top: 56,
          right: 16,
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderRadius: 20,
          backgroundColor: "white",
          elevation: 4,
        }}
      >
        <Text style={{ color: "#0b847c", fontWeight: "700" }}>Sign out</Text>
      </Pressable>
      <BottomSheet ref={bottomSheetRef} snapPoints={snapPoints}>
        <View style={{ alignItems: "center", marginBottom: 30 }}>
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
            You're Online
          </Text>
          <Text style={{ letterSpacing: 0.5, color: "grey" }}>
            Available Orders: {orders.length}
          </Text>
        </View>
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <OrderItem order={item} />}
        />
      </BottomSheet>
    </View>
  );
};

export default OrdersScreen;
