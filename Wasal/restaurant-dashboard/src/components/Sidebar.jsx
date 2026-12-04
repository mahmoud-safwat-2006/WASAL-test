import { useEffect, useState } from "react";
import { navigation } from "../data/navigation";
import { navsFooter } from "../data/navsFooter";
import Orders from "./Orders/Orders";
import OrderHistory from "./OrderHistory/OrderHistory";
import Menu from "./Menu/Menu";
import Settings from "./Settings/Settings";
import { db } from "../firebase/firebase";
import { doc, onSnapshot } from "firebase/firestore";
import Image from "next/image";

function getSafeImageSrc(rawUrl) {
  if (typeof rawUrl !== "string") return "/wasal-icon.png";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "/wasal-icon.png";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return trimmed;
    }
  } catch {
    return "/wasal-icon.png";
  }
  return "/wasal-icon.png";
}

const Sidebar = ({ restaurantId, onSignOut, staffUser }) => {
  const [active, setActive] = useState(0);
  const [restaurant, setRestaurant] = useState(null);

  useEffect(() => {
    if (typeof restaurantId !== "string" || !restaurantId.trim()) {
      setRestaurant(null);
      return undefined;
    }

    let isCancelled = false;
    const unsubscribe = onSnapshot(
      doc(db, "restaurants", restaurantId.trim()),
      (docSnapshot) => {
        if (isCancelled) return;
        setRestaurant(
          docSnapshot.exists()
            ? { ...docSnapshot.data(), id: docSnapshot.id }
            : null
        );
      },
      (error) => {
        if (!isCancelled) {
          console.error("Failed to load restaurant details:", error);
        }
      }
    );

    return () => {
      isCancelled = true;
      unsubscribe();
    };
  }, [restaurantId]);

  const restaurantImage = getSafeImageSrc(restaurant?.image);
  const restaurantName = restaurant?.name || "Restaurant";

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-white">
      <nav
        aria-label="Restaurant navigation"
        className="w-full md:w-72 lg:w-80 md:h-screen md:sticky md:top-0 shrink-0 border-b md:border-b-0 md:border-r bg-white"
      >
        <div className="flex flex-col h-full">
          <div className="h-20 flex items-center px-6 md:px-8 border-b md:border-b-0">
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

          <div className="flex-1 flex flex-col overflow-auto">
            <ul className="px-4 text-sm font-medium flex-1 flex md:block gap-2 overflow-x-auto py-2 md:py-0">
              {navigation.map((item, index) => (
                <li key={item.name} className="shrink-0">
                  <button
                    type="button"
                    aria-current={active === index ? "page" : undefined}
                    onClick={() => setActive(index)}
                    className={`w-full my-1 md:my-3 cursor-pointer flex items-center gap-x-2 text-gray-700 text-base p-2 rounded-xl hover:bg-green-100 active:bg-green-400 duration-150 ${
                      active === index
                        ? "bg-green-100 border-l-4 border-b-4 border-green-500"
                        : ""
                    }`}
                  >
                    <span className="text-gray-500">{item.icon}</span>
                    <span>{item.name}</span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="hidden md:block">
              <ul className="px-4 pb-4 text-sm font-medium">
                {navsFooter.map((item) => (
                  <li key={item.name}>
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="w-full flex items-center gap-x-2 text-gray-700 text-base p-2 rounded-xl hover:bg-green-100 active:bg-gray-100 duration-150"
                    >
                      <span className="text-gray-500">{item.icon}</span>
                      <span>{item.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="py-4 px-4 border-t">
                <div className="flex items-center gap-x-4">
                  <Image
                    src={restaurantImage}
                    alt={restaurantName}
                    width={64}
                    height={64}
                    unoptimized
                    className="w-16 h-16 object-cover rounded-full"
                  />
                  <div className="min-w-0">
                    <span className="block truncate text-gray-700 text-base font-bold">
                      {restaurantName}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-1 min-w-0 pb-10">
        {active === 0 && <Orders restaurantId={restaurantId} />}
        {active === 1 && <Menu restaurantId={restaurantId} />}
        {active === 2 && <OrderHistory restaurantId={restaurantId} />}
        {active === 3 && <Settings restaurantId={restaurantId} />}
      </main>
    </div>
  );
};

export default Sidebar;