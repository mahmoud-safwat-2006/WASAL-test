import { useEffect, useState } from "react";
import { db } from "../../firebase/firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";

const MAX_LENGTHS = {
  name: 120,
  address: 240,
  genre: 80,
  image: 2048,
};

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

const Settings = ({ restaurantId }) => {
  const [restaurantData, setRestaurantData] = useState({
    name: "",
    image: "",
    address: "",
    genre: "",
  });
  const [initialData, setInitialData] = useState({
    name: "",
    image: "",
    address: "",
    genre: "",
  });
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState({ text: "", isError: false });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (typeof restaurantId !== "string" || !restaurantId.trim()) {
      setLoading(false);
      setStatusMessage({ text: "Restaurant profile is missing.", isError: true });
      return undefined;
    }

    let isCancelled = false;
    setLoading(true);

    const loadRestaurant = async () => {
      try {
        const snapshot = await getDoc(doc(db, "restaurants", restaurantId.trim()));
        if (!isCancelled && snapshot.exists()) {
          const data = snapshot.data();
          const loaded = {
            name: typeof data.name === "string" ? data.name : "",
            image: typeof data.image === "string" ? data.image : "",
            address: typeof data.address === "string" ? data.address : "",
            genre: typeof data.genre === "string" ? data.genre : "",
          };
          setRestaurantData(loaded);
          setInitialData(loaded);
        }
      } catch (error) {
        console.error("Failed to load restaurant settings:", error);
        if (!isCancelled) {
          setStatusMessage({
            text: "Could not load current restaurant details.",
            isError: true,
          });
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    loadRestaurant();
    return () => {
      isCancelled = true;
    };
  }, [restaurantId]);

  const handleInputChange = (event) => {
    const { name, value } = event.target;
    setRestaurantData((current) => ({
      ...current,
      [name]: value,
    }));
    if (statusMessage.text) {
      setStatusMessage({ text: "", isError: false });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving || typeof restaurantId !== "string" || !restaurantId.trim()) {
      return;
    }

    const dataToUpdate = {};

    for (const key of ["name", "image", "address", "genre"]) {
      const trimmed = restaurantData[key].trim();
      if (trimmed === initialData[key].trim()) {
        continue;
      }
      if (key !== "image" && !trimmed) {
        setStatusMessage({
          text: `${key.charAt(0).toUpperCase() + key.slice(1)} cannot be empty.`,
          isError: true,
        });
        return;
      }
      if (trimmed.length > MAX_LENGTHS[key]) {
        setStatusMessage({
          text: `${key.charAt(0).toUpperCase() + key.slice(1)} must be at most ${MAX_LENGTHS[key]} characters.`,
          isError: true,
        });
        return;
      }
      if (key === "image" && trimmed && !isValidHttpUrl(trimmed)) {
        setStatusMessage({
          text: "Image link must be a valid http or https URL.",
          isError: true,
        });
        return;
      }
      dataToUpdate[key] = trimmed;
    }

    if (Object.keys(dataToUpdate).length === 0) {
      setStatusMessage({
        text: "Change at least one field before saving.",
        isError: true,
      });
      return;
    }

    setIsSaving(true);
    setStatusMessage({ text: "", isError: false });

    try {
      const resRef = doc(db, "restaurants", restaurantId.trim());
      await updateDoc(resRef, dataToUpdate);
      const updatedState = { ...initialData, ...dataToUpdate };
      setRestaurantData(updatedState);
      setInitialData(updatedState);
      setStatusMessage({
        text: "Restaurant details updated successfully.",
        isError: false,
      });
    } catch (error) {
      console.error("Error updating restaurant details:", error);
      setStatusMessage({
        text:
          error.code === "permission-denied"
            ? "Access denied. Only active restaurant staff can update details."
            : "Could not update restaurant details. Please try again.",
        isError: true,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="max-w-3xl pt-8 px-4 md:px-8">
        <div className="items-start justify-between sm:flex">
          <h4 className="text-gray-800 text-3xl font-bold">
            Edit restaurant details
          </h4>
        </div>

        {loading ? (
          <p className="mt-8 text-gray-500">Loading current details...</p>
        ) : (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="rounded-3xl bg-white shadow-md border border-gray-100">
              <div className="p-6">
                <label
                  htmlFor="restaurant-name"
                  className="block text-xl font-bold text-gray-900"
                >
                  Name
                </label>
                <input
                  id="restaurant-name"
                  type="text"
                  name="name"
                  maxLength={MAX_LENGTHS.name}
                  value={restaurantData.name}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-2xl py-2 px-3 mt-4 focus:outline-none focus:ring focus:ring-green-200 focus:border-green-300"
                  placeholder="Enter restaurant name"
                />
              </div>
            </div>

            <div className="rounded-3xl bg-white shadow-md border border-gray-100">
              <div className="p-6">
                <label
                  htmlFor="restaurant-image"
                  className="block text-xl font-bold text-gray-900"
                >
                  Image
                </label>
                <input
                  id="restaurant-image"
                  type="url"
                  name="image"
                  maxLength={MAX_LENGTHS.image}
                  value={restaurantData.image}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-2xl py-2 px-3 mt-4 focus:outline-none focus:ring focus:ring-green-200 focus:border-green-300"
                  placeholder="https://..."
                />
              </div>
            </div>

            <div className="rounded-3xl bg-white shadow-md border border-gray-100">
              <div className="p-6">
                <label
                  htmlFor="restaurant-address"
                  className="block text-xl font-bold text-gray-900"
                >
                  Address
                </label>
                <input
                  id="restaurant-address"
                  type="text"
                  name="address"
                  maxLength={MAX_LENGTHS.address}
                  value={restaurantData.address}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-2xl py-2 px-3 mt-4 focus:outline-none focus:ring focus:ring-green-200 focus:border-green-300"
                  placeholder="Enter restaurant address"
                />
              </div>
            </div>

            <div className="rounded-3xl bg-white shadow-md border border-gray-100">
              <div className="p-6">
                <label
                  htmlFor="restaurant-genre"
                  className="block text-xl font-bold text-gray-900"
                >
                  Genre
                </label>
                <input
                  id="restaurant-genre"
                  type="text"
                  name="genre"
                  maxLength={MAX_LENGTHS.genre}
                  value={restaurantData.genre}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-2xl py-2 px-3 mt-4 focus:outline-none focus:ring focus:ring-green-200 focus:border-green-300"
                  placeholder="Enter restaurant genre"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={isSaving}
                className="w-full sm:w-64 my-2 cursor-pointer items-center text-gray-700 font-semibold text-base p-3 rounded-xl hover:bg-green-200 active:bg-green-400 duration-150 bg-green-100 border-l-4 border-b-4 border-green-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSaving ? "Updating..." : "Update Details"}
              </button>
            </div>
          </div>
        )}

        {statusMessage.text && (
          <p
            role={statusMessage.isError ? "alert" : "status"}
            className={`mt-4 font-medium ${
              statusMessage.isError ? "text-red-600" : "text-green-700"
            }`}
          >
            {statusMessage.text}
          </p>
        )}
      </div>
    </form>
  );
};

export default Settings;