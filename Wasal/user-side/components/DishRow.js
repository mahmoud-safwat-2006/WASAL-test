import {
  View,
  Text,
  Image,
  TouchableOpacity,
  Alert,
} from "react-native";
import { MinusCircleIcon, PlusCircleIcon } from "react-native-heroicons/solid";
import React from "react";
import Currency from "react-currency-formatter";
import {
  addToBasket,
  clearBasket,
  selectBasketItems,
  selectBasketItemsWithId,
  selectBasketRestaurantId,
  removeFromBasket,
} from "../features/basketSlice";
import { useDispatch, useSelector } from "react-redux";

const MAX_QTY_PER_DISH = 50;
const MAX_UNIQUE_DISHES = 30;

const getSafeImageUri = (image) => {
  if (typeof image === "string" && /^https?:\/\//i.test(image.trim())) {
    return image.trim();
  }
  return null;
};

const DishRow = ({ id, name, description, price, image, restaurantId }) => {
  const dispatch = useDispatch();
  const items = useSelector((state) => selectBasketItemsWithId(state, id));
  const allBasketItems = useSelector(selectBasketItems);
  const basketRestaurantId = useSelector(selectBasketRestaurantId);

  const safeItems = Array.isArray(items) ? items : [];
  const safeBasketItems = Array.isArray(allBasketItems) ? allBasketItems : [];
  const numericPrice = Number(price);
  const safeDisplayPrice =
    Number.isFinite(numericPrice) && numericPrice >= 0 ? numericPrice : 0;
  const safeImageUri = getSafeImageUri(image);
  const dishName = name || "Dish";

  const addItems = () => {
    if (!id || !restaurantId) {
      Alert.alert("Unavailable item", "This dish cannot be added right now.");
      return;
    }

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      Alert.alert("Unavailable item", "This dish has an invalid price.");
      return;
    }

    const payload = {
      id,
      restaurantId,
      name: dishName,
      description: description || "",
      price: numericPrice,
      image: safeImageUri || "",
    };

    if (
      safeBasketItems.length > 0 &&
      basketRestaurantId &&
      basketRestaurantId !== restaurantId
    ) {
      Alert.alert(
        "Different restaurant",
        `Your basket currently has items from another restaurant. Clear the basket and add ${dishName}?`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Clear & Add",
            style: "destructive",
            onPress: () => {
              dispatch(clearBasket());
              dispatch(addToBasket(payload));
            },
          },
        ]
      );
      return;
    }

    if (safeItems.length >= MAX_QTY_PER_DISH) {
      Alert.alert(
        "Quantity limit reached",
        `You can order up to ${MAX_QTY_PER_DISH} of the same item.`
      );
      return;
    }

    const uniqueDishCount = new Set(safeBasketItems.map((item) => item.id)).size;
    if (safeItems.length === 0 && uniqueDishCount >= MAX_UNIQUE_DISHES) {
      Alert.alert(
        "Basket limit reached",
        `You can add up to ${MAX_UNIQUE_DISHES} different dishes per order.`
      );
      return;
    }

    dispatch(addToBasket(payload));
  };

  const removeItemFromBasket = () => {
    if (safeItems.length === 0) return;
    dispatch(removeFromBasket({ id }));
  };

  return (
    <View className="m-2 rounded-3xl bg-white shadow shadow-slate-200 p-4 border border-gray-200">
      <View className="flex-row">
        <View className="flex-1 pr-2 justify-center">
          <Text className="text-xl mb-1 font-semibold">{dishName}</Text>
          {description ? (
            <Text className="text-gray-400">{description}</Text>
          ) : null}
          <Text className="text-gray-600 mt-3 text-base font-medium">
            <Currency quantity={safeDisplayPrice} currency="EGP" />
          </Text>
        </View>

        <View className="items-center">
          {safeImageUri ? (
            <Image
              source={{ uri: safeImageUri }}
              className="w-28 h-28 bg-gray-200 rounded-xl border border-gray-100"
            />
          ) : (
            <View className="w-28 h-28 bg-gray-200 rounded-xl border border-gray-100 items-center justify-center">
              <Text className="text-xs text-gray-500">No Image</Text>
            </View>
          )}

          <View className="bg-white pt-3 w-28">
            <View className="flex-row items-center justify-between">
              <TouchableOpacity
                accessibilityLabel={`Remove one ${dishName}`}
                accessibilityRole="button"
                onPress={removeItemFromBasket}
                disabled={safeItems.length === 0}
              >
                <MinusCircleIcon
                  color={safeItems.length > 0 ? "#4ade80" : "lightgray"}
                  size={38}
                />
              </TouchableOpacity>

              <Text className="font-semibold text-base text-gray-700">
                {safeItems.length}
              </Text>

              <TouchableOpacity
                accessibilityLabel={`Add one ${dishName}`}
                accessibilityRole="button"
                onPress={addItems}
              >
                <PlusCircleIcon color="#4ade80" size={38} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
};

export default DishRow;