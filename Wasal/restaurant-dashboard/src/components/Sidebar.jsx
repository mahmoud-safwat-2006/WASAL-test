import { useState, useEffect } from "react";
import { navigation } from "../data/navigation";
import { navsFooter } from "../data/navsFooter";
import Orders from "./Orders/Orders";
import OrderHistory from "./OrderHistory/OrderHistory";
import Menu from "./Menu/Menu";
import Settings from "./Settings/Settings";
import { db } from "../firebase/firebase";
import { doc, getDoc } from "firebase/firestore";
import Image from "next/image";

const Sidebar = ({ restaurantId, onSignOut, staffUser }) => {
  const [active, setActive] = useState(0);
  const [restaurant, setRestaurant] = useState([]);

  useEffect(() => {
    let isCancelled = false;
    const getRestaurant = async () => {
      try {
        const docSnapshot = await getDoc(doc(db, "restaurants", restaurantId));
        if (!isCancelled && docSnapshot.exists()) {
          setRestaurant({ ...docSnapshot.data(), id: docSnapshot.id });
        }
      } catch (error) {
        console.error("Failed to load restaurant details:", error);
      }
    };

    getRestaurant();
    return () => {
      isCancelled = true;
    };
  }, [restaurantId]);

  return (
    <div className="flex h-screen">
      <div className="flex-none w-3/12">
        <nav className="fixed top-0 left-0 w-full h-full border-r bg-white space-y-10 sm:w-80">
          <div className="flex flex-col h-full">
            <div className="h-20 flex items-center px-8">
              <p className="font-bold text-2xl">Wasal</p>
              <button
                className="ml-auto rounded-lg px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
                onClick={onSignOut}
                type="button"
              >
                Sign out
              </button>
              <span className="sr-only">{staffUser?.email}</span>
            </div>
            <div className="flex-1 flex flex-col h-full overflow-auto">
              <ul className="px-4 text-sm font-medium flex-1">
                {navigation.map((item, index) => (
                  <li key={index} onClick={() => setActive(index)}>
                    <div
                      className={`my-3 cursor-pointer flex items-center gap-x-2 text-gray-700 text-base p-2 rounded-xl  hover:bg-green-100 active:bg-green-400 duration-150 ${
                        active === index
                          ? "bg-green-100 border-l-4 border-b-4 border-green-500"
                          : ""
                      } `}
                    >
                      <div className="text-gray-500 cursor-pointer">
                        {item.icon}
                      </div>
                      {item.name}
                    </div>
                  </li>
                ))}
              </ul>
              <div>
                <ul className="px-4 pb-4 text-sm font-medium">
                  {navsFooter.map((item, index) => (
                    <li key={index}>
                      <a className="flex items-center gap-x-2 text-gray-700 text-base p-2 rounded-xl  hover:bg-green-100 active:bg-gray-100 duration-150">
                        <div className="text-gray-500">{item.icon}</div>
                        {item.name}
                      </a>
                    </li>
                  ))}
                </ul>
                <div className="py-4 px-4 border-t">
                  <div className="flex items-center gap-x-4">
                    <Image
                      src={restaurant.image || "/wasal-icon.png"}
                      alt={restaurant.name || "Restaurant"}
                      width={64}
                      height={64}
                      unoptimized
                      className="w-16 h-16 object-cover rounded-full"
                    />
                    <div>
                      <span className="block text-gray-700 text-base font-bold">
                        {restaurant.name}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </nav>
      </div>

      <div className="flex-auto w-64">
        {active === 0 && <Orders restaurantId={restaurantId} />}
        {active === 1 && <Menu restaurantId={restaurantId} />}
        {active === 2 && <OrderHistory restaurantId={restaurantId} />}
        {active === 3 && <Settings restaurantId={restaurantId} />}
      </div>
    </div>
  );
};

export default Sidebar;
