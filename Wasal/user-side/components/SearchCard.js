import { View, Text, Image, Pressable } from "react-native";
import React from "react";
import {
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

  const isDish =
    typeof results.restaurantId === "string" &&
    results.restaurantId.trim().length > 0;
  const id = isDish ? results.restaurantId.trim() : results.id;
  const rawPrice =
    results.price === null || results.price === undefined || results.price === ""
      ? NaN
      : Number(results.price);
  const formattedPrice =
    Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice.toFixed(2) : "0.00";
  const displayName = results.name || (isDish ? "Dish" : "Restaurant");

  const handlePress = () => {
    if (!id) return;
    navigation.navigate("Restaurant", { id });
  };

  return (
    <Pressable
      accessibilityLabel={displayName}
      accessibilityRole="button"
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
          {displayName}
        </Text>

        {isDish ? (
          <>
            <View className="flex-row items-center space-x-1.5">
              <View className="rounded bg-teal-50 px-1.5 py-0.5 border border-teal-200">
                <Text className="text-xs font-bold text-teal-700">EGP</Text>
              </View>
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