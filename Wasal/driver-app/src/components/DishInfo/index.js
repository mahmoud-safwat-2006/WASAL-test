import { View, Text, StyleSheet } from "react-native";
import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../../firebase/firebase";

const DishInfo = ({ id, quantity, name }) => {
  const [dish, setDish] = useState(name ? { name } : null);

  useEffect(() => {
    let isCancelled = false;

    if (name) {
      setDish({ name });
      return () => {
        isCancelled = true;
      };
    }

    if (!id) {
      setDish({ name: "Dish unavailable" });
      return () => {
        isCancelled = true;
      };
    }

    const getDish = async () => {
      try {
        const docSnap = await getDoc(doc(db, "dishes", id));
        if (isCancelled) return;
        setDish(
          docSnap.exists() ? docSnap.data() : { name: "Dish unavailable" }
        );
      } catch (error) {
        console.error("Failed to load dish details:", error);
        if (!isCancelled) {
          setDish({ name: "Dish unavailable" });
        }
      }
    };

    getDish();
    return () => {
      isCancelled = true;
    };
  }, [id, name]);

  const parsedQty = Number(quantity);
  const safeQuantity =
    Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1;

  return (
    <View style={styles.orderDetailsContainer}>
      <Text
        style={[styles.orderItemText, styles.orderItemName]}
        numberOfLines={2}
      >
        {dish?.name || "Loading dish..."}
      </Text>
      <Text style={styles.orderItemText}>x {safeQuantity}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  orderDetailsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 5,
  },
  orderItemName: {
    flex: 1,
    paddingRight: 12,
  },
  orderItemText: {
    fontSize: 18,
    color: "grey",
    fontWeight: "500",
    letterSpacing: 0.5,
  },
});

export default DishInfo;