import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Provider } from "react-redux";
import MapLibreGL from "@maplibre/maplibre-react-native";
import RootNavigator from "./navigation/RootNavigator";
import { store } from "./store.js";
import { AuthContextProvider } from "./contexts/AuthContext";

MapLibreGL.setAccessToken(null);

export default function App() {
  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <AuthContextProvider>
          <NavigationContainer>
            <RootNavigator />
          </NavigationContainer>
        </AuthContextProvider>
      </Provider>
    </SafeAreaProvider>
  );
}