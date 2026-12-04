import { db } from "../../firebase/firebase";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import AddDishModal from "./AddDishModal";
import MenuItem from "./MenuItem";

const Menu = ({ restaurantId }) => {
  const [isActive, setIsActive] = useState(false);
  const [dishes, setDishes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof restaurantId !== "string" || !restaurantId.trim()) {
      setDishes([]);
      setError("Restaurant profile is missing.");
      setLoading(false);
      return undefined;
    }

    let isMounted = true;
    setLoading(true);
    setError("");

    const dishesRef = collection(db, "dishes");
    const q = query(dishesRef, where("restaurantId", "==", restaurantId.trim()));

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        if (!isMounted) return;
        setDishes(
          querySnapshot.docs.map((dishDoc) => ({
            ...dishDoc.data(),
            id: dishDoc.id,
          }))
        );
        setError("");
        setLoading(false);
      },
      (loadError) => {
        if (!isMounted) return;
        console.error("Failed to load dishes:", loadError);
        setError(
          loadError.code === "permission-denied"
            ? "Access denied. Confirm your restaurant staff role is active."
            : "Could not load the menu. Check your connection and permissions."
        );
        setLoading(false);
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [restaurantId]);

  return (
    <div className="max-w-4xl pt-8 px-4 md:px-8">
      {isActive && (
        <AddDishModal setIsActive={setIsActive} restaurantId={restaurantId} />
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {error}
        </p>
      )}
      <MenuItem
        setIsActive={setIsActive}
        dishes={dishes}
        loading={loading}
      />
    </div>
  );
};

export default Menu;