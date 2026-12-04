function validCoordinate(value, minimum, maximum) {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= minimum &&
    value <= maximum;
}

function getServiceAreaPolygons(serviceableArea) {
  if (!Array.isArray(serviceableArea) || serviceableArea.length === 0) {
    return null;
  }

  const polygons = Array.isArray(serviceableArea[0])
    ? serviceableArea
    : [serviceableArea];
  if (polygons.length > 10) return null;

  const vertexCount = polygons.reduce(
    (total, polygon) => total + (Array.isArray(polygon) ? polygon.length : 0),
    0
  );
  if (vertexCount > 100) return null;

  const valid = polygons.every(
    (polygon) =>
      Array.isArray(polygon) &&
      polygon.length >= 3 &&
      polygon.every(
        (coordinate) =>
          coordinate &&
          validCoordinate(coordinate.latitude, -90, 90) &&
          validCoordinate(coordinate.longitude, -180, 180)
      )
  );
  return valid ? polygons : null;
}

function isPointInPolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const current = polygon[i];
    const previous = polygon[j];
    const crosses = (current.latitude > point.latitude) !==
      (previous.latitude > point.latitude);
    if (
      crosses &&
      point.longitude <
        ((previous.longitude - current.longitude) *
          (point.latitude - current.latitude)) /
          (previous.latitude - current.latitude) +
          current.longitude
    ) {
      inside = !inside;
    }
  }
  return inside;
}

function isPointInServiceArea(point, serviceableArea) {
  const polygons = getServiceAreaPolygons(serviceableArea);
  return polygons
    ? polygons.some((polygon) => isPointInPolygon(point, polygon))
    : false;
}

function getServiceAreaVertexCount(serviceableArea) {
  const polygons = getServiceAreaPolygons(serviceableArea);
  return polygons
    ? polygons.reduce((total, polygon) => total + polygon.length, 0)
    : 0;
}

module.exports = {
  getServiceAreaPolygons,
  getServiceAreaVertexCount,
  isPointInServiceArea,
};
