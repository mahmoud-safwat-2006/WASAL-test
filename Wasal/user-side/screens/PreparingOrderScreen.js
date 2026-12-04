import { useEffect } from "react";
import { Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import * as Animatable from "react-native-animatable";
import * as Progress from "react-native-progress";

const PreparingOrderScreen = () => {
  const navigation = useNavigation();

  useEffect(() => {
    const timerId = setTimeout(() => {
      navigation.reset({
        index: 0,
        routes: [{ name: "Home" }],
      });
      Alert.alert(
        "Order Placed 🎉",
        "Your order has been placed successfully!",
        [
          {
            text: "View Orders",
            onPress: () => navigation.navigate("Order Details"),
          },
          {
            text: "OK",
            style: "cancel",
          },
        ]
      );
    }, 2000);

    return () => {
      clearTimeout(timerId);
    };
  }, [navigation]);

  return (
    <SafeAreaView className="bg-[#00CCBB] flex-1 justify-center items-center px-6">
      <Animatable.Image
        source={require("../assets/orderLoding.gif")}
        animation="slideInUp"
        iterationCount={1}
        className="h-96 w-96"
      />
      <Animatable.Text
        animation="slideInUp"
        iterationCount={1}
        className="text-xl my-10 text-white font-bold text-center"
      >
        Waiting for Restaurant to accept your order!
      </Animatable.Text>
      <Progress.Circle size={60} indeterminate={true} color="white" />
    </SafeAreaView>
  );
};

export default PreparingOrderScreen;