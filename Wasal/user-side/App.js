import { StatusBar } from "expo-status-bar";
import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import RootNavigator from "./navigation/RootNavigator";
import { store } from "./store.js";
import { Provider } from "react-redux";
import { Text, View } from "react-native";
import { AuthContextProvider } from "./contexts/AuthContext";
import MapLibreGL from "@maplibre/maplibre-react-native";

MapLibreGL.setAccessToken(null);

export default function App() {
  return (
    <NavigationContainer>
      <AuthContextProvider>
        <Provider store={store}>
          <RootNavigator />
        </Provider>
      </AuthContextProvider>
    </NavigationContainer>
  );
}
