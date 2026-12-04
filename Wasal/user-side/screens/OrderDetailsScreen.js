import {
  ActivityIndicator,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import Order from "../components/Order";
import { useNavigation } from "@react-navigation/native";
import { useEffect, useState } from "react";
import { StatusBar } from "expo-status-bar";
import { UserAuth } from "../contexts/AuthContext";
import { db } from "../firebase";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";

const MAX_CUSTOMER_ORDERS = 50;

const OrderDetailsScreen = () => {
  const { user } = UserAuth();
  const navigation = useNavigation();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user?.uid) {
      setOrders([]);
      setLoading(false);
      return undefined;
    }

    let isMounted = true;
    setLoading(true);
    setError("");

    const ordersRef = collection(db, "orders");
    const q = query(
      ordersRef,
      where("userId", "==", user.uid),
      orderBy("createdAt", "desc"),
      limit(MAX_CUSTOMER_ORDERS)
    );

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        if (!isMounted) return;
        setOrders(
          querySnapshot.docs.map((orderDoc) => ({
            ...orderDoc.data(),
            id: orderDoc.id,
          }))
        );
        setError("");
        setLoading(false);
      },
      (snapshotError) => {
        if (!isMounted) return;
        console.error("Failed to load orders:", snapshotError);
        setError(
          snapshotError.code === "permission-denied"
            ? "Your account cannot access orders right now. Contact support."
            : "Could not load orders. Please try again later."
        );
        setLoading(false);
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [user?.uid]);

  return (
    <>
      <StatusBar style="dark" />
      <SafeAreaView className="flex-1 bg-white">
        <View className="flex-1 bg-white">
          <View className="p-5 bg-white shadow-xs justify-center">
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={navigation.goBack}
              className="absolute top-4 left-4 z-10 bg-white p-2 rounded-full"
            >
              <ArrowLeftIcon size={30} color="#00CCBB" />
            </TouchableOpacity>

            <View>
              <Text className="text-xl font-bold text-center">My Orders</Text>
            </View>
          </View>

          <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }}>
            <View className="flex-1">
              {error ? (
                <Text className="m-5 text-center text-red-600">{error}</Text>
              ) : loading ? (
                <View className="flex-1 justify-center items-center py-12">
                  <ActivityIndicator size="large" color="#00CCBB" />
                </View>
              ) : orders.length === 0 ? (
                <View className="flex-1 bg-white justify-center items-center py-12">
                  <Text className="text-xl font-bold text-gray-700">
                    You have no orders 🚫
                  </Text>
                </View>
              ) : (
                orders.map((order) => (
                  <Order
                    key={order.id}
                    orderId={order.id}
                    status={order.status}
                    restaurantId={order.restaurantId}
                    restaurantName={order.restaurantName}
                    total={order.total}
                    timestamp={order.createdAt}
                    cancellationReason={order.cancellationReason}
                  />
                ))
              )}
            </View>
          </ScrollView>
        </View>
      </SafeAreaView>
    </>
  );
};

export default OrderDetailsScreen;