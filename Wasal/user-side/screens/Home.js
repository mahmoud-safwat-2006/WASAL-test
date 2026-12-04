import { useState, useEffect } from "react";
import { useNavigation } from "@react-navigation/native";
import { UserAuth } from "../contexts/AuthContext";
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  Modal,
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
import SearchCard from "../components/SearchCard";
import { MAP_STYLE_URL } from "../mapConfig";

const Home = () => {
  const { user } = UserAuth();
  const dispatch = useDispatch();
  const navigation = useNavigation();

  const [restaurant, setRestaurant] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [dishes, setDishes] = useState([]);
  const [searchInputHasValue, setSearchInputHasValue] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [homeError, setHomeError] = useState("");

  useEffect(() => {
    if (!user?.uid) return;

    const loadHomeData = async () => {
      try {
        const [userSnapshot, restaurantsSnapshot, dishesSnapshot] =
          await Promise.all([
            getDoc(doc(db, "user", user.uid)),
            getDocs(collection(db, "restaurants")),
            getDocs(collection(db, "dishes")),
          ]);

        if (userSnapshot.exists()) {
          dispatch(
            setUser({
              ...userSnapshot.data(),
              uid: user.uid,
            })
          );
        }

        setRestaurant(
          restaurantsSnapshot.docs.map((restaurantDoc) => ({
            ...restaurantDoc.data(),
            id: restaurantDoc.id,
          })).filter((restaurantData) => restaurantData.isActive !== false)
        );
        setDishes(
          dishesSnapshot.docs.map((dishDoc) => ({
            ...dishDoc.data(),
            id: dishDoc.id,
          }))
        );
        setHomeError("");
      } catch (error) {
        console.error("Failed to load home data:", error);
        setHomeError("Could not load restaurants and dishes. Please try again later.");
      }
    };

    loadHomeData();
  }, [dispatch, user?.uid]);

  return (
    <SafeAreaView className="bg-white pt-4">
      {/* Header */}
      <StatusBar style="auto" />
      <View className="flex-row pb-3 items-center mx-4 space-x-2">
        <Image
          source={{
            uri: "https://links.papareact.com/wru",
          }}
          className="h-8 w-8 bg-gray-300 p-4 rounded-full"
        />

        <View className="flex-1">
          <Text className="font-bold  text-gray-400 text-sm">Deliver Now!</Text>
          <TouchableOpacity onPress={() => setModalVisible(!modalVisible)}>
            <Text className="font-bold text-xl">
              Current Location
              <ChevronDownIcon size={20} color="#48bb78" />
            </Text>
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
        restaurants={restaurant}
        dishes={dishes}
        setSearchInputHasValue={setSearchInputHasValue}
        setSearchResults={setSearchResults}
      />

      {homeError ? (
        <Text className="mx-4 my-2 text-center text-red-600">{homeError}</Text>
      ) : null}

      {/* Body */}
      <ScrollView
        className="bg-white"
        contentContainerStyle={{
          paddingBottom: 140,
        }}
        showsVerticalScrollIndicator={false}
      >
        {searchInputHasValue ? (
          searchResults.map((result, index) => {
            return <SearchCard key={index} results={result} />;
          })
        ) : (
          <>
            {/* Categores */}
            <Categories />

            <Modal
              animationType="slide"
              transparent={true}
              visible={modalVisible}
              onRequestClose={() => {
                setModalVisible(!modalVisible);
              }}
            >
              <View className="flex-1 justify-center items-center rounded-t-3xl mt-96 bg-white z-30 border-2 border-gray-200 space-y-4">
                <View className=" w-full flex-row justify-between items-center ">
                  <Text className="ml-4 text-2xl font-bold text-center text-gray-700">
                    Current Location
                  </Text>

                  <TouchableOpacity
                    onPress={() => setModalVisible(!modalVisible)}
                    className="rounded-full mr-4"
                  >
                    <XCircleIcon color="#00CCBB" height={48} width={48} />
                  </TouchableOpacity>
                </View>
                <View className="w-full h-80 rounded-2xl overflow-hidden border border-gray-300">
                  <MapLibreGL.MapView
                    className="w-full h-full"
                    styleURL={MAP_STYLE_URL}
                    localizeLabels
                    attributionEnabled
                  >
                    <MapLibreGL.Camera
                      defaultSettings={{
                        centerCoordinate: [94.9, 27.47],
                        zoomLevel: 11,
                      }}
                      followUserLocation
                      followZoomLevel={14}
                    />
                    <MapLibreGL.UserLocation visible />
                  </MapLibreGL.MapView>
                </View>
              </View>
            </Modal>

            {/* Featured Rows */}
            {featuredData.map((item, index) => {
              return (
                <FeaturedRow
                  key={index}
                  id={item.id}
                  title={item.title}
                  description={item.description}
                  restaurants={restaurant}
                  featuredCategory="featured"
                />
              );
            })}
            <View className="px-4">
              <Text className="my-4 font-bold text-2xl">
                Explore all restaurants
              </Text>
              {restaurant.map((item, index) => {
                return (
                  <RestaurantItem
                    key={index}
                    id={item.id}
                    title={item.name}
                    rating={item.rating}
                    description={item.description}
                    address={item.address}
                    genre={item.genre}
                    image={item.image}
                    lat={item.lat}
                    lng={item.lng}
                    minDeliveryTime={item.minDeliveryTime}
                    maxDeliveryTime={item.maxDeliveryTime}
                  />
                );
              })}
            </View>

            {/* <Text className="mt-4 text-center font-light text-xs">
          Made with ❤ by Rushad
        </Text> */}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default Home;
