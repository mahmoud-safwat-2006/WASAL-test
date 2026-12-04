import { useEffect, useState } from "react";
import { View, TextInput, TouchableOpacity } from "react-native";
import { MagnifyingGlassIcon } from "react-native-heroicons/outline";
import { XCircleIcon } from "react-native-heroicons/solid";

const Search = ({
  restaurants = [],
  dishes = [],
  setSearchInputHasValue,
  setSearchResults,
}) => {
  const [query, setQuery] = useState("");

  useEffect(() => {
    const term = query.trim().toLowerCase();
    const hasTerm = term.length > 0;
    setSearchInputHasValue(hasTerm);

    if (!hasTerm) {
      setSearchResults([]);
      return;
    }

    const safeRestaurants = Array.isArray(restaurants) ? restaurants : [];
    const safeDishes = Array.isArray(dishes) ? dishes : [];

    const results = [...safeRestaurants, ...safeDishes].filter(
      (item) =>
        item &&
        typeof item.name === "string" &&
        item.name.toLowerCase().includes(term)
    );
    setSearchResults(results);
  }, [dishes, query, restaurants, setSearchInputHasValue, setSearchResults]);

  return (
    <View className="flex-row items-center space-x-2 pb-2 mx-4">
      <View className="flex-row flex-1 items-center space-x-2 bg-gray-100 px-3 py-2.5 rounded-xl">
        <MagnifyingGlassIcon color="#4ade80" size={24} />
        <TextInput
          className="flex-1 text-gray-700 font-semibold"
          placeholder="Restaurants and dishes..."
          keyboardType="default"
          returnKeyType="search"
          value={query}
          onChangeText={setQuery}
        />
        {query.length > 0 ? (
          <TouchableOpacity
            accessibilityLabel="Clear search"
            onPress={() => setQuery("")}
          >
            <XCircleIcon color="#9ca3af" size={22} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};

export default Search;