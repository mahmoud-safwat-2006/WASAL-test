import { db } from "../../firebase/firebase";
import Image from "next/image";
import { deleteDoc, doc } from "firebase/firestore";
import { useEffect, useRef, useState } from "react";

function getSafeImageSrc(rawUrl) {
  if (typeof rawUrl !== "string") return "/wasal-icon.png";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "/wasal-icon.png";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return trimmed;
    }
  } catch {
    return "/wasal-icon.png";
  }
  return "/wasal-icon.png";
}

const MenuItem = ({ setIsActive, dishes = [], loading = false, setIsRemoved }) => {
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const safeDishes = Array.isArray(dishes) ? dishes : [];

  const handleRemove = async (id) => {
    if (!id || deletingId) return;
    setDeletingId(id);
    setError("");
    try {
      await deleteDoc(doc(db, "dishes", id));
      if (typeof setIsRemoved === "function") {
        setIsRemoved(true);
      }
    } catch (deleteError) {
      console.error("Failed to remove dish:", deleteError);
      if (isMountedRef.current) {
        setError(
          deleteError.code === "permission-denied"
            ? "Access denied. Only active restaurant staff can remove dishes."
            : "Could not remove this dish. Please try again."
        );
      }
    } finally {
      if (isMountedRef.current) {
        setDeletingId("");
      }
    }
  };

  return (
    <>
      <div className="items-start justify-between sm:flex">
        <div>
          <h4 className="text-gray-800 text-3xl font-bold">Menu</h4>
        </div>
        <button
          type="button"
          onClick={() => {
            if (typeof setIsActive === "function") setIsActive(true);
          }}
          className="cursor-pointer inline-flex items-center justify-center gap-1 py-2 px-3 mt-2 font-medium text-sm text-center text-gray-700 bg-green-100 border-l-4 border-b-4 border-green-500 hover:bg-green-200 active:bg-green-400 duration-150 rounded-xl sm:mt-0"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className="w-6 h-6"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 6v12m6-6H6"
            />
          </svg>
          Add Dish
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-10 text-gray-500">Loading menu...</p>
      ) : safeDishes.length === 0 ? (
        <p className="mt-10 text-gray-600 font-medium">
          No dishes added yet. Click &quot;Add Dish&quot; to create your menu.
        </p>
      ) : (
        <ul className="mt-12 divide-y">
          {safeDishes.map((item, index) => {
            const numericPrice = Number(item.price);
            const formattedPrice = Number.isFinite(numericPrice)
              ? numericPrice.toFixed(2)
              : "0.00";
            const isDeleting = deletingId === item.id;

            return (
              <li
                key={item.id || `dish-${index}`}
                className="py-5 flex items-start justify-between gap-4"
              >
                <div className="flex gap-3 min-w-0">
                  <Image
                    src={getSafeImageSrc(item.image)}
                    alt={item.name || "Dish"}
                    width={80}
                    height={80}
                    unoptimized
                    className="flex-none w-20 h-20 rounded-xl object-cover"
                  />
                  <div className="min-w-0">
                    <span className="block text-lg text-gray-700 font-bold truncate">
                      {item.name || "Untitled dish"}
                    </span>
                    <span className="block text-lg text-gray-600">
                      EGP {formattedPrice}
                    </span>
                    {item.description ? (
                      <span className="block text-sm text-gray-500 mt-1">
                        {item.description}
                      </span>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!item.id || Boolean(deletingId)}
                  onClick={() => handleRemove(item.id)}
                  className="shrink-0 cursor-pointer p-2 text-sm font-semibold text-red-600 bg-red-100 border-l-4 border-b-4 border-red-400 hover:bg-red-200 active:bg-red-400 duration-150 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isDeleting ? "Removing..." : "Remove"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
};

export default MenuItem;