import { db } from "../../firebase/firebase";
import { collection, getDocs, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import AddDishModal from "./AddDishModal";
import MenuItem from "./MenuItem";

const Menu = ({ restaurantId }) => {
  const [isActive, setIsActive] = useState(false);
  const [isRemoved, setIsRemoved] = useState(false);
  const [dishes, setDishes] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    const getDishes = async () => {
      const dishesRef = collection(db, "dishes");
      const q = query(dishesRef, where("restaurantId", "==", restaurantId));

      try {
        const querySnapshot = await getDocs(q);
        setDishes(querySnapshot.docs.map((dishDoc) => ({
          ...dishDoc.data(),
          id: dishDoc.id,
        })));
        setError("");
      } catch (loadError) {
        console.error("Failed to load dishes:", loadError);
        setError("Could not load the menu. Check your connection and permissions.");
      }
    };

    getDishes();
    setIsRemoved(false);
  }, [isActive, isRemoved, restaurantId]);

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
        setIsRemoved={setIsRemoved}
      />
    </div>
  );
};

export default Menu;
