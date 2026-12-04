import { ScrollView } from "react-native";
import React from "react";
import CategoryCard from "./CategoryCard";

const CATEGORIES = [
  {
    title: "Pizza",
    imgUrl: "https://i.postimg.cc/Y0xGVM7b/pizza-crop.jpg",
  },
  {
    title: "Burger",
    imgUrl: "https://i.postimg.cc/x1ZkBsrD/burger-crop.jpg",
  },
  {
    title: "Biryani",
    imgUrl: "https://i.postimg.cc/4NTQSx6b/biryani-crop.jpg",
  },
  {
    title: "Sandwich",
    imgUrl: "https://i.postimg.cc/zDTnKYsL/sandwich-crop.jpg",
  },
  {
    title: "Pasta",
    imgUrl: "https://i.postimg.cc/Zq9NqGP5/pasta-crop.jpg",
  },
  {
    title: "Pastry",
    imgUrl: "https://i.postimg.cc/LXKJ8n6x/pastry-crop.jpg",
  },
];

const Categories = () => {
  return (
    <ScrollView
      horizontal
      contentContainerStyle={{
        paddingHorizontal: 15,
        paddingTop: 10,
      }}
      showsHorizontalScrollIndicator={false}
    >
      {CATEGORIES.map((category) => (
        <CategoryCard
          key={category.title}
          imgUrl={category.imgUrl}
          title={category.title}
        />
      ))}
    </ScrollView>
  );
};

export default Categories;