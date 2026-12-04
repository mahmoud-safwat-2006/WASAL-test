import { View, Text } from "react-native";
import { useEffect, useState } from "react";
import { db } from "../firebase";
import { collection, query, where, getDocs } from "firebase/firestore";
import DishInfo from "./DishInfo";

const STATUS_MAP = {
  PENDING: { text: "Order Pending ⏳", color: "text-amber-400" },
  ACCEPTED: { text: "Order Confirmed 🎉", color: "text-orange-400" },
  DECLINED: { text: "Order Declined ❌", color: "text-red-500" },
  PREPARING: { text: "Preparing Food 🍲", color: "text-yellow-500" },
  READY: { text: "Ready for Pickup 🛵", color: "text-green-500" },
  DRIVERACCEPTED: {
    text: "Delivery Partner Assigned 🚴🏻‍♀️",
    color: "text-green-500",
  },
  DRIVERPICKEDUP: {
    text: "Picked Up by Driver 🏍️",
    color: "text-green-500",
  },
  COMPLETE: { text: "Delivered ✅", color: "text-green-500" },
  CANCELLED: { text: "Order cancelled", color: "text-red-500" },
};

function parseOrderDate(timestamp) {
  if (!timestamp) return null;
  if (typeof timestamp.toDate === "function") {
    const date = timestamp.toDate();
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (timestamp instanceof Date) {
    return Number.isNaN(timestamp.getTime()) ? null : timestamp;
  }
  if (typeof timestamp.seconds === "number") {
    const date = new Date(timestamp.seconds * 1000);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

const Order = ({
  orderId,
  status,
  timestamp,
  restaurantName,
  total,
  cancellationReason,
}) => {
  const [dishes, setDishes] = useState([]);
  const [loadingDishes, setLoadingDishes] = useState(true);
  const [dishesError, setDishesError] = useState("");

  const statusConfig = STATUS_MAP[status] || {
    text: "Status unavailable",
    color: "text-gray-500",
  };

  const orderTimeStamp = parseOrderDate(timestamp);

  const formattedDate = orderTimeStamp
    ? orderTimeStamp.toLocaleString("en-US", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : "Date unavailable";

  const parsedTotal =
    total === null || total === undefined || total === ""
      ? NaN
      : Number(total);
  const formattedTotal =
    Number.isFinite(parsedTotal) && parsedTotal >= 0
      ? parsedTotal.toFixed(2)
      : "0.00";

  useEffect(() => {
    let isCancelled = false;

    if (!orderId) {
      setDishes([]);
      setDishesError("");
      setLoadingDishes(false);
      return () => {
        isCancelled = true;
      };
    }

    const loadOrderDishes = async () => {
      setLoadingDishes(true);
      setDishesError("");
      try {
        const dishesRef = collection(db, "orderDishes");
        const q = query(dishesRef, where("orderId", "==", orderId));
        const querySnapshot = await getDocs(q);
        if (isCancelled) return;

        const items = querySnapshot.docs.map((docSnap) => ({
          docId: docSnap.id,
          ...docSnap.data(),
        }));
        setDishes(items);
      } catch (err) {
        console.error("Failed to load order dishes:", err);
        if (!isCancelled) {
          setDishesError("Unable to load ordered items.");
        }
      } finally {
        if (!isCancelled) {
          setLoadingDishes(false);
        }
      }
    };

    loadOrderDishes();

    return () => {
      isCancelled = true;
    };
  }, [orderId]);

  return (
    <View className="flex items-center justify-center">
      <View className="px-6 py-6 mt-4 bg-white w-11/12 rounded-2xl border border-gray-100 shadow shadow-gray-300">
        <View className="w-full">
          <Text className={`font-bold text-2xl ${statusConfig.color}`}>
            {statusConfig.text}
          </Text>
          <Text className="text-sm pt-1 text-gray-700">{formattedDate}</Text>
          <Text className="text-sm pt-1 text-gray-700">
            Order ID #{orderId || "N/A"}
          </Text>

          {(status === "CANCELLED" || status === "DECLINED") &&
          typeof cancellationReason === "string" &&
          cancellationReason.trim().length > 0 ? (
            <View className="mt-2 rounded-lg bg-red-50 px-3 py-2 border border-red-100">
              <Text className="text-xs font-medium text-red-700">
                Reason: {cancellationReason.trim()}
              </Text>
            </View>
          ) : null}

          <View>
            {loadingDishes ? (
              <Text className="text-sm text-gray-400 mt-3">
                Loading items...
              </Text>
            ) : dishesError ? (
              <Text className="text-sm text-red-500 mt-3">{dishesError}</Text>
            ) : dishes.length === 0 ? (
              <Text className="text-sm text-gray-400 mt-3">
                No items found for this order.
              </Text>
            ) : (
              dishes.map((dish, index) => (
                <DishInfo
                  key={dish.docId || dish.dishId || `dish-${index}`}
                  id={dish.dishId}
                  quantity={dish.quantity}
                  name={dish.dishName}
                  image={dish.image}
                />
              ))
            )}
          </View>

          <View className="flex-row justify-between items-center mt-2">
            <Text className="font-semibold text-lg pt-1 text-gray-700">
              Order Total:
            </Text>
            <Text className="font-semibold text-lg pt-1 text-gray-700">
              EGP {formattedTotal}
            </Text>
          </View>

          <View className="flex-row justify-between items-start gap-2">
            <Text className="font-semibold text-lg pt-1 text-gray-700">
              From:
            </Text>
            <Text className="flex-1 text-right font-semibold text-lg pt-1 text-gray-700">
              {restaurantName || "Unknown restaurant"}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
};

export default Order;