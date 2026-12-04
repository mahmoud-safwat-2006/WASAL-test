const assert = require("node:assert/strict");
const test = require("node:test");
const {
  getServiceAreaPolygons,
  getServiceAreaVertexCount,
  isPointInServiceArea,
} = require("../service-area");

const dakahliaMainland = [
  { latitude: 30.5, longitude: 31.2 },
  { latitude: 31.5, longitude: 31.2 },
  { latitude: 31.5, longitude: 32.2 },
  { latitude: 30.5, longitude: 32.2 },
];
const dakahliaLakeArea = [
  { latitude: 31.4, longitude: 31.9 },
  { latitude: 31.5, longitude: 31.9 },
  { latitude: 31.5, longitude: 32.1 },
  { latitude: 31.4, longitude: 32.1 },
];

test("service area supports the existing single-polygon format", () => {
  assert.equal(getServiceAreaPolygons(dakahliaMainland).length, 1);
  assert.equal(
    isPointInServiceArea({ latitude: 31.0, longitude: 31.5 }, dakahliaMainland),
    true
  );
  assert.equal(getServiceAreaVertexCount(dakahliaMainland), 4);
});

test("service area includes points in any configured polygon", () => {
  const serviceableArea = [dakahliaMainland, dakahliaLakeArea];

  assert.equal(
    isPointInServiceArea({ latitude: 31.0, longitude: 31.5 }, serviceableArea),
    true
  );
  assert.equal(
    isPointInServiceArea({ latitude: 31.45, longitude: 32.0 }, serviceableArea),
    true
  );
  assert.equal(
    isPointInServiceArea({ latitude: 30.0, longitude: 31.5 }, serviceableArea),
    false
  );
  assert.equal(getServiceAreaVertexCount(serviceableArea), 8);
});

test("service area rejects invalid and oversized polygon data", () => {
  assert.equal(getServiceAreaPolygons([[{ latitude: 91, longitude: 0 }]]), null);
  assert.equal(
    getServiceAreaPolygons([
      Array.from({ length: 101 }, () => ({ latitude: 0, longitude: 0 })),
    ]),
    null
  );
});
