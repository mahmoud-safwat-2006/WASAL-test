import { View, Text, TouchableOpacity, ScrollView } from "react-native";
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
  query,
  where,
  onSnapshot,
  orderBy,
} from "firebase/firestore";

const OrderDetailsScreen = () => {
  const { user } = UserAuth();
  const navigation = useNavigation();

  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user?.uid) return undefined;

    const ordersRef = collection(db, "orders");
    const q = query(
      ordersRef,
      where("userId", "==", user.uid),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        setOrders(querySnapshot.docs.map((orderDoc) => ({
          ...orderDoc.data(),
          id: orderDoc.id,
        })));
        setError("");
      },
      (snapshotError) => {
        console.error("Failed to load orders:", snapshotError);
        setError("Could not load orders. Please try again later.");
      }
    );

    return unsubscribe;
  }, [user?.uid]);

  return (
    <>
      <StatusBar style="dark" />

      <SafeAreaView className="flex-1 bg-white">
        <View className=" bg-white">
          <View className="p-5 bg-white shadow-xs">
            <TouchableOpacity
              onPress={navigation.goBack}
              className="absolute top-4 left-4 bg-white p-2 rounded-full"
            >
              <ArrowLeftIcon size={30} color="#00CCBB" />
            </TouchableOpacity>

            <View>
              <Text className="text-xl font-bold text-center">My Orders</Text>
            </View>
          </View>

          <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
            <View className="mb-20">
              {error ? (
                <Text className="m-5 text-center text-red-600">{error}</Text>
              ) : orders.length === 0 ? (
                <View className="flex-1 bg-white justify-center items-center">
                  <Text className="text-xl font-bold">
                    You have no orders 🚫
                  </Text>
                </View>
              ) : null}

              {!error && orders.map((order) => (
                  <Order
                    key={order.id}
                    orderId={order.id}
                    status={order.status}
                    restaurantId={order.restaurantId}
                    restaurantName={order.restaurantName}
                    total={order.total}
                    timestamp={order.createdAt}
                  />
              ))}
            </View>
          </ScrollView>
        </View>
      </SafeAreaView>
    </>
  );
};

export default OrderDetailsScreen;
