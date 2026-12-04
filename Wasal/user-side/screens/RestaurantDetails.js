import { View, Text, ScrollView, Image, TouchableOpacity } from "react-native";
import React, { useEffect, useLayoutEffect, useState } from "react";
import { useNavigation, useRoute } from "@react-navigation/native";
import {
  ArrowLeftIcon,
  MapPinIcon,
  StarIcon,
} from "react-native-heroicons/solid";
import DishRow from "../components/DishRow";
import BasketIcon from "../components/BasketIcon";
import { useDispatch } from "react-redux";
import { setRestaurant } from "../features/restaurantSlice";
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

const RestaurantDetails = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const [dishes, setDishes] = useState([]);
  const [restaurantInfo, setRestaurantInfo] = useState(null);
  const [loadError, setLoadError] = useState("");

  const {
    params: { id },
  } = useRoute();

  const restaurantUid = id;

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  useEffect(() => {
    let isCancelled = false;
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
          setLoadError("This restaurant is no longer available.");
          return;
        }

        const info = restaurantSnapshot.data();
        setRestaurantInfo(info);
        setDishes(
          dishesSnapshot.docs.map((dishDoc) => ({
            ...dishDoc.data(),
            id: dishDoc.id,
          }))
        );
        dispatch(
          setRestaurant({
            id: restaurantUid,
            name: info.name,
            rating: info.rating,
            address: info.address,
            description: info.description,
            image: info.image,
            lat: info.lat,
            lng: info.lng,
            minDeliveryTime: info.minDeliveryTime,
            maxDeliveryTime: info.maxDeliveryTime,
          })
        );
      } catch (error) {
        console.error("Failed to load restaurant details:", error);
        if (!isCancelled) {
          setLoadError("Could not load this restaurant. Please try again later.");
        }
      }
    };

    loadRestaurant();
    return () => {
      isCancelled = true;
    };
  }, [dispatch, restaurantUid]);

  return (
    <>
      <StatusBar style="auto" />
      <BasketIcon />

      <ScrollView className="bg-white">
        <View className="relative ">
          {restaurantInfo?.image ? (
            <Image
              source={{ uri: restaurantInfo.image }}
              className="h-60 w-full bg-gray-200 p-4"
            />
          ) : (
            <View className="h-60 w-full bg-gray-200" />
          )}
          <TouchableOpacity
            onPress={navigation.goBack}
            className="absolute top-14 left-5 bg-white p-2 rounded-full"
          >
            <ArrowLeftIcon size={25} color="#22c55e" />
          </TouchableOpacity>
        </View>

        <View className="bg-white ">
          <View className="px-4 pt-4">
            <Text className="text-3xl font-bold">{restaurantInfo?.name}</Text>
            <View className="flex-row my-1 space-x-2">
              <StarIcon color="green" opacity={0.5} size={22} />
              <Text className="text-sm text-gray-500">
                <Text className="text-green-500">{restaurantInfo?.rating}</Text>{" "}
                · {restaurantInfo?.minDeliveryTime} -{" "}
                {restaurantInfo?.maxDeliveryTime} mins
              </Text>
            </View>

            <View className="flex-row items-center space-x-1">
              <MapPinIcon color="gray" opacity={0.4} size={22} />
              <Text className="text-sm text-gray-500">
                {restaurantInfo?.address}
              </Text>
            </View>
          </View>

          <Text className="text-gray-500 mt-2 pb-4 px-5">
            {restaurantInfo?.description}
          </Text>
        </View>

        <View className="pb-36">
          <Text className="px-4 pt-2 mb-3 font-bold text-xl">Menu</Text>
          {loadError ? (
            <Text className="px-4 text-red-600">{loadError}</Text>
          ) : null}

          {dishes.map((dish, index) => {
            return (
              <DishRow
                key={index}
                restaurantId={dish.restaurantId}
                id={dish.id}
                name={dish.name}
                description={dish.description}
                price={dish.price}
                image={dish.image}
              />
            );
          })}
        </View>
      </ScrollView>
    </>
  );
};

export default RestaurantDetails;
