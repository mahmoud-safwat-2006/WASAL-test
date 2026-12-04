import { useState } from "react";
import OrderItem from "./OrderItem";
import OrderModal from "./OrderModal";

const OrdersList = ({ orders = [], loading = false, error = "" }) => {
  const [selectedOrderSnapshot, setSelectedOrderSnapshot] = useState(null);

  const safeOrders = Array.isArray(orders) ? orders : [];
  const liveSelectedOrder = selectedOrderSnapshot
    ? safeOrders.find((item) => item.id === selectedOrderSnapshot.id) ||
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

  const closeOrderModal = () => {
    setSelectedOrderSnapshot(null);
  };

  return (
    <>
      {liveSelectedOrder && (
        <OrderModal
          onClose={closeOrderModal}
          setIsActive={(open) => {
            if (!open) closeOrderModal();
          }}
          selectedOrder={liveSelectedOrder}
        />
      )}
      <div className="max-w-screen-xl mx-auto pt-8 px-4 md:px-8">
        <div className="items-start justify-between md:flex">
          <div className="max-w-lg">
            <h3 className="text-gray-800 text-3xl font-bold sm:text-3xl">
              Orders
            </h3>
          </div>
        </div>

        <div className="mt-12 relative h-max overflow-auto">
          {error ? (
            <div role="alert" className="text-center text-red-600">
              {error}
            </div>
          ) : loading ? (
            <div className="text-center text-gray-500 py-8">
              Loading orders...
            </div>
          ) : safeOrders.length === 0 ? (
            <div className="text-center">
              <h1 className="font-bold text-gray-700 text-xl">
                No active orders
              </h1>
            </div>
          ) : (
            <table className="w-full table-auto text-sm text-left">
              <thead className="text-gray-600 font-medium border-b">
                <tr>
                  <th className="py-3 pr-6 text-base">Created At</th>
                  <th className="py-3 pr-6 text-base">Order ID</th>
                  <th className="py-3 pr-6 text-base">Customer Name</th>
                  <th className="py-3 pr-6 text-base">Total</th>
                  <th className="py-3 pr-6 text-base">Status</th>
                </tr>
              </thead>
              <tbody className="text-gray-600 divide-y-2">
                {safeOrders.map((item) => (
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

export default OrdersList;