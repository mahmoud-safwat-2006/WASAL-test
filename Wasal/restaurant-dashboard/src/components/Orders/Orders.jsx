import { useEffect, useState } from "react";
import { db } from "../../firebase/firebase";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
} from "firebase/firestore";
import OrdersList from "./OrdersList";

const Orders = ({ restaurantId }) => {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const ordersRef = collection(db, "orders");
    const q = query(
      ordersRef,
      where("restaurantId", "==", restaurantId),
      orderBy("createdAt", "desc"),
      where("status", "==", "PENDING")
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
        console.error("Failed to load restaurant orders:", snapshotError);
        setError("Could not load orders. Check your connection and permissions.");
      }
    );

    return unsubscribe; // Cleanup function to unsubscribe from real-time updates
  }, [restaurantId]);

  return (
    <>
      <OrdersList orders={orders} error={error} />
    </>
  );
};

export default Orders;
