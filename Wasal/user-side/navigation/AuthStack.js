import { createNativeStackNavigator } from "@react-navigation/native-stack";
import SignIn from "../screens/SignIn";
import SignUp from "../screens/SignUp";
import { StatusBar } from "expo-status-bar";

const Stack = createNativeStackNavigator();

const AuthStack = () => {
  return (
    <>
      <StatusBar hidden={false} style="light" />
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="SignIn" component={SignIn} />
        <Stack.Screen name="SignUp" component={SignUp} />
      </Stack.Navigator>
    </>
  );
};

export default AuthStack;