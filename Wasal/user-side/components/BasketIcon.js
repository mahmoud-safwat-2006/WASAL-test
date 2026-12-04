import { View, Text, TouchableOpacity } from "react-native";
import React from "react";
import { useSelector } from "react-redux";
import Currency from "react-currency-formatter";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { selectBasketItems, selectBasketTotal } from "../features/basketSlice";
import { useNavigation } from "@react-navigation/native";

const BasketIcon = () => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const items = useSelector(selectBasketItems);
  const basketTotal = useSelector(selectBasketTotal);

  if (!Array.isArray(items) || items.length === 0) return null;

  const parsedTotal = Number(basketTotal);
  const safeTotal =
    Number.isFinite(parsedTotal) && parsedTotal >= 0 ? parsedTotal : 0;

  return (
    <View
      style={{ bottom: Math.max(insets.bottom, 16) }}
      className="absolute w-full z-50"
    >
      <TouchableOpacity
        accessibilityLabel={`View basket, ${items.length} items, total ${safeTotal.toFixed(2)} EGP`}
        accessibilityRole="button"
        onPress={() => navigation.navigate("Basket")}
        className="bg-[#4ade80] mx-3 px-3 py-3 rounded-3xl items-center space-x-2 flex-row shadow-md"
      >
        <View className="bg-[#22c55e] py-1.5 px-3.5 rounded-full">
          <Text className="text-white font-extrabold text-lg">
            {items.length}
          </Text>
        </View>
        <Text className="flex-1 text-white font-extrabold text-lg text-center">
          View Basket
        </Text>
        <Text className="text-lg text-white font-extrabold">
          <Currency quantity={safeTotal} currency="EGP" />
        </Text>
      </TouchableOpacity>
    </View>
  );
};

export default BasketIcon;