import { useState, useEffect, useCallback } from "react";
import { useNavigation } from "@react-navigation/native";
import { UserAuth } from "../contexts/AuthContext";
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { XCircleIcon } from "react-native-heroicons/solid";
import { ChevronDownIcon, UserIcon } from "react-native-heroicons/outline";
import Categories from "../components/Categories";
import featuredData from "../assets/featuredData.json";
import FeaturedRow from "../components/FeaturedRow";
import RestaurantItem from "../components/RestaurantItem";
import { db } from "../firebase";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import Search from "../components/Search";
import { useDispatch } from "react-redux";
import { setUser } from "../features/userSlice";
import { StatusBar } from "expo-status-bar";
import MapLibreGL from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import SearchCard from "../components/SearchCard";
import { MAP_STYLE_URL } from "../mapConfig";

const DEFAULT_MAP_CENTER = [31.2357, 30.0444];

const isValidNumericCoord = (value) =>
  typeof value === "number" && Number.isFinite(value);

const Home = () => {
  const { user, dbUser } = UserAuth();
  const dispatch = useDispatch();
  const navigation = useNavigation();

  const [restaurants, setRestaurants] = useState([]);
  const [dishes, setDishes] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [hasLocationPermission, setHasLocationPermission] = useState(false);
  const [searchInputHasValue, setSearchInputHasValue] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [homeError, setHomeError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let isCancelled = false;

    if (!user?.uid) {
      setRestaurants([]);
      setDishes([]);
      setLoading(false);
      setRefreshing(false);
      return () => {
        isCancelled = true;
      };
    }

    const loadHomeData = async () => {
      try {
        const [userSnapshot, restaurantsSnapshot, dishesSnapshot] =
          await Promise.all([
            getDoc(doc(db, "user", user.uid)),
            getDocs(collection(db, "restaurants")),
            getDocs(collection(db, "dishes")),
          ]);

        if (isCancelled) return;

        if (userSnapshot.exists()) {
          dispatch(
            setUser({
              ...userSnapshot.data(),
              uid: user.uid,
            })
          );
        }

        const activeRestaurants = restaurantsSnapshot.docs
          .map((restaurantDoc) => ({
            ...restaurantDoc.data(),
            id: restaurantDoc.id,
          }))
          .filter((restaurantData) => restaurantData.isActive !== false);

        const activeRestaurantIds = new Set(
          activeRestaurants.map((item) => item.id)
        );

        const activeDishes = dishesSnapshot.docs
          .map((dishDoc) => ({
            ...dishDoc.data(),
            id: dishDoc.id,
          }))
          .filter(
            (dishData) =>
              dishData.isActive !== false &&
              activeRestaurantIds.has(dishData.restaurantId)
          );

        setRestaurants(activeRestaurants);
        setDishes(activeDishes);
        setHomeError("");
      } catch (error) {
        console.error("Failed to load home data:", error);
        if (!isCancelled) {
          setHomeError(
            "Could not load restaurants and dishes. Please try again."
          );
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };

    loadHomeData();

    return () => {
      isCancelled = true;
    };
  }, [dispatch, user?.uid, reloadTick]);

  const handleOpenLocationModal = async () => {
    setModalVisible(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setHasLocationPermission(status === "granted");
    } catch (err) {
      console.error("Failed to check location permission:", err);
      setHasLocationPermission(false);
    }
  };

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setReloadTick((prev) => prev + 1);
  }, []);

  const hasSavedLocation =
    isValidNumericCoord(dbUser?.latitude) &&
    isValidNumericCoord(dbUser?.longitude);
  const mapCenter = hasSavedLocation
    ? [dbUser.longitude, dbUser.latitude]
    : DEFAULT_MAP_CENTER;

  return (
    <SafeAreaView className="flex-1 bg-white pt-4">
      <StatusBar style="auto" />

      {/* Header */}
      <View className="flex-row pb-3 items-center mx-4 space-x-2">
        <Image
          source={{ uri: "https://links.papareact.com/wru" }}
          className="h-8 w-8 bg-gray-300 rounded-full"
        />

        <View className="flex-1">
          <Text className="font-bold text-gray-400 text-sm">Deliver Now!</Text>
          <TouchableOpacity
            onPress={handleOpenLocationModal}
            className="flex-row items-center space-x-1"
          >
            <Text className="font-bold text-xl flex-shrink" numberOfLines={1}>
              {dbUser?.address ? dbUser.address : "Current Location"}
            </Text>
            <ChevronDownIcon size={20} color="#48bb78" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={() => {
            navigation.navigate("Options");
          }}
        >
          <UserIcon size={35} color="#48bb78" />
        </TouchableOpacity>
      </View>

      {/* Search */}
      <Search
        restaurants={restaurants}
        dishes={dishes}
        setSearchInputHasValue={setSearchInputHasValue}
        setSearchResults={setSearchResults}
      />

      {homeError ? (
        <View className="mx-4 my-2 items-center">
          <Text className="text-center text-red-600">{homeError}</Text>
          <TouchableOpacity
            onPress={() => {
              setLoading(true);
              setReloadTick((prev) => prev + 1);
            }}
            className="mt-2 rounded-lg bg-[#00CCBB] px-4 py-1.5"
          >
            <Text className="text-white font-semibold">Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Body */}
      <ScrollView
        className="flex-1 bg-white"
        contentContainerStyle={{ paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {loading ? (
          <View className="py-16 items-center justify-center">
            <ActivityIndicator size="large" color="#00CCBB" />
            <Text className="mt-2 text-gray-500">Loading restaurants...</Text>
          </View>
        ) : searchInputHasValue ? (
          searchResults.length > 0 ? (
            searchResults.map((result, index) => (
              <SearchCard
                key={
                  result.id
                    ? `${result.restaurantId ? "dish" : "rest"}-${result.id}`
                    : `search-${index}`
                }
                results={result}
              />
            ))
          ) : (
            <View className="py-12 px-4 items-center">
              <Text className="text-gray-500 text-base">
                No matching restaurants or dishes found.
              </Text>
            </View>
          )
        ) : (
          <>
            <Categories />

            {/* Featured Rows */}
            {featuredData.map((item, index) => (
              <FeaturedRow
                key={item.id || `featured-${index}`}
                title={item.title}
                description={item.description}
                restaurants={restaurants}
              />
            ))}

            <View className="px-4">
              <Text className="my-4 font-bold text-2xl">
                Explore all restaurants
              </Text>
              {restaurants.length === 0 ? (
                <Text className="text-gray-500 py-4">
                  No restaurants available right now.
                </Text>
              ) : (
                restaurants.map((item) => (
                  <RestaurantItem
                    key={item.id}
                    id={item.id}
                    title={item.name}
                    rating={item.rating}
                    address={item.address}
                    genre={item.genre}
                    image={item.image}
                    minDeliveryTime={item.minDeliveryTime}
                    maxDeliveryTime={item.maxDeliveryTime}
                  />
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Location Modal */}
      <Modal
        animationType="slide"
        transparent
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/40">
          <View className="bg-white rounded-t-3xl p-4 pb-8 border-t border-gray-200 space-y-4">
            <View className="w-full flex-row justify-between items-center">
              <Text className="text-2xl font-bold text-gray-700">
                Delivery Location
              </Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                className="rounded-full"
              >
                <XCircleIcon color="#00CCBB" height={40} width={40} />
              </TouchableOpacity>
            </View>

            {dbUser?.address ? (
              <Text className="text-sm text-gray-600">{dbUser.address}</Text>
            ) : null}

            <View className="w-full h-72 rounded-2xl overflow-hidden border border-gray-300">
              <MapLibreGL.MapView
                className="w-full h-full"
                styleURL={MAP_STYLE_URL}
                localizeLabels
                attributionEnabled
              >
                <MapLibreGL.Camera
                  defaultSettings={{
                    centerCoordinate: mapCenter,
                    zoomLevel: hasSavedLocation ? 14 : 11,
                  }}
                  followUserLocation={!hasSavedLocation && hasLocationPermission}
                  followZoomLevel={14}
                />
                {hasSavedLocation ? (
                  <MapLibreGL.PointAnnotation
                    id="saved-delivery-pin"
                    coordinate={mapCenter}
                  >
                    <View className="h-5 w-5 rounded-full bg-[#00CCBB] border-2 border-white" />
                  </MapLibreGL.PointAnnotation>
                ) : null}
                {hasLocationPermission ? (
                  <MapLibreGL.UserLocation visible />
                ) : null}
              </MapLibreGL.MapView>
            </View>

            <TouchableOpacity
              onPress={() => {
                setModalVisible(false);
                navigation.navigate("Profile");
              }}
              className="rounded-xl bg-[#00CCBB] py-3 items-center"
            >
              <Text className="text-white font-bold text-base">
                Update Delivery Address
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default Home;