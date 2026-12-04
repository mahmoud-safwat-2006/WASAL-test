import { useCallback, useEffect, useRef, useState } from "react";
import DishInfo from "./DishInfo";
import { db } from "../../firebase/firebase";
import {
  collection,
  doc,
  getDocs,
  query,
  runTransaction,
  where,
} from "firebase/firestore";

const ALLOWED_TRANSITIONS = {
  PENDING: ["ACCEPTED", "DECLINED"],
  ACCEPTED: ["PREPARING"],
  PREPARING: ["READY"],
};

const STATUS_META = {
  PENDING: { text: "Order Pending ⏳", color: "text-yellow-500" },
  ACCEPTED: { text: "Order Confirmed 🍽", color: "text-orange-500" },
  DECLINED: { text: "Order Declined ❌", color: "text-red-500" },
  PREPARING: { text: "Preparing Food 🍲", color: "text-yellow-600" },
  READY: { text: "Ready for Pickup 🛵", color: "text-green-600" },
  DRIVERACCEPTED: { text: "Driver Assigned 🚴", color: "text-green-600" },
  DRIVERPICKEDUP: { text: "Picked Up by Driver 🏍️", color: "text-green-600" },
  COMPLETE: { text: "Delivered ✅", color: "text-green-600" },
  CANCELLED: { text: "Order Cancelled", color: "text-red-500" },
};

