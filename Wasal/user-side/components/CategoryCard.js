import React from "react";
import { Image, Text, View } from "react-native";

const getSafeImageUri = (image) => {
  if (typeof image === "string" && /^https?:\/\//i.test(image.trim())) {
    return image.trim();
  }
  return null;
};

export default function CategoryCard({ imgUrl, title }) {
  const safeImageUri = getSafeImageUri(imgUrl);

  return (
    <View className="relative mr-2 h-24 w-24 rounded-2xl overflow-hidden bg-gray-200">
      {safeImageUri ? (
        <Image
          source={{ uri: safeImageUri }}
          className="h-24 w-24"
        />
      ) : null}
      <View className="absolute bottom-0 left-0 right-0 bg-black/35 px-1.5 py-1">
        <Text className="text-white font-bold text-xs" numberOfLines={1}>
          {title || "Category"}
        </Text>
      </View>
    </View>
  );
}