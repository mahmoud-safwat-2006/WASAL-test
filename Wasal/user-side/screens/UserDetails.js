import React, { useState, useEffect, useRef } from "react";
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
import MapLibreGL from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import { StatusBar } from "expo-status-bar";
import { MAP_STYLE_URL } from "../mapConfig";
import {
  DEFAULT_DELIVERY_SETTINGS,
  isPointInServiceArea,
  loadDeliverySettings,
} from "../deliverySettings";

const UserDetails = () => {
  const [serviceableArea, setServiceableArea] = useState(
    DEFAULT_DELIVERY_SETTINGS.serviceableArea
  );
  const [deliverySettingsLoaded, setDeliverySettingsLoaded] = useState(false);
  const [location, setLocation] = useState(null);
  const [validLocation, setValidLocation] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");

  const { user, saveUserProfile, signOutUser } = UserAuth();
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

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
    if (!location) {
      setValidLocation(false);
      return;
    }
    setValidLocation(
      isPointInServiceArea(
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
      if (!isMountedRef.current) return;
      if (status !== "granted") {
        Alert.alert(
          "Location permission",
          "Permission to access location was denied."
        );
        return;
      }

      const { coords } = await Location.getCurrentPositionAsync({});
      if (!isMountedRef.current) return;
      setLocation({
        latitude: coords.latitude,
        longitude: coords.longitude,
      });
    } catch (error) {
      console.error("Failed to get current location:", error);
      if (isMountedRef.current) {
        Alert.alert(
          "Location unavailable",
          "Please try requesting your location again."
        );
      }
    }
  };

  const handleMapDrag = (feature) => {
    const coords = feature?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) return;
    const [longitude, latitude] = coords;
    if (
      typeof latitude === "number" &&
      Number.isFinite(latitude) &&
      typeof longitude === "number" &&
      Number.isFinite(longitude)
    ) {
      setLocation({ latitude, longitude });
    }
  };

  const handlePhoneNumberChange = (text) => {
    const formattedPhoneNumber = text.replace(/\D/g, "");
    const limitedPhoneNumber = formattedPhoneNumber.slice(0, 15);
    setPhoneNumber(limitedPhoneNumber);
  };

  const onSave = async () => {
    if (isSaving) return;
    if (!deliverySettingsLoaded) {
      Alert.alert(
        "Delivery settings unavailable",
        "Wait until the current delivery area has loaded, then try again."
      );
      return;
    }

    const cleanFirstName = firstName.trim();
    const cleanLastName = lastName.trim();
    const cleanPhone = phoneNumber.trim();
    const cleanAddress = address.trim();

    if (
      !cleanFirstName ||
      !cleanLastName ||
      !cleanPhone ||
      !cleanAddress ||
      !location ||
      !user?.uid
    ) {
      Alert.alert("Missing details", "Please fill in all required fields.");
      return;
    }

    if (cleanPhone.length < 10 || cleanPhone.length > 15) {
      Alert.alert("Invalid phone", "Phone number must be 10 to 15 digits.");
      return;
    }

    if (!validLocation) {
      Alert.alert(
        "We apologize ☹️",
        "Your location is not serviceable at the moment.",
        [{ text: "OK", style: "cancel" }]
      );
      return;
    }

    setIsSaving(true);
    try {
      await saveUserProfile({
        firstName: cleanFirstName,
        lastName: cleanLastName,
        phoneNumber: cleanPhone,
        address: cleanAddress,
        latitude: location.latitude,
        longitude: location.longitude,
      });
    } catch (error) {
      console.error("Failed to save user details:", error);
      if (isMountedRef.current) {
        Alert.alert(
          "Save failed",
          error.code === "permission-denied"
            ? "Your account cannot be updated right now."
            : "Please try again."
        );
      }
    } finally {
      if (isMountedRef.current) {
        setIsSaving(false);
      }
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

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View className="mb-4">
            <Text className="text-[21px] font-bold mb-2 text-gray-800">
              First Name
            </Text>
            <TextInput
              maxLength={80}
              className="bg-white border border-gray-200 text-base h-12 px-4 rounded-xl text-gray-700"
              value={firstName}
              onChangeText={setFirstName}
            />
          </View>

          <View className="mb-4">
            <Text className="text-[21px] font-bold mb-2 text-gray-800">
              Last Name
            </Text>
            <TextInput
              maxLength={80}
              className="bg-white border border-gray-200 text-base h-12 px-4 rounded-xl text-gray-700"
              value={lastName}
              onChangeText={setLastName}
            />
          </View>

          <View className="mb-4">
            <Text className="text-[21px] font-bold mb-2 text-gray-800">
              Phone Number
            </Text>
            <TextInput
              maxLength={15}
              className="bg-white border border-gray-200 text-base h-12 px-4 rounded-xl text-gray-700"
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
              maxLength={240}
              className="bg-white border border-gray-200 text-base h-12 px-4 rounded-xl text-gray-700"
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
                  centerCoordinate={[location.longitude, location.latitude]}
                  zoomLevel={16}
                />
                <MapLibreGL.UserLocation visible />
                <MapLibreGL.PointAnnotation
                  id="delivery-location"
                  coordinate={[location.longitude, location.latitude]}
                  draggable
                  onDragEnd={handleMapDrag}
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
            onPress={onSave}
            disabled={isSaving}
            className="mx-auto w-10/12 my-3 items-center p-3 rounded-2xl bg-green-300 border-l-4 border-b-4 border-green-600"
          >
            <Text className="text-center text-gray-700 font-extrabold text-xl">
              {isSaving ? "Saving..." : "Continue"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={signOutUser}
            disabled={isSaving}
            className="mx-auto my-3 p-2"
          >
            <Text className="text-center text-gray-500 font-semibold text-base">
              Sign out
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default UserDetails;