const OrderModal = ({ setIsActive, onClose, selectedOrder }) => {
  const [dishes, setDishes] = useState([]);
  const [loadingDishes, setLoadingDishes] = useState(true);
  const [status, setStatus] = useState(selectedOrder?.status || "PENDING");
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState("");
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const closeModal = useCallback(() => {
    if (typeof onClose === "function") {
      onClose();
    } else if (typeof setIsActive === "function") {
      setIsActive(false);
    }
  }, [onClose, setIsActive]);

  useEffect(() => {
    if (selectedOrder?.status) {
      setStatus(selectedOrder.status);
    }
  }, [selectedOrder?.status]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isUpdating) {
        closeModal();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeModal, isUpdating]);

  useEffect(() => {
    if (!selectedOrder?.id) {
      setLoadingDishes(false);
      setError("Invalid order reference.");
      return undefined;
    }

    let isCancelled = false;
    setLoadingDishes(true);
    setError("");

    const loadOrderDishes = async () => {
      try {
        const dishesRef = collection(db, "orderDishes");
        const q = query(dishesRef, where("orderId", "==", selectedOrder.id));
        const querySnapshot = await getDocs(q);
        if (!isCancelled) {
          setDishes(
            querySnapshot.docs.map((dishDoc) => ({
              ...dishDoc.data(),
              _docId: dishDoc.id,
            }))
          );
        }
      } catch (loadError) {
        console.error("Failed to load order dishes:", loadError);
        if (!isCancelled) {
          setError("Could not load this order's dishes.");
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
  }, [selectedOrder?.id]);

  const updateOrderStatus = async (nextStatus) => {
    if (isUpdating || !selectedOrder?.id) return;
    if (!ALLOWED_TRANSITIONS[status]?.includes(nextStatus)) {
      setError("This status transition is not allowed.");
      return;
    }

    setIsUpdating(true);
    setError("");

    try {
      const orderRef = doc(db, "orders", selectedOrder.id);
      let serverStatus = nextStatus;

      await runTransaction(db, async (transaction) => {
        const orderSnapshot = await transaction.get(orderRef);
        if (!orderSnapshot.exists()) {
          throw new Error("Order was not found.");
        }
        const currentServerStatus = orderSnapshot.data().status;
        if (currentServerStatus !== status) {
          serverStatus = currentServerStatus;
          const conflictError = new Error(
            "This order was updated elsewhere. Current status has been refreshed."
          );
          conflictError.serverStatus = currentServerStatus;
          throw conflictError;
        }
        transaction.update(orderRef, { status: nextStatus });
      });

      if (isMountedRef.current) {
        setStatus(serverStatus);
      }
    } catch (updateError) {
      console.error("Failed to update order status:", updateError);
      if (!isMountedRef.current) return;
      if (updateError.serverStatus) {
        setStatus(updateError.serverStatus);
      }
      setError(
        updateError.code === "permission-denied"
          ? "You do not have permission to update this order."
          : updateError.message || "Could not update order status."
      );
    } finally {
      if (isMountedRef.current) {
        setIsUpdating(false);
      }
    }
  };

  const statusMeta = STATUS_META[status] || {
    text: status || "Unknown",
    color: "text-gray-500",
  };
  const numericTotal = Number(selectedOrder?.total);
  const formattedTotal = Number.isFinite(numericTotal)
    ? numericTotal.toFixed(2)
    : "0.00";

  return (
    <div
      className="fixed inset-0 z-10 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
    >
      <div
        className="fixed inset-0 w-full h-full bg-black opacity-60"
        onClick={() => {
          if (!isUpdating) closeModal();
        }}
      />
      <div className="flex items-center min-h-screen px-4 py-8">
        <div className="relative w-full max-w-2xl p-4 mx-auto bg-white rounded-2xl shadow-lg">
          <div className="flex justify-end">
            <button
              type="button"
              aria-label="Close order details"
              disabled={isUpdating}
              className="p-2 text-gray-500 rounded-lg hover:bg-red-100 disabled:opacity-50"
              onClick={closeModal}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-5 h-5 mx-auto"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>
          <div className="max-w-sm mx-auto py-3 space-y-3 text-center">
            <h4 id="order-modal-title" className="text-xl font-bold text-gray-500">
              Order #{selectedOrder?.id}
            </h4>
            <h4 className="text-xl font-bold text-gray-500">
              Current Status:{" "}
              <span className={statusMeta.color}>{statusMeta.text}</span>
            </h4>
            {status === "CANCELLED" && selectedOrder?.cancellationReason ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                Reason: {selectedOrder.cancellationReason}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-y-2">
            <div className="flex flex-col gap-y-1">
              {error && (
                <p role="alert" className="text-center text-sm text-red-600">
                  {error}
                </p>
              )}
              {loadingDishes ? (
                <p className="text-center text-sm text-gray-500 py-4">
                  Loading dishes...
                </p>
              ) : dishes.length === 0 ? (
                <p className="text-center text-sm text-gray-500 py-4">
                  No dishes found for this order.
                </p>
              ) : (
                <div>
                  {dishes.map((dish) => (
                    <DishInfo
                      key={dish._docId || dish.dishId}
                      id={dish.dishId}
                      quantity={dish.quantity}
                      name={dish.dishName}
                      image={dish.image}
                    />
                  ))}
                </div>
              )}

              <div className="w-full flex py-4 justify-around font-bold text-lg text-gray-700">
                <div>Total:</div>
                <div>EGP {formattedTotal}</div>
              </div>

              <div className="flex justify-between items-center">
                {status === "PENDING" && (
                  <>
                    <div className="w-2/4">
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => updateOrderStatus("ACCEPTED")}
                        className="w-11/12 my-3 cursor-pointer items-center gap-x-2 text-gray-700 font-bold text-base p-2 rounded-xl hover:bg-green-200 active:bg-green-400 duration-150 bg-green-200 border-l-4 border-b-4 border-green-500 disabled:opacity-50"
                      >
                        {isUpdating ? "Updating..." : "Accept"}
                      </button>
                    </div>
                    <div className="w-2/4">
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => updateOrderStatus("DECLINED")}
                        className="w-11/12 my-3 cursor-pointer items-center gap-x-2 text-gray-700 font-bold text-base p-2 rounded-xl hover:bg-red-200 active:bg-red-400 duration-150 bg-red-200 border-l-4 border-b-4 border-red-500 disabled:opacity-50"
                      >
                        {isUpdating ? "Updating..." : "Decline"}
                      </button>
                    </div>
                  </>
                )}
                {status === "ACCEPTED" && (
                  <div className="w-2/4 mx-auto">
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => updateOrderStatus("PREPARING")}
                      className="w-11/12 my-3 cursor-pointer items-center gap-x-2 text-gray-700 font-bold text-base p-2 rounded-xl hover:bg-yellow-200 active:bg-yellow-400 duration-150 bg-yellow-200 border-l-4 border-b-4 border-yellow-500 disabled:opacity-50"
                    >
                      {isUpdating ? "Updating..." : "Preparing Food"}
                    </button>
                  </div>
                )}
                {status === "PREPARING" && (
                  <div className="w-2/4 mx-auto">
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => updateOrderStatus("READY")}
                      className="w-11/12 my-3 cursor-pointer items-center gap-x-2 text-gray-700 font-bold text-base p-2 rounded-xl hover:bg-green-200 active:bg-green-400 duration-150 bg-green-200 border-l-4 border-b-4 border-green-500 disabled:opacity-50"
                    >
                      {isUpdating ? "Updating..." : "Ready for Pickup"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderModal;