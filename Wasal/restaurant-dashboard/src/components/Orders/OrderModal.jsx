import { useState, useEffect } from "react";
import DishInfo from "./DishInfo";
import { db } from "../../firebase/firebase";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  runTransaction,
} from "firebase/firestore";

const OrderModal = ({ setIsActive, selectedOrder }) => {
  const [dishes, setDishes] = useState([]);
  const [status, setStatus] = useState(selectedOrder.status || "PENDING");
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const getDishId = async () => {
      try {
        const dishesRef = collection(db, "orderDishes");
        const q = query(dishesRef, where("orderId", "==", selectedOrder.id));
        const querySnapshot = await getDocs(q);
        setDishes(querySnapshot.docs.map((dishDoc) => dishDoc.data()));
      } catch (loadError) {
        console.error("Failed to load order dishes:", loadError);
        setError("Could not load this order's dishes.");
      }
    };

    getDishId();
  }, [selectedOrder.id]);

  const updateOrderStatus = async (nextStatus) => {
    if (isUpdating) return;
    setIsUpdating(true);
    setError("");

    try {
      const orderRef = doc(db, "orders", selectedOrder.id);
      await runTransaction(db, async (transaction) => {
        const orderSnapshot = await transaction.get(orderRef);
        if (!orderSnapshot.exists() || orderSnapshot.data().status !== status) {
          throw new Error("This order was updated elsewhere. Close and reopen it.");
        }
        transaction.update(orderRef, { status: nextStatus });
      });
      setStatus(nextStatus);
    } catch (updateError) {
      console.error("Failed to update order status:", updateError);
      setError(updateError.message || "Could not update order status.");
    } finally {
      setIsUpdating(false);
    }
  };

  let statusText, statusColor;
  if (status === "PENDING") {
    statusText = "Order Pending ⏳";
    statusColor = "text-yellow-400";
  } else if (status === "ACCEPTED") {
    statusText = "Order Confirmed 🍽";
    statusColor = "text-orange-500";
  } else if (status === "DECLINED") {
    statusText = "Order Declined ❌";
    statusColor = "text-red-500";
  } else if (status === "PREPARING") {
    statusText = "Preparing Food 🍲";
    statusColor = "text-yellow-500";
  } else if (status === "READY") {
    statusText = "Ready for Pickup 🛵";
    statusColor = "text-green-500";
  } else if (status === "PICKEDUP") {
    statusText = "Picked Up by Driver 🚲";
    statusColor = "text-green-500"; // green
  } else if (status === "COMPLETE") {
    statusText = "Delivered ✅";
    statusColor = "text-green-500"; // green
  } else if (status === "CANCELLED") {
    statusText = "Order cancelled";
    statusColor = "text-red-500";
  }

  return (
    <div className="fixed inset-0 z-10 overflow-y-auto">
      <div
        className="fixed inset-0 w-full h-full bg-black opacity-60"
        onClick={() => setIsActive(false)}
      ></div>
      <div className="flex items-center min-h-screen px-4 py-8">
        <div className="relative w-full max-w-2xl p-4 mx-auto bg-white rounded-2xl shadow-lg">
          <div className="flex justify-end">
            <button
              className="p-2 text-gray-500 rounded-lg hover:bg-red-100"
              onClick={() => setIsActive(false)}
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
            <h4 className="text-xl font-bold text-gray-500">
              Order #{selectedOrder.id}
            </h4>
            <h4 className="text-xl font-bold text-gray-500">
              Current Status:{" "}
              {statusText && <span className={statusColor}>{statusText}</span>}
            </h4>
          </div>

          <div className="flex flex-col gap-y-2">
            <div className="flex flex-col gap-y-1">
              {error && (
                <p role="alert" className="text-center text-sm text-red-600">
                  {error}
                </p>
              )}
              <div>
                {dishes.map((dish) => {
                  return (
                    <DishInfo
                      key={dish.dishId}
                      id={dish.dishId}
                      quantity={dish.quantity}
                      name={dish.dishName}
                      image={dish.image}
                    />
                  );
                })}
              </div>

              <div className="w-full flex py-4 justify-around font-bold text-lg text-gray-700">
                <div>Total:</div>
                <div>Rs. {selectedOrder.total}</div>
              </div>

              <div className="flex justify-between items-center">
                {status === "PENDING" && (
                  <>
                    <div className="w-2/4">
                      <button
                        disabled={isUpdating}
                        onClick={() => updateOrderStatus("ACCEPTED")}
                        className=" w-11/12 my-3 cursor-pointer items-center gap-x-2 text-gray-700 font-bold text-base p-2 rounded-xl  hover:bg-green-200 active:bg-green-400 duration-150 bg-green-200 border-l-4 border-b-4 border-green-500"
                      >
                        Accept
                      </button>
                    </div>
                    <div className="w-2/4">
                      <button
                        disabled={isUpdating}
                        onClick={() => updateOrderStatus("DECLINED")}
                        className=" w-11/12 my-3 cursor-pointer items-center gap-x-2 text-gray-700 font-bold text-base p-2 rounded-xl  hover:bg-red-200 active:bg-red-400 duration-150 bg-red-200 border-l-4 border-b-4 border-red-500"
                      >
                        Decline
                      </button>
                    </div>
                  </>
                )}
                {status === "ACCEPTED" && (
                  <div className="w-2/4 mx-auto">
                    <button
                      disabled={isUpdating}
                      onClick={() => updateOrderStatus("PREPARING")}
                      className=" w-11/12 my-3 cursor-pointer items-center gap-x-2 text-gray-700 font-bold text-base p-2 rounded-xl  hover:bg-yellow-200 active:bg-yellow-400 duration-150 bg-yellow-200 border-l-4 border-b-4 border-yellow-500"
                    >
                      Preparing Food
                    </button>
                  </div>
                )}
                {status === "PREPARING" && (
                  <div className="w-2/4 mx-auto">
                    <button
                      disabled={isUpdating}
                      onClick={() => updateOrderStatus("READY")}
                      className=" w-11/12 my-3 cursor-pointer items-center gap-x-2 text-gray-700 font-bold text-base p-2 rounded-xl  hover:bg-green-200 active:bg-green-400 duration-150 bg-green-200 border-l-4 border-b-4 border-green-500"
                    >
                      Ready for Pickup
                    </button>
                  </div>)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderModal;
