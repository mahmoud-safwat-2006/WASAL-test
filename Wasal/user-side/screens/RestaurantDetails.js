import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import React, { useEffect, useLayoutEffect, useState } from "react";
import { useNavigation, useRoute } from "@react-navigation/native";
import {
  ArrowLeftIcon,
  MapPinIcon,
  StarIcon,
} from "react-native-heroicons/solid";
import DishRow from "../components/DishRow";
import BasketIcon from "../components/BasketIcon";
import { useDispatch, useSelector } from "react-redux";
import { setRestaurant } from "../features/restaurantSlice";
import { selectBasketRestaurantId } from "../features/basketSlice";
import { db } from "../firebase";
import {
  collection,
  getDocs,
  query,
  where,
  getDoc,
  doc,
} from "firebase/firestore";
import { StatusBar } from "expo-status-bar";

const getSafeImageUri = (image) => {
  if (typeof image === "string" && /^https?:\/\//i.test(image.trim())) {
    return image.trim();
  }
  return null;
};

const RestaurantDetails = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const route = useRoute();
  const basketRestaurantId = useSelector(selectBasketRestaurantId);

  const [dishes, setDishes] = useState([]);
  const [restaurantInfo, setRestaurantInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const restaurantUid = route.params?.id || "";

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  useEffect(() => {
    let isCancelled = false;

    if (!restaurantUid) {
      setLoadError("Invalid restaurant reference.");
      setLoading(false);
      return () => {
        isCancelled = true;
      };
    }

    setLoading(true);
    setLoadError("");

    const loadRestaurant = async () => {
      try {
        const restaurantRef = doc(db, "restaurants", restaurantUid);
        const dishesQuery = query(
          collection(db, "dishes"),
          where("restaurantId", "==", restaurantUid)
        );
        const [restaurantSnapshot, dishesSnapshot] = await Promise.all([
          getDoc(restaurantRef),
          getDocs(dishesQuery),
        ]);

        if (isCancelled) return;

        if (!restaurantSnapshot.exists()) {
          setRestaurantInfo(null);
          setDishes([]);
          setLoadError("This restaurant is no longer available.");
          return;
        }

        const info = restaurantSnapshot.data();
        if (info.isActive === false) {
          setRestaurantInfo(null);
          setDishes([]);
          setLoadError("This restaurant is currently unavailable.");
          return;
        }

        setRestaurantInfo(info);
        setDishes(
          dishesSnapshot.docs
            .map((dishDoc) => ({
              ...dishDoc.data(),
              id: dishDoc.id,
            }))
            .filter((dish) => dish.isActive !== false)
        );
      } catch (error) {
        console.error("Failed to load restaurant details:", error);
        if (!isCancelled) {
          setLoadError(
            "Could not load this restaurant. Please try again later."
          );
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    loadRestaurant();
    return () => {
      isCancelled = true;
    };
  }, [restaurantUid]);

  useEffect(() => {
    if (
      restaurantInfo &&
      restaurantUid &&
      (!basketRestaurantId || basketRestaurantId === restaurantUid)
    ) {
      dispatch(
        setRestaurant({
          id: restaurantUid,
          name: restaurantInfo.name,
          rating: restaurantInfo.rating,
          address: restaurantInfo.address,
          description: restaurantInfo.description,
          image: restaurantInfo.image,
          lat: restaurantInfo.lat,
          lng: restaurantInfo.lng,
          minDeliveryTime: restaurantInfo.minDeliveryTime,
          maxDeliveryTime: restaurantInfo.maxDeliveryTime,
        })
      );
    }
  }, [basketRestaurantId, dispatch, restaurantInfo, restaurantUid]);

  const safeImageUri = getSafeImageUri(restaurantInfo?.image);
  const hasDeliveryRange =
    Number.isFinite(Number(restaurantInfo?.minDeliveryTime)) &&
    Number.isFinite(Number(restaurantInfo?.maxDeliveryTime));

  return (
    <>
      <StatusBar style="auto" />
      <BasketIcon />

      <ScrollView className="flex-1 bg-white">
        <View className="relative">
          {safeImageUri ? (
            <Image
              source={{ uri: safeImageUri }}
              className="h-60 w-full bg-gray-200"
            />
          ) : (
            <View className="h-60 w-full bg-gray-200" />
          )}
          <TouchableOpacity
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate("Home");
              }
            }}
            className="absolute top-14 left-5 z-10 bg-white p-2 rounded-full shadow"
          >
            <ArrowLeftIcon size={25} color="#22c55e" />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View className="py-16 items-center justify-center">
            <ActivityIndicator size="large" color="#00CCBB" />
            <Text className="mt-2 text-gray-500">Loading menu...</Text>
          </View>
        ) : loadError ? (
          <View className="px-4 py-8">
            <Text className="text-red-600 text-base font-medium">
              {loadError}
            </Text>
          </View>
        ) : (
          <>
            <View className="bg-white">
              <View className="px-4 pt-4">
                <Text className="text-3xl font-bold">
                  {restaurantInfo?.name || "Restaurant"}
                </Text>
                <View className="flex-row items-center my-1 space-x-2">
                  <StarIcon color="green" opacity={0.5} size={22} />
                  <Text className="text-sm text-gray-500">
                    <Text className="text-green-500">
                      {restaurantInfo?.rating != null &&
                      restaurantInfo?.rating !== ""
                        ? restaurantInfo.rating
                        : "New"}
                    </Text>
                    {hasDeliveryRange
                      ? ` · ${restaurantInfo.minDeliveryTime} - ${restaurantInfo.maxDeliveryTime} mins`
                      : " · Delivery time N/A"}
                  </Text>
                </View>

                <View className="flex-row items-center space-x-1">
                  <MapPinIcon color="gray" opacity={0.4} size={22} />
                  <Text className="flex-1 text-sm text-gray-500">
                    {restaurantInfo?.address || "Address unavailable"}
                  </Text>
                </View>
              </View>

              {restaurantInfo?.description ? (
                <Text className="text-gray-500 mt-2 pb-4 px-5">
                  {restaurantInfo.description}
                </Text>
              ) : (
                <View className="pb-4" />
              )}
            </View>

            <View className="pb-36">
              <Text className="px-4 pt-2 mb-3 font-bold text-xl">Menu</Text>

              {dishes.length === 0 ? (
                <Text className="px-4 text-gray-500">
                  No dishes available at the moment.
                </Text>
              ) : (
                dishes.map((dish) => (
                  <DishRow
                    key={dish.id}
                    restaurantId={dish.restaurantId}
                    id={dish.id}
                    name={dish.name}
                    description={dish.description}
                    price={dish.price}
                    image={dish.image}
                  />
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </>
  );
};

export default RestaurantDetails;