import { View, Text, Image } from "react-native";
import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";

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

    const getDish = async () => {
      try {
        const docSnap = await getDoc(doc(db, "dishes", id));
        if (isCancelled) return;
        if (docSnap.exists()) {
          setDish(docSnap.data());
        } else {
          setError("Dish unavailable");
        }
      } catch (loadError) {
        console.error("Failed to load dish details:", loadError);
        if (!isCancelled) setError("Dish unavailable");
      }
    };
    getDish();
    return () => {
      isCancelled = true;
    };
  }, [id, image, name]);

  return (
    <View className="flex-row items-center space-x-3 bg-white py-2 mt-4">
      <Text className="font-semibold text-base text-[#00CCBB]">
        {quantity} x
      </Text>
      <Text className="font-semibold text-base pt-1 text-gray-700">
        {error || dish?.name}
      </Text>
      {dish?.image ? (
        <Image
          source={{ uri: dish.image }}
          className="h-12 w-12 rounded-full"
        />
      ) : null}
    </View>
  );
};

export default DishInfo;
