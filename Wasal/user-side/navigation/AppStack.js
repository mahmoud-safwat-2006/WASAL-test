import { createNativeStackNavigator } from "@react-navigation/native-stack";
import Home from "../screens/Home";
import RestaurantDetails from "../screens/RestaurantDetails";
import BasketScreen from "../screens/BasketScreen";
import UserDetails from "../screens/UserDetails";
import OptionsScreen from "../screens/OptionsScreen";
import OrderDetailsScreen from "../screens/OrderDetailsScreen";
import PreparingOrderScreen from "../screens/PreparingOrderScreen";
import ProfileScreen from "../screens/ProfileScreen";
import { UserAuth } from "../contexts/AuthContext";

const Stack = createNativeStackNavigator();

const AppStack = () => {
  const { dbUser } = UserAuth();

  const hasCompletedProfile = Boolean(
    dbUser?.firstName &&
      typeof dbUser?.latitude === "number" &&
      Number.isFinite(dbUser.latitude) &&
      typeof dbUser?.longitude === "number" &&
      Number.isFinite(dbUser.longitude)
  );

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!hasCompletedProfile ? (
        <Stack.Screen
          name="User Details"
          component={UserDetails}
          options={{ presentation: "fullScreenModal" }}
        />
      ) : (
        <>
          <Stack.Screen name="Home" component={Home} />
          <Stack.Screen name="Options" component={OptionsScreen} />
          <Stack.Screen name="Profile" component={ProfileScreen} />
          <Stack.Screen name="Restaurant" component={RestaurantDetails} />
          <Stack.Screen
            name="Basket"
            component={BasketScreen}
            options={{ presentation: "modal" }}
          />
          <Stack.Screen
            name="PreparingOrderScreen"
            component={PreparingOrderScreen}
            options={{ presentation: "fullScreenModal" }}
          />
          <Stack.Screen
            name="Order Details"
            component={OrderDetailsScreen}
          />
        </>
      )}
    </Stack.Navigator>
  );
};

export default AppStack;