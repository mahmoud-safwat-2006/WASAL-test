import React, { useState, useEffect } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Alert,
  Button,
  Platform,
} from "react-native";
import { UserAuth } from "../contexts/AuthContext";
import { useNavigation } from "@react-navigation/native";
import MapLibreGL from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import { StatusBar } from "expo-status-bar";
import { isPointInPolygon } from "geolib";
import { MAP_STYLE_URL } from "../mapConfig";
import {
  DEFAULT_DELIVERY_SETTINGS,
  loadDeliverySettings,
} from "../deliverySettings";

const UserDetails = () => {
  const [serviceableArea, setServiceableArea] = useState(
    DEFAULT_DELIVERY_SETTINGS.serviceableArea
  );
  const [deliverySettingsLoaded, setDeliverySettingsLoaded] = useState(false);
  const [location, setLocation] = useState(null);
  const [validLocation, setValidLocation] = useState(null);
  const navigation = useNavigation();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");

  const { user, saveUserProfile } = UserAuth();
  // const { signOutUser } = UserAuth();

  useEffect(() => {
    let active = true;
    loadDeliverySettings()
      .then((settings) => {
        if (active) {
          setServiceableArea(settings.serviceableArea);
          setDeliverySettingsLoaded(true);
        }
      })
      .catch((error) => {
        console.error("Failed to load delivery area:", error);
        if (active) {
          setDeliverySettingsLoaded(true);
          Alert.alert(
            "Delivery settings unavailable",
            "The saved delivery area could not be loaded. The current default area will be used."
          );
        }
      });
    getLocationPermission();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!location) return;
    setValidLocation(
      isPointInPolygon(
        {
          latitude: location.latitude,
          longitude: location.longitude,
        },
        serviceableArea
      )
    );
  }, [location, serviceableArea]);

  const getLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Location permission", "Permission to access location was denied.");
        return;
      }

      const { coords } = await Location.getCurrentPositionAsync({});
      setLocation(coords);
    } catch (error) {
      console.error("Failed to get current location:", error);
      Alert.alert("Location unavailable", "Please try requesting your location again.");
    }
  };

  const handlePhoneNumberChange = (text) => {
    const formattedPhoneNumber = text.replace(/\D/g, "");
    const limitedPhoneNumber = formattedPhoneNumber.slice(0, 10);
    setPhoneNumber(limitedPhoneNumber);
  };

  const onSave = async () => {
    if (!deliverySettingsLoaded) {
      Alert.alert(
        "Delivery settings unavailable",
        "Wait until the current delivery area has loaded, then try again."
      );
      return;
    }
    if (!firstName || !lastName || !phoneNumber || !address || !location) {
      Alert.alert("Please fill in all required fields");
      return;
    }

    if (phoneNumber.length < 10) {
      Alert.alert("Phone number must be at least 10 digits");
      return;
    }

    if (validLocation) {
      try {
        await saveUserProfile({
          firstName,
          lastName,
          phoneNumber,
          address,
          latitude: location.latitude,
          longitude: location.longitude,
        });
        navigation.navigate("Home", { userId: user.uid });
      } catch (error) {
        console.error("Failed to save user details:", error);
        Alert.alert("Save failed", "Please try again.");
      }
    } else {
      Alert.alert(
        "We apologize ☹️",
        "Your location is not serviceable at the moment.",
        [
          {
            text: "ok",
            style: "cancel",
          },
        ]
      );
    }
  };

  return (
    <SafeAreaView className="bg-white flex-1">
      <StatusBar style="auto" />
      <KeyboardAvoidingView
        className="flex-1 px-4 pt-4 bg-white"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Text className="text-[28px] font-bold mb-4 text-black tracking-wide">
          More details:
        </Text>

        <ScrollView showsVerticalScrollIndicator={false}>
          <View className="mb-4">
            <Text className="text-[21px] font-bold mb-2 text-gray-800">
              First Name
            </Text>
            <TextInput
              className="bg-white border border-gray-200 text-base h-12 px-4 rounded-xl text-gray-700  focus:ring focus:ring-green-400 focus:border-green-400"
              value={firstName}
              onChangeText={setFirstName}
            />
          </View>

          <View className="mb-4">
            <Text className="text-[21px] font-bold mb-2 text-gray-800">
              Last Name
            </Text>
            <TextInput
              className="bg-white border border-gray-200 text-base h-12 px-4 rounded-xl text-gray-700  focus:ring focus:ring-green-400 focus:border-green-400"
              value={lastName}
              onChangeText={setLastName}
            />
          </View>

          <View className="mb-4">
            <Text className="text-[21px] font-bold mb-2 text-gray-800">
              Phone Number
            </Text>
            <TextInput
              className="bg-white border border-gray-200 text-base h-12 px-4 rounded-xl text-gray-700  focus:ring focus:ring-green-400 focus:border-green-400"
              value={phoneNumber}
              onChangeText={handlePhoneNumberChange}
              keyboardType="phone-pad"
            />
          </View>

          <View className="mb-4">
            <Text className="text-[21px] font-bold mb-2 text-gray-800">
              Street Address
            </Text>
            <TextInput
              className="bg-white border border-gray-200 text-base h-12 px-4 rounded-xl text-gray-700  focus:ring focus:ring-green-400 focus:border-green-400"
              value={address}
              onChangeText={setAddress}
            />
          </View>

          <View className="mt-4 mb-6 rounded-2xl overflow-hidden border border-gray-300">
            {location ? (
              <MapLibreGL.MapView
                style={{ width: "100%", height: 160 }}
                styleURL={MAP_STYLE_URL}
                localizeLabels
                attributionEnabled
              >
                <MapLibreGL.Camera
                  defaultSettings={{
                    centerCoordinate: [location.longitude, location.latitude],
                    zoomLevel: 16,
                  }}
                />
                <MapLibreGL.UserLocation visible />
                <MapLibreGL.PointAnnotation
                  id="delivery-location"
                  coordinate={[location.longitude, location.latitude]}
                >
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      backgroundColor: "#00CCBB",
                      borderColor: "white",
                      borderWidth: 3,
                    }}
                  />
                </MapLibreGL.PointAnnotation>
              </MapLibreGL.MapView>
            ) : (
              <Button
                title="Get Current Location"
                onPress={getLocationPermission}
              />
            )}
          </View>

          <TouchableOpacity
            onPress={() => {
              onSave();
            }}
            className="mx-auto w-10/12 my-3 items-center p-2 rounded-2xl  hover:bg-green-200 active:bg-green-400 duration-150 bg-green-300 border-l-4 border-b-4 border-green-600"
          >
            <Text className="text-center text-gray-700 font-extrabold text-xl">
              Sign Up
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default UserDetails;
