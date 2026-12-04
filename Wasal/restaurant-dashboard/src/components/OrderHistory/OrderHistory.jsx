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
import OrderItem from "../Orders/OrderItem";
import OrderModal from "../Orders/OrderModal";

const MAX_HISTORY_ORDERS = 100;

const OrderHistory = ({ restaurantId }) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedOrderSnapshot, setSelectedOrderSnapshot] = useState(null);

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
      orderBy("createdAt", "desc"),
      limit(MAX_HISTORY_ORDERS)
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
      (loadError) => {
        if (!isActive) return;
        console.error("Failed to load order history:", loadError);
        setError(
          loadError.code === "permission-denied"
            ? "Access denied. Confirm your restaurant staff role is active."
            : "Could not load order history. Check your connection and permissions."
        );
        setLoading(false);
      }
    );

    return () => {
      isActive = false;
      unsubscribe();
    };
  }, [restaurantId]);

  const liveSelectedOrder = selectedOrderSnapshot
    ? orders.find((item) => item.id === selectedOrderSnapshot.id) ||
      selectedOrderSnapshot
    : null;

  const openOrderModal = (item) => {
    if (!item?.id) return;
    setSelectedOrderSnapshot({
      id: item.id,
      total: item.total,
      status: item.status,
    });
  };

  return (
    <>
      {liveSelectedOrder && (
        <OrderModal
          onClose={() => setSelectedOrderSnapshot(null)}
          setIsActive={(open) => {
            if (!open) setSelectedOrderSnapshot(null);
          }}
          selectedOrder={liveSelectedOrder}
        />
      )}
      <div className="max-w-screen-xl mx-auto pt-8 px-4 md:px-8">
        <div className="items-start justify-between md:flex">
          <div className="max-w-lg">
            <h3 className="text-gray-800 text-3xl font-bold sm:text-3xl">
              Order History
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              Showing latest {MAX_HISTORY_ORDERS} orders
            </p>
          </div>
        </div>
        <div className="mt-12 relative h-max overflow-auto">
          {error ? (
            <div role="alert" className="p-8 text-center text-red-600">
              {error}
            </div>
          ) : loading ? (
            <div className="p-8 text-center text-gray-500">
              Loading order history...
            </div>
          ) : orders.length === 0 ? (
            <div className="p-8 text-center text-gray-600 font-semibold">
              No past orders found.
            </div>
          ) : (
            <table className="w-full table-auto text-sm text-left">
              <thead className="text-gray-600 font-medium border-b">
                <tr>
                  <th className="py-3 pr-6 text-base">Date</th>
                  <th className="py-3 pr-6 text-base">Order ID</th>
                  <th className="py-3 pr-6 text-base">Customer Name</th>
                  <th className="py-3 pr-6 text-base">Total</th>
                  <th className="py-3 pr-6 text-base">Status</th>
                </tr>
              </thead>
              <tbody className="text-gray-600 divide-y-2">
                {orders.map((item) => (
                  <tr
                    key={item.id}
                    tabIndex={0}
                    role="button"
                    onClick={() => openOrderModal(item)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openOrderModal(item);
                      }
                    }}
                    className="cursor-pointer hover:bg-gray-50 focus:bg-gray-50 focus:outline-none"
                  >
                    <OrderItem
                      date={item.createdAt}
                      id={item.id}
                      firstName={item.userFirstName}
                      lastName={item.userLastName}
                      total={item.total}
                      status={item.status}
                    />
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
};

export default OrderHistory;