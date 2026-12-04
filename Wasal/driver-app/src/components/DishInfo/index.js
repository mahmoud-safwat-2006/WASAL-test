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

    const getDish = async () => {
      try {
        const docSnap = await getDoc(doc(db, "dishes", id));
        if (isCancelled) return;
        setDish(docSnap.exists() ? docSnap.data() : { name: "Dish unavailable" });
      } catch (error) {
        console.error("Failed to load dish details:", error);
        if (!isCancelled) setDish({ name: "Dish unavailable" });
      }
    };
    getDish();
    return () => {
      isCancelled = true;
    };
  }, [id, name]);
  if (!dish) {
    return <View />;
    }
    
  return (
    <View style={styles.orderDetailsContainer}>
      <Text style={styles.orderItemText}>{dish.name}</Text>
      <Text style={styles.orderItemText}>x {quantity}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  orderDetailsContainer: {
    display: "flex",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  orderItemText: {
    fontSize: 20,
    color: "grey",
    fontWeight: "500",
    letterSpacing: 0.5,
    marginBottom: 5,
  },
});

export default DishInfo;
