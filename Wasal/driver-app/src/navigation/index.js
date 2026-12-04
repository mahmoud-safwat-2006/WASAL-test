import { createNativeStackNavigator } from "@react-navigation/native-stack";
import OrdersScreen from "../screens/OrdersScreen";
import OrdersDeliveryScreen from "../screens/OrderDelivery";

const Stack = createNativeStackNavigator(); 

const Navigation = ({ onSignOut }) => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="OrdersScreen">
        {(props) => <OrdersScreen {...props} onSignOut={onSignOut} />}
      </Stack.Screen>
      <Stack.Screen
        name="OrdersDeliveryScreen"
        component={OrdersDeliveryScreen}
      />
    </Stack.Navigator>
  );
};

export default Navigation;
