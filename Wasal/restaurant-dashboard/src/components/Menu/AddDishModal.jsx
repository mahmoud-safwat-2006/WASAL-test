import { useEffect, useState } from "react";
import { db } from "../../firebase/firebase";
import { addDoc, collection } from "firebase/firestore";

const MAX_NAME_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 500;
const MAX_IMAGE_LENGTH = 2048;
const MAX_PRICE = 100000;

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

const AddDishModal = ({ setIsActive, restaurantId }) => {
  const [name, setName] = useState("");
  const [image, setImage] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isSaving) {
        setIsActive(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSaving, setIsActive]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;

    if (typeof restaurantId !== "string" || !restaurantId.trim()) {
      setError("Restaurant profile is missing.");
      return;
    }

    const trimmedName = name.trim();
    const trimmedImage = image.trim();
    const trimmedDescription = description.trim();
    const numericPrice = Number(price);

    if (!trimmedName || trimmedName.length > MAX_NAME_LENGTH) {
      setError(`Dish name must be between 1 and ${MAX_NAME_LENGTH} characters.`);
      return;
    }
    if (
      !Number.isFinite(numericPrice) ||
      numericPrice <= 0 ||
      numericPrice > MAX_PRICE
    ) {
      setError(`Enter a valid price between 0.01 and ${MAX_PRICE}.`);
      return;
    }
    if (trimmedImage.length > MAX_IMAGE_LENGTH) {
      setError(`Image link must be at most ${MAX_IMAGE_LENGTH} characters.`);
      return;
    }
    if (trimmedImage && !isValidHttpUrl(trimmedImage)) {
      setError("Image link must be a valid http or https URL.");
      return;
    }
    if (trimmedDescription.length > MAX_DESCRIPTION_LENGTH) {
      setError(`Description must be at most ${MAX_DESCRIPTION_LENGTH} characters.`);
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      await addDoc(collection(db, "dishes"), {
        name: trimmedName,
        image: trimmedImage,
        description: trimmedDescription,
        price: Math.round(numericPrice * 100) / 100,
        restaurantId: restaurantId.trim(),
      });
      setIsActive(false);
    } catch (saveError) {
      console.error("Failed to add dish:", saveError);
      setError(
        saveError.code === "permission-denied"
          ? "Access denied. Only active restaurant staff can add dishes."
          : "Could not save this dish. Please try again."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-10 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-dish-title"
    >
      <div
        className="fixed inset-0 w-full h-full bg-black opacity-60"
        onClick={() => {
          if (!isSaving) setIsActive(false);
        }}
      />
      <div className="flex items-center min-h-screen px-4 py-8">
        <div className="relative w-full max-w-2xl p-4 mx-auto bg-white rounded-xl shadow-lg">
          <div className="flex justify-end">
            <button
              type="button"
              aria-label="Close add dish modal"
              disabled={isSaving}
              className="p-2 text-gray-500 rounded-lg hover:bg-red-100 disabled:opacity-50"
              onClick={() => setIsActive(false)}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-5 h-5 mx-auto"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>
          <div className="max-w-sm mx-auto py-3 space-y-3 text-center">
            <h4 id="add-dish-title" className="text-2xl font-bold text-gray-800">
              Add Dish
            </h4>
            <form onSubmit={handleSubmit}>
              <div className="relative my-5">
                <input
                  type="text"
                  maxLength={MAX_NAME_LENGTH}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError("");
                  }}
                  placeholder="Name"
                  required
                  className="w-full pl-3 pr-3 py-2 text-gray-800 bg-transparent outline-none border-2 focus:border-green-500 shadow-sm rounded-lg"
                />
              </div>

              <div className="relative my-5">
                <input
                  type="number"
                  value={price}
                  onChange={(e) => {
                    setPrice(e.target.value);
                    setError("");
                  }}
                  placeholder="Price"
                  min="0.01"
                  max={MAX_PRICE}
                  step="0.01"
                  required
                  className="w-full pl-3 pr-3 py-2 text-gray-800 bg-transparent outline-none border-2 focus:border-green-500 shadow-sm rounded-lg"
                />
              </div>

              <div className="relative my-5">
                <input
                  type="url"
                  maxLength={MAX_IMAGE_LENGTH}
                  value={image}
                  onChange={(e) => {
                    setImage(e.target.value);
                    setError("");
                  }}
                  placeholder="Image link (https://...)"
                  className="w-full pl-3 pr-3 py-2 text-gray-800 bg-transparent outline-none border-2 focus:border-green-500 shadow-sm rounded-lg"
                />
              </div>

              <div className="relative my-5">
                <input
                  type="text"
                  maxLength={MAX_DESCRIPTION_LENGTH}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setError("");
                  }}
                  placeholder="Description"
                  className="w-full pl-3 pr-3 py-2 text-gray-800 bg-transparent outline-none border-2 focus:border-green-500 shadow-sm rounded-lg"
                />
              </div>

              {error && (
                <p role="alert" className="text-sm text-red-600">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={isSaving}
                className="w-full my-3 cursor-pointer items-center gap-x-2 text-gray-700 font-semibold text-base p-2 rounded-xl hover:bg-green-200 active:bg-green-400 duration-150 bg-green-100 border-l-4 border-b-4 border-green-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSaving ? "Adding..." : "Add"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddDishModal;