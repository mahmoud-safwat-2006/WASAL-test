import { Text, View, Image, Pressable } from "react-native";
import { Entypo } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";

const FALLBACK_ICON = require("../../../assets/icon.png");

const STATUS_LABELS = {
  READY: { text: "Ready for pickup", bg: "#3FC060" },
  DRIVERACCEPTED: { text: "Accepted — Go to restaurant", bg: "#0d6882" },
  DRIVERPICKEDUP: { text: "Picked up — Deliver to customer", bg: "#0b847c" },
};

function getSafeImageSource(rawUrl) {
  if (typeof rawUrl === "string" && /^https?:\/\//i.test(rawUrl.trim())) {
    return { uri: rawUrl.trim() };
  }
  return FALLBACK_ICON;
}

const OrderItem = ({ order }) => {
  const navigation = useNavigation();
  if (!order?.id) return null;

  const statusMeta = STATUS_LABELS[order.status] || {
    text: order.status || "Order",
    bg: "#3FC060",
  };
  const customerName =
    [order.userFirstName, order.userLastName].filter(Boolean).join(" ").trim() ||
    "Customer";

  return (
    <Pressable
      accessibilityRole="button"
      style={{
        flexDirection: "row",
        margin: 10,
        borderColor: statusMeta.bg,
        borderWidth: 2,
        borderRadius: 12,
        backgroundColor: "#fff",
        overflow: "hidden",
      }}
      onPress={() => navigation.navigate("OrdersDeliveryScreen", { order })}
    >
      <Image
        source={getSafeImageSource(order.restaurantImage)}
        style={{
          width: 90,
          minHeight: 110,
          backgroundColor: "#f1f5f9",
        }}
        resizeMode="cover"
      />
      <View style={{ flex: 1, marginLeft: 10, paddingVertical: 8, paddingRight: 6 }}>
        <Text
          style={{
            fontSize: 12,
            fontWeight: "700",
            color: statusMeta.bg,
            marginBottom: 4,
          }}
        >
          {statusMeta.text}
        </Text>
        <Text style={{ fontSize: 18, fontWeight: "700" }}>
          {order.restaurantName || "Restaurant"}
        </Text>
        <Text style={{ color: "grey", fontWeight: "500" }}>
          {order.restaurantAddress || "Address unavailable"}
        </Text>

        <Text style={{ marginTop: 8, fontWeight: "600" }}>
          Delivery Details:
        </Text>
        <Text style={{ color: "grey", fontWeight: "500" }}>{customerName}</Text>
        <Text style={{ color: "grey", fontWeight: "500" }}>
          {order.userAddress || "Address unavailable"}
        </Text>
      </View>

      <View
        style={{
          padding: 8,
          backgroundColor: statusMeta.bg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Entypo name="chevron-right" size={26} color="white" />
      </View>
    </Pressable>
  );
};

export default OrderItem;