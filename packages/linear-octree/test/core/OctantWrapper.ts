import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Box3, Vector3 } from "three";
import { Octant, OctantWrapper } from "linear-octree";

const box = new Box3(
	new Vector3(-1, -1, -1),
	new Vector3(1, 1, 1)
);

describe("OctantWrapper", () => {

	it("can be instantiated", () => {

		assert.doesNotThrow(() => new OctantWrapper());

	});

	it("can compute its center", () => {

		const octantWrapper = new OctantWrapper(new Octant(), { min: box.min, max: new Vector3(3, 5, 7) });
		const center = { x: 1, y: 2, z: 3 };

		assert.deepEqual({ ...octantWrapper.center }, center);
		assert.deepEqual({ ...octantWrapper.clone().center }, center);

	});

	it("can compute its dimensions", () => {

		const octantWrapper = new OctantWrapper(new Octant(), box);

		assert.ok(
			octantWrapper.getDimensions(new Vector3()).equals(new Vector3(2, 2, 2)),
			"should be able to compute its dimensions"
		);

	});

	it("can check if it contains a point", () => {

		const octantWrapper = new OctantWrapper(new Octant(), box);

		assert.ok(
			octantWrapper.containsPoint(new Vector3(0, 0, 0)),
			"should determine that the point lies inside"
		);

		assert.equal(
			octantWrapper.containsPoint(new Vector3(2, 0, 0)),
			false,
			"should determine that the point lies outside"
		);

	});

});
