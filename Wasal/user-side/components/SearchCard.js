import { View, Text, Image, Pressable } from "react-native";
import React from "react";
import {
  CurrencyRupeeIcon,
  ArrowRightIcon,
  StarIcon,
  MapPinIcon,
  SparklesIcon,
} from "react-native-heroicons/solid";
import { useNavigation } from "@react-navigation/native";

const DEFAULT_IMAGE = "https://i.postimg.cc/qvhzT8XP/pastry.jpg";

const getSafeImageUri = (image) => {
  if (typeof image === "string" && /^https?:\/\//i.test(image.trim())) {
    return image.trim();
  }
  return DEFAULT_IMAGE;
};

const SearchCard = ({ results }) => {
  const navigation = useNavigation();

  if (!results) return null;

  const isDish = Boolean(results.restaurantId);
  const id = results.restaurantId || results.id;
  const parsedPrice = Number(results.price);
  const formattedPrice = Number.isFinite(parsedPrice)
    ? parsedPrice.toFixed(2)
    : "0.00";

  const handlePress = () => {
    if (!id) return;
    navigation.navigate("Restaurant", { id });
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={!id}
      className="mx-auto my-2 bg-white rounded-2xl w-11/12 border border-gray-200 flex-row overflow-hidden"
    >
      <Image
        source={{ uri: getSafeImageUri(results.image) }}
        className="h-32 w-32 bg-gray-100"
      />

      <View className="flex-1 px-3 py-2 justify-center space-y-1">
        <Text className="font-bold text-lg" numberOfLines={1}>
          {results.name || (isDish ? "Dish" : "Restaurant")}
        </Text>

        {isDish ? (
          <>
            <View className="flex-row items-center space-x-1">
              <CurrencyRupeeIcon color="teal" opacity={0.8} size={22} />
              <Text className="text-gray-700 font-semibold text-base">
                {formattedPrice}
              </Text>
            </View>

            <View className="pt-1 flex-row items-center space-x-1">
              <ArrowRightIcon color="teal" opacity={0.8} size={20} />
              <Text className="text-sm text-gray-600">
                Tap to view restaurant
              </Text>
            </View>
          </>
        ) : (
          <>
            <View className="flex-row items-center space-x-1">
              <StarIcon color="green" opacity={0.5} size={20} />
              <Text className="text-sm text-green-500 font-medium">
                {results.rating != null && results.rating !== ""
                  ? results.rating
                  : "New"}
              </Text>
            </View>

            <View className="flex-row items-center space-x-1">
              <SparklesIcon color="gold" opacity={0.4} size={20} />
              <Text className="text-sm text-gray-500 flex-1" numberOfLines={1}>
                {results.genre || "Food"}
              </Text>
            </View>

            <View className="flex-row items-center space-x-1">
              <MapPinIcon color="gray" opacity={0.4} size={20} />
              <Text className="text-sm text-gray-500 flex-1" numberOfLines={1}>
                {results.address || "Address unavailable"}
              </Text>
            </View>
          </>
        )}
      </View>
    </Pressable>
  );
};

export default SearchCard;