const STATUS_BADGE_CLASSES = {
  PENDING: "border border-yellow-400 text-yellow-700 bg-yellow-50",
  ACCEPTED: "border border-blue-400 text-blue-700 bg-blue-50",
  DECLINED: "border border-red-400 text-red-700 bg-red-50",
  PREPARING: "border border-amber-400 text-amber-700 bg-amber-50",
  READY: "border border-orange-400 text-orange-700 bg-orange-50",
  DRIVERACCEPTED: "border border-teal-500 text-teal-700 bg-teal-50",
  DRIVERPICKEDUP: "border border-indigo-500 text-indigo-700 bg-indigo-50",
  COMPLETE: "border border-green-500 text-green-700 bg-green-50",
  CANCELLED: "border border-red-500 text-red-700 bg-red-50",
};

const DATE_FORMAT_OPTIONS = {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
};

const OrderItem = ({ date, id, total, status, lastName, firstName }) => {
  const orderTimeStamp =
    date && typeof date.toDate === "function" ? date.toDate() : null;
  const formattedDate = orderTimeStamp
    ? orderTimeStamp.toLocaleString("en-US", DATE_FORMAT_OPTIONS)
    : "Date unavailable";

  const customerName =
    [firstName, lastName].filter(Boolean).join(" ").trim() || "Customer";
  const numericTotal = Number(total);
  const formattedTotal = Number.isFinite(numericTotal)
    ? numericTotal.toFixed(2)
    : "0.00";
  const badgeClasses =
    STATUS_BADGE_CLASSES[status] ||
    "border border-gray-300 text-gray-700 bg-gray-50";

  return (
    <>
      <td className="pr-6 py-4 text-base whitespace-nowrap">{formattedDate}</td>
      <td className="pr-6 py-4 text-base whitespace-nowrap">{id || "—"}</td>
      <td className="pr-6 py-4 text-base whitespace-nowrap">{customerName}</td>
      <td className="pr-6 py-4 text-base whitespace-nowrap">{formattedTotal}</td>
      <td className="pr-6 py-4 text-base whitespace-nowrap">
        <span
          className={`p-2 rounded-xl font-semibold text-xs border-l-4 border-b-4 ${badgeClasses}`}
        >
          {status || "UNKNOWN"}
        </span>
      </td>
    </>
  );
};

export default OrderItem;