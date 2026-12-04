import { View, Text, Image, Pressable } from "react-native";
import { StarIcon, SparklesIcon } from "react-native-heroicons/solid";
import { useNavigation } from "@react-navigation/native";

const DEFAULT_IMAGE = "https://i.postimg.cc/qvhzT8XP/pastry.jpg";

const getSafeImageUri = (image) => {
  if (typeof image === "string" && /^https?:\/\//i.test(image.trim())) {
    return image.trim();
  }
  return DEFAULT_IMAGE;
};

const RestaurantCard = ({
  id,
  title,
  rating,
  image,
  genre,
  minDeliveryTime,
  maxDeliveryTime,
}) => {
  const navigation = useNavigation();

  const handlePress = () => {
    if (!id) return;
    navigation.navigate("Restaurant", { id });
  };

  const hasDeliveryRange =
    Number.isFinite(Number(minDeliveryTime)) &&
    Number.isFinite(Number(maxDeliveryTime));

  return (
    <Pressable
      onPress={handlePress}
      disabled={!id}
      className="bg-white mr-3 w-60 rounded-2xl border border-gray-200 overflow-hidden"
    >
      <Image
        source={{ uri: getSafeImageUri(image) }}
        className="h-36 w-full bg-gray-100"
      />

      <View className="px-3 pb-4 space-y-1">
        <Text className="font-bold text-xl pt-2" numberOfLines={1}>
          {title || "Restaurant"}
        </Text>

        <View className="flex-row items-center space-x-1">
          <StarIcon color="green" opacity={0.5} size={22} />
          <Text className="text-sm text-gray-500" numberOfLines={1}>
            <Text className="text-green-500">
              {rating != null && rating !== "" ? rating : "New"}
            </Text>
            {hasDeliveryRange
              ? ` · ${minDeliveryTime}-${maxDeliveryTime} min`
              : " · Delivery time N/A"}
          </Text>
        </View>

        <View className="flex-row items-center space-x-1">
          <SparklesIcon color="gold" opacity={0.4} size={22} />
          <Text className="text-sm text-gray-500 flex-1" numberOfLines={1}>
            {genre || "Food"}
          </Text>
        </View>
      </View>
    </Pressable>
  );
};

export default RestaurantCard;