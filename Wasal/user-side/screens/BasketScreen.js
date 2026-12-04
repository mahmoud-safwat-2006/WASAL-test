import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ScrollView,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Currency from "react-currency-formatter";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigation } from "@react-navigation/native";
import { selectRestaurant } from "../features/restaurantSlice";
import { useSelector, useDispatch } from "react-redux";
import { XCircleIcon } from "react-native-heroicons/solid";
import {
  clearBasket,
  removeAllFromBasket,
  selectBasketItems,
  selectBasketTotal,
} from "../features/basketSlice";
import { UserAuth } from "../contexts/AuthContext";
import { auth, db } from "../firebase";
import { collection, doc } from "firebase/firestore";
import { loadDeliverySettings } from "../deliverySettings";

const FALLBACK_LOGO = require("../assets/logo.png");
const MAX_DISH_TYPES = 30;
const MAX_QUANTITY_PER_DISH = 50;
const WASAL_API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  "https://wasal-dashboard-omega.vercel.app/api/wasal";
const REQUEST_TIMEOUT_MS = 20000;

function getSafeImageSource(primaryUrl, fallbackUrl) {
  for (const candidate of [primaryUrl, fallbackUrl]) {
    if (
      typeof candidate === "string" &&
      /^https?:\/\//i.test(candidate.trim())
    ) {
      return { uri: candidate.trim() };
    }
  }
  return FALLBACK_LOGO;
}

function isValidNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

async function callWasalApi(currentUser, action, data) {
  const sendRequest = async (forceRefresh) => {
    const token = await currentUser.getIdToken(forceRefresh);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(WASAL_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action, data }),
        signal: controller.signal,
      });
      const payload = await response.json().catch(() => ({}));
      return { response, payload };
    } finally {
      clearTimeout(timeoutId);
    }
  };

  let { response, payload } = await sendRequest(false);
  if (response.status === 401) {
    ({ response, payload } = await sendRequest(true));
  }

  if (!response.ok) {
    const apiError = new Error(
      payload?.error?.message || "Please check your connection and try again."
    );
    apiError.code = payload?.error?.code || "functions/internal";
    throw apiError;
  }

  return payload?.data || {};
}

