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
import { useNavigation } from "@react-navigation/native";
import MapLibreGL from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import { StatusBar } from "expo-status-bar";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import { MAP_STYLE_URL } from "../mapConfig";
import {
  DEFAULT_DELIVERY_SETTINGS,
  isPointInServiceArea,
  loadDeliverySettings,
} from "../deliverySettings";

const ProfileScreen = () => {
  const [location, setLocation] = useState(null);
  const [serviceableArea, setServiceableArea] = useState(
    DEFAULT_DELIVERY_SETTINGS.serviceableArea
  );
  const [isSaving, setIsSaving] = useState(false);
  const navigation = useNavigation();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [phoneNumberError, setPhoneNumberError] = useState("");
  const [userLocation, setUserLocation] = useState({
    latitude: null,
    longitude: null,
  });
  const { user, dbUser, saveUserProfile } = UserAuth();
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (dbUser) {
      setFirstName(dbUser.firstName || "");
      setLastName(dbUser.lastName || "");
      setPhoneNumber(dbUser.phoneNumber || "");
      setAddress(dbUser.address || "");
      if (
        typeof dbUser.latitude === "number" &&
        Number.isFinite(dbUser.latitude) &&
        typeof dbUser.longitude === "number" &&
        Number.isFinite(dbUser.longitude)
      ) {
        setLocation({
          latitude: dbUser.latitude,
          longitude: dbUser.longitude,
        });
      }
    }
  }, [dbUser]);

  useEffect(() => {
    let active = true;
    loadDeliverySettings()
      .then((settings) => {
        if (active) {
          setServiceableArea(settings.serviceableArea);
        }
      })
      .catch((error) => {
        console.error("Failed to load delivery area:", error);
      });

    if (dbUser?.latitude == null || dbUser?.longitude == null) {
      getLocationPermission();
    }
    return () => {
      active = false;
    };
  }, [dbUser?.latitude, dbUser?.longitude]);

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

      const currentLocation = await Location.getCurrentPositionAsync({});
      if (!isMountedRef.current) return;
      setLocation(currentLocation.coords);
      setUserLocation({
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      });
    } catch (error) {
      console.error("Failed to get current location:", error);
      if (isMountedRef.current) {
        Alert.alert(
          "Location unavailable",
          "Your saved address can still be used."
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
      setUserLocation({ latitude, longitude });
    }
  };

  const handlePhoneNumberChange = (text) => {
    const formattedPhoneNumber = text.replace(/\D/g, "");
    const limitedPhoneNumber = formattedPhoneNumber.slice(0, 15);
    setPhoneNumber(limitedPhoneNumber);

    if (limitedPhoneNumber.length < 10 || limitedPhoneNumber.length > 15) {
      setPhoneNumberError("Phone number must be 10 to 15 digits.");
    } else {
      setPhoneNumberError("");
    }
  };

  const onSave = async () => {
    if (isSaving) return;

    const cleanFirstName = firstName.trim();
    const cleanLastName = lastName.trim();
    const cleanPhone = phoneNumber.trim();
    const cleanAddress = address.trim();

    if (!cleanFirstName || !cleanLastName || !cleanPhone || !cleanAddress) {
      Alert.alert("Missing fields", "Please fill all fields to update details.");
      return;
    }

    if (cleanPhone.length < 10 || cleanPhone.length > 15 || phoneNumberError) {
      Alert.alert("Invalid phone number", "Phone number must be 10 to 15 digits.");
      return;
    }

    const latitude =
      userLocation.latitude != null
        ? userLocation.latitude
        : dbUser?.latitude ?? location?.latitude;
    const longitude =
      userLocation.longitude != null
        ? userLocation.longitude
        : dbUser?.longitude ?? location?.longitude;

    if (
      !user?.uid ||
      typeof latitude !== "number" ||
      !Number.isFinite(latitude) ||
      typeof longitude !== "number" ||
      !Number.isFinite(longitude)
    ) {
      Alert.alert("Location required", "Set a delivery location before saving.");
      return;
    }

    if (!isPointInServiceArea({ latitude, longitude }, serviceableArea)) {
      Alert.alert(
        "Outside service area",
        "Your selected delivery location is outside our service area."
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
        latitude,
        longitude,
      });
      if (!isMountedRef.current) return;
      Alert.alert("Success!", "Your profile has been updated successfully.", [
        {
          text: "OK",
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error) {
      console.error("Failed to update user profile:", error);
      if (isMountedRef.current) {
        Alert.alert(
          "Update failed",
          error.code === "permission-denied"
            ? "Your account cannot be updated right now. Contact support."
            : "Please try again."
        );
      }
    } finally {
      if (isMountedRef.current) {
        setIsSaving(false);
      }
    }
  };

  const activeLongitude = userLocation.longitude ?? location?.longitude;
  const activeLatitude = userLocation.latitude ?? location?.latitude;

  return (
    <SafeAreaView className="bg-white flex-1">
      <StatusBar style="auto" />

      <View className="p-5 bg-white shadow-xs justify-center">
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => navigation.goBack()}
          className="absolute top-4 left-4 z-10 bg-white p-2 rounded-full"
        >
          <ArrowLeftIcon size={30} color="#00CCBB" />
        </TouchableOpacity>

        <View>
          <Text className="text-xl font-bold text-center">
            Update your details
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        className="flex-1 px-4 bg-white"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View className="justify-center w-11/12 p-4 mb-4 bg-white rounded-2xl shadow border-gray-200 mx-auto border">
            <Text className="text-base font-semibold text-gray-700">
              {dbUser?.firstName} {dbUser?.lastName}
              {"\n"}
              {dbUser?.phoneNumber}
              {"\n"}
              {dbUser?.address}
            </Text>
          </View>

          <View className="mb-4">
            <Text className="text-xl font-bold mb-2 text-black">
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
            <Text className="text-xl font-bold mb-2 text-black">Last Name</Text>
            <TextInput
              maxLength={80}
              className="bg-white border border-gray-200 text-base h-12 px-4 rounded-xl text-gray-700"
              value={lastName}
              onChangeText={setLastName}
            />
          </View>

          <View className="mb-4">
            <Text className="text-xl font-bold mb-2 text-black">
              Phone Number
            </Text>
            <TextInput
              maxLength={15}
              className="bg-white border border-gray-200 text-base h-12 px-4 rounded-xl text-gray-700"
              value={phoneNumber}
              onChangeText={handlePhoneNumberChange}
              keyboardType="phone-pad"
            />
            {phoneNumberError ? (
              <Text style={{ color: "red", marginTop: 4 }}>
                {phoneNumberError}
              </Text>
            ) : null}
          </View>

          <View className="mb-4">
            <Text className="text-xl font-bold mb-2 text-black">
              Street Address
            </Text>
            <TextInput
              maxLength={240}
              className="bg-white border border-gray-200 text-base h-12 px-4 rounded-xl text-gray-700"
              value={address}
              onChangeText={setAddress}
            />
          </View>

          <View className="mt-4 mb-2 rounded-2xl overflow-hidden border border-gray-300">
            {activeLatitude != null && activeLongitude != null ? (
              <MapLibreGL.MapView
                style={{ width: "100%", height: 160 }}
                styleURL={MAP_STYLE_URL}
                localizeLabels
                attributionEnabled
              >
                <MapLibreGL.Camera
                  centerCoordinate={[activeLongitude, activeLatitude]}
                  zoomLevel={16}
                />
                <MapLibreGL.UserLocation visible />
                <MapLibreGL.PointAnnotation
                  id="delivery-location"
                  coordinate={[activeLongitude, activeLatitude]}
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

          <View className="mb-4">
            <Button
              title="Use Current GPS Location"
              onPress={getLocationPermission}
            />
          </View>

          <TouchableOpacity
            onPress={onSave}
            disabled={isSaving}
            className="mx-auto w-10/12 my-6 items-center p-3 rounded-2xl bg-green-300 border-l-4 border-b-4 border-green-600"
          >
            <Text className="text-center text-gray-700 font-extrabold text-xl">
              {isSaving ? "Saving..." : "Update"}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default ProfileScreen;