import { View, Text, Image } from "react-native";
import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";

const getSafeImageUri = (image) => {
  if (typeof image === "string" && /^https?:\/\//i.test(image.trim())) {
    return image.trim();
  }
  return null;
};

const DishInfo = ({ id, quantity, name, image }) => {
  const [dish, setDish] = useState(name ? { name, image } : null);
  const [error, setError] = useState("");

  useEffect(() => {
    let isCancelled = false;

    if (name) {
      setDish({ name, image });
      setError("");
      return () => {
        isCancelled = true;
      };
    }

    if (!id) {
      setDish(null);
      setError("Dish unavailable");
      return () => {
        isCancelled = true;
      };
    }

    const getDish = async () => {
      try {
        const docSnap = await getDoc(doc(db, "dishes", id));
        if (isCancelled) return;
        if (docSnap.exists()) {
          setDish(docSnap.data());
          setError("");
        } else {
          setError("Dish unavailable");
        }
      } catch (loadError) {
        console.error("Failed to load dish details:", loadError);
        if (!isCancelled) {
          setError("Dish unavailable");
        }
      }
    };

    getDish();
    return () => {
      isCancelled = true;
    };
  }, [id, image, name]);

  const parsedQty = Number(quantity);
  const safeQuantity =
    Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1;
  const safeImageUri = getSafeImageUri(dish?.image);

  return (
    <View className="flex-row items-center space-x-3 bg-white py-2 mt-4">
      <Text className="font-semibold text-base text-[#00CCBB]">
        {safeQuantity} x
      </Text>
      <Text
        className="flex-1 font-semibold text-base text-gray-700"
        numberOfLines={2}
      >
        {error || dish?.name || "Loading dish..."}
      </Text>
      {safeImageUri ? (
        <Image
          source={{ uri: safeImageUri }}
          className="h-12 w-12 rounded-full bg-gray-100"
        />
      ) : null}
    </View>
  );
};

export default DishInfo;