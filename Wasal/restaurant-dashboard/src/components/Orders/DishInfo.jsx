import { useEffect, useState } from "react";
import Image from "next/image";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../firebase/firebase";

function getSafeImageSrc(rawUrl) {
  if (typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return trimmed;
    }
  } catch {
    return "";
  }
  return "";
}

const DishInfo = ({ id, quantity, name, image }) => {
  const [dish, setDish] = useState(
    name ? { name, image: getSafeImageSrc(image) } : { name: "Loading..." }
  );

  useEffect(() => {
    let isCancelled = false;
    if (name) {
      setDish({ name, image: getSafeImageSrc(image) });
      return () => {
        isCancelled = true;
      };
    }

    if (typeof id !== "string" || !id.trim()) {
      setDish({ name: "Dish unavailable", image: "" });
      return () => {
        isCancelled = true;
      };
    }

    const getDish = async () => {
      try {
        const docSnap = await getDoc(doc(db, "dishes", id.trim()));
        if (!isCancelled) {
          if (docSnap.exists()) {
            const data = docSnap.data();
            setDish({
              name: data.name || "Dish unavailable",
              image: getSafeImageSrc(data.image),
            });
          } else {
            setDish({ name: "Dish unavailable", image: "" });
          }
        }
      } catch (error) {
        console.error("Failed to load dish details:", error);
        if (!isCancelled) {
          setDish({ name: "Dish unavailable", image: "" });
        }
      }
    };

    getDish();
    return () => {
      isCancelled = true;
    };
  }, [id, image, name]);

  const safeQuantity = Number.isFinite(Number(quantity)) ? Number(quantity) : 1;
  const safeImage = getSafeImageSrc(dish.image);

  return (
    <div className="flex items-center justify-between space-x-3 bg-white py-4 mt-4">
      <div className="flex items-center min-w-0">
        <div className="font-bold text-2xl text-green-500 shrink-0">
          {safeQuantity} x
        </div>
        <div className="ml-2 font-bold text-xl pt-1 text-gray-700 truncate">
          {dish.name || "Dish unavailable"}
        </div>
      </div>
      {safeImage ? (
        <Image
          src={safeImage}
          alt={dish.name || "Dish"}
          width={72}
          height={72}
          unoptimized
          className="rounded-full w-16 h-16 object-cover shrink-0"
        />
      ) : null}
    </div>
  );
};

export default DishInfo;