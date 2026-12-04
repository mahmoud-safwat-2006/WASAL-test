import { useState, useEffect } from "react";
import Image from "next/image";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../firebase/firebase";

const DishInfo = ({ id, quantity, name, image }) => {
  const [dishes, setDishes] = useState(name ? { name, image } : {});

  useEffect(() => {
    let isCancelled = false;
    if (name) {
      setDishes({ name, image });
      return () => {
        isCancelled = true;
      };
    }

    const getDish = async () => {
      try {
        const docSnap = await getDoc(doc(db, "dishes", id));
        if (!isCancelled) {
          setDishes(
            docSnap.exists() ? docSnap.data() : { name: "Dish unavailable" }
          );
        }
      } catch (error) {
        console.error("Failed to load dish details:", error);
        if (!isCancelled) setDishes({ name: "Dish unavailable" });
      }
    };
    getDish();
    return () => {
      isCancelled = true;
    };
  }, [id, image, name]);

  return (
    <div className="flex items-center justify-between space-x-3 bg-white py-4 mt-4">
      <div className="flex items-center justify-evenly  ">
        <div className="font-bold text-2xl text-green-500">
          {quantity} x
        </div>
        <div className="ml-2 font-bold text-2xl pt-1 text-gray-700">
          {dishes.name}
        </div>
      </div>
      {dishes.image ? (
        <Image
          src={dishes.image}
          alt={dishes.name || "Dish"}
          width={72}
          height={72}
          unoptimized
          className="rounded-full"
        />
      ) : null}
    </div>
  );
};

export default DishInfo;
