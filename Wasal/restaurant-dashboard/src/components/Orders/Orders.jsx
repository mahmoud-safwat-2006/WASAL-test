import { useEffect, useState } from "react";
import { db } from "../../firebase/firebase";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import OrdersList from "./OrdersList";

const ACTIVE_ORDER_STATUSES = ["PENDING", "ACCEPTED", "PREPARING", "READY"];
const MAX_ACTIVE_ORDERS = 100;

const Orders = ({ restaurantId }) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof restaurantId !== "string" || !restaurantId.trim()) {
      setOrders([]);
      setError("Restaurant profile is missing.");
      setLoading(false);
      return undefined;
    }

    let isActive = true;
    setOrders([]);
    setError("");
    setLoading(true);

    const ordersRef = collection(db, "orders");
    const q = query(
      ordersRef,
      where("restaurantId", "==", restaurantId.trim()),
      where("status", "in", ACTIVE_ORDER_STATUSES),
      orderBy("createdAt", "desc"),
      limit(MAX_ACTIVE_ORDERS)
    );

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        if (!isActive) return;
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
        if (!isActive) return;
        console.error("Failed to load restaurant orders:", snapshotError);
        setError(
          snapshotError.code === "permission-denied"
            ? "Access denied. Confirm your restaurant staff role is active."
            : "Could not load orders. Check your connection and try again."
        );
        setLoading(false);
      }
    );

    return () => {
      isActive = false;
      unsubscribe();
    };
  }, [restaurantId]);

  return <OrdersList orders={orders} loading={loading} error={error} />;
};

export default Orders;