const BasketScreen = () => {
  const navigation = useNavigation();
  const basketTotal = useSelector(selectBasketTotal);
  const restaurant = useSelector(selectRestaurant);
  const items = useSelector(selectBasketItems);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deliveryFeeAmount, setDeliveryFeeAmount] = useState(40);
  const [deliverySettingsLoaded, setDeliverySettingsLoaded] = useState(false);
  const dispatch = useDispatch();
  const { user, dbUser } = UserAuth();
  const orderRequestId = useRef(null);
  const isMountedRef = useRef(true);
  const submittingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    orderRequestId.current = null;
  }, [items, restaurant?.id]);

  useEffect(() => {
    let active = true;
    loadDeliverySettings()
      .then((settings) => {
        if (active) {
          const fee = Number(settings?.deliveryFee);
          setDeliveryFeeAmount(
            Number.isFinite(fee) && fee >= 0 ? Math.round(fee * 100) / 100 : 40
          );
          setDeliverySettingsLoaded(true);
        }
      })
      .catch((error) => {
        console.error("Failed to load delivery fee:", error);
        if (active) {
          Alert.alert(
            "Delivery settings unavailable",
            "The delivery fee could not be verified. Please try again later."
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const safeItems = Array.isArray(items) ? items : [];

  const groupItemsInBucket = useMemo(
    () =>
      safeItems.reduce((results, item) => {
        if (!item?.id) return results;
        (results[item.id] = results[item.id] || []).push(item);
        return results;
      }, {}),
    [safeItems]
  );

  const groupedEntries = Object.entries(groupItemsInBucket);
  const parsedBasketTotal = Number(basketTotal);
  const safeBasketTotal =
    Number.isFinite(parsedBasketTotal) && parsedBasketTotal >= 0
      ? parsedBasketTotal
      : 0;
  const deliveryFee = safeItems.length > 0 ? deliveryFeeAmount : 0;
  const orderTotal = Math.round((safeBasketTotal + deliveryFee) * 100) / 100;
  const minDelivery = restaurant?.minDeliveryTime || 30;
  const maxDelivery = restaurant?.maxDeliveryTime || 45;

  const createOrder = async () => {
    if (submittingRef.current || isSubmitting) return;
    if (!deliverySettingsLoaded) {
      Alert.alert(
        "Delivery settings unavailable",
        "Wait until the current delivery fee has loaded, then try again."
      );
      return;
    }

    const activeUser = auth.currentUser || user;
    if (
      groupedEntries.length === 0 ||
      safeBasketTotal <= 0 ||
      !activeUser?.uid ||
      !restaurant?.id ||
      !dbUser?.firstName ||
      !isValidNumber(dbUser.latitude) ||
      !isValidNumber(dbUser.longitude)
    ) {
      Alert.alert(
        "Unable to place order",
        "Check your basket and delivery details."
      );
      return;
    }

    if (groupedEntries.length > MAX_DISH_TYPES) {
      Alert.alert(
        "Too many items",
        `You can order at most ${MAX_DISH_TYPES} different dishes per order.`
      );
      return;
    }

    const overLimitDish = groupedEntries.find(
      ([, dishItems]) => dishItems.length > MAX_QUANTITY_PER_DISH
    );
    if (overLimitDish) {
      Alert.alert(
        "Quantity limit exceeded",
        `Maximum quantity per dish is ${MAX_QUANTITY_PER_DISH}.`
      );
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      if (!orderRequestId.current) {
        orderRequestId.current = doc(collection(db, "orders")).id;
      }

      const data = await callWasalApi(activeUser, "createOrder", {
        orderId: orderRequestId.current,
        restaurantId: restaurant.id,
        items: groupedEntries.map(([dishId, dishItems]) => ({
          dishId,
          quantity: dishItems.length,
        })),
      });

      const createdOrderId = data?.orderId || orderRequestId.current;
      orderRequestId.current = null;
      dispatch(clearBasket());
      if (isMountedRef.current) {
        navigation.navigate("PreparingOrderScreen", {
          orderId: createdOrderId,
        });
      }
    } catch (error) {
      console.error("Failed to place order:", error);
      let message = "Please check your connection and try again.";
      if (error?.name === "AbortError") {
        message = "The request timed out. Please try again.";
      } else if (
        error?.code === "functions/failed-precondition" ||
        error?.code === "functions/permission-denied" ||
        error?.code === "functions/invalid-argument" ||
        error?.code === "functions/not-found"
      ) {
        message = error.message;
      } else if (error?.code === "functions/unauthenticated") {
        message = "Your session expired. Sign in again and retry.";
      }
      if (isMountedRef.current) {
        Alert.alert("Order failed", message);
      }
    } finally {
      submittingRef.current = false;
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <View className="flex-1 bg-gray-50">
        <View className="p-3 border-b border-[#4ade80] bg-white shadow-xs">
          <View>
            <Text className="text-lg font-bold text-center">Basket</Text>
            <Text className="text-center text-gray-400">
              {restaurant?.name || "Restaurant"}
            </Text>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Close basket"
            onPress={() => navigation.goBack()}
            className="rounded-full bg-gray-100 absolute top-3 right-5 z-10"
          >
            <XCircleIcon color="#4ade80" height={50} width={50} />
          </TouchableOpacity>
        </View>

        <View className="flex-row items-center space-x-4 px-4 py-3 bg-white my-5 border border-gray-100">
          <Image
            source={{
              uri: "https://www.pngitem.com/pimgs/m/533-5338534_motor-21-philosophychicchic-home-delivery-service-bike-hd.png",
            }}
            className="h-7 w-7 bg-gray-300 p-4 rounded-full"
          />
          <Text className="flex-1">
            Deliver in {minDelivery}-{maxDelivery} min
          </Text>
        </View>

        <ScrollView className="divide-y divide-gray-200">
          {groupedEntries.length === 0 ? (
            <View className="bg-white py-8 px-5 items-center border-t border-b border-gray-100">
              <Text className="text-gray-400 text-base">
                Your basket is empty.
              </Text>
            </View>
          ) : (
            groupedEntries.map(([key, groupedItems]) => {
              const itemPrice = Number(groupedItems[0]?.price);
              const safeItemPrice =
                Number.isFinite(itemPrice) && itemPrice >= 0 ? itemPrice : 0;
              return (
                <View
                  key={key}
                  className="flex-row items-center space-x-3 bg-white py-2 px-5 border-t border-gray-100"
                >
                  <Text className="text-[#22c55e]">
                    {groupedItems.length} x
                  </Text>
                  <Image
                    source={getSafeImageSource(
                      groupedItems[0]?.image,
                      restaurant?.image
                    )}
                    className="h-12 w-12 rounded-full bg-gray-100"
                  />
                  <Text className="flex-1">{groupedItems[0]?.name}</Text>
                  <Text className="text-gray-600">
                    <Currency quantity={safeItemPrice} currency="EGP" />
                  </Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    disabled={isSubmitting}
                    onPress={() => dispatch(removeAllFromBasket({ id: key }))}
                    className="py-1 px-2"
                  >
                    <Text className="text-[#22c55e] text-xs font-semibold">
                      Remove
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })
          )}
        </ScrollView>

        <View className="flex-row items-center space-x-4 px-4 py-3 bg-white my-3 border border-gray-100">
          <Image
            source={{
              uri: "https://img.icons8.com/?size=512&id=76948&format=png",
            }}
            className="h-7 w-7 bg-gray-300 p-4 rounded-full"
          />
          <Text className="flex-1">Cash on Delivery</Text>
        </View>

        <View className="p-5 bg-white mt-2 space-y-4 border-t border-gray-100">
          <View className="flex-row justify-between">
            <Text className="text-gray-400">SubTotal</Text>
            <Text className="text-gray-400">
              <Currency quantity={safeBasketTotal} currency="EGP" />
            </Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="text-gray-400">Delivery Fee</Text>
            <Text className="text-gray-400">
              <Currency quantity={deliveryFee} currency="EGP" />
            </Text>
          </View>
          <View className="flex-row justify-between">
            <Text>Order Total</Text>
            <Text className="font-extrabold">
              <Currency quantity={orderTotal} currency="EGP" />
            </Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={createOrder}
            disabled={isSubmitting || groupedEntries.length === 0}
            className={`rounded-2xl p-3 border-l-4 border-b-4 border-green-600 ${
              isSubmitting || groupedEntries.length === 0
                ? "bg-green-200"
                : "bg-green-300"
            }`}
          >
            <Text className="text-center text-gray-700 font-extrabold text-xl">
              {isSubmitting ? "Placing Order..." : "Place Order"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

export default BasketScreen;