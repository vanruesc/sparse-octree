import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Box3, Vector3 } from "three";
import { PointData, PointOctant } from "sparse-octree";

const box = new Box3(
	new Vector3(-1, -1, -1),
	new Vector3(1, 1, 1)
);

describe("PointOctant", () => {

	it("can be instantiated", () => {

		assert.doesNotThrow(() => new PointOctant(box.min, box.max));

	});

	it("allocates children when points are redistributed from a leaf", () => {

		const octant = new PointOctant<string>(box.min, box.max);
		const point = new Vector3(0.5, 0.5, 0.5);
		const pointData = new PointData<string>();
		pointData.points.push(point);
		pointData.data.push("point");
		octant.data = pointData;

		assert.equal(octant.children, null);

		octant.redistribute();
		assert.equal(octant.data, null);
		const child = octant.children?.[7];
		assert.deepEqual(octant.children, [null, null, null, null, null, null, null, child]);
		assert.deepEqual(child?.data, pointData);
		assert.deepEqual({ ...child?.center }, { x: 0.5, y: 0.5, z: 0.5 });

	});

	it("correctly computes the distance to a point", () => {

		const octant = new PointOctant(
			new Vector3(-1, -1, -1),
			new Vector3(1, 1, 1)
		);

		const point = new Vector3(1, 2, 3);

		assert.equal(
			octant.distanceToSquared(point),
			point.distanceToSquared(octant.max),
			"should calculate the squared distance"
		);

	});

	it("correctly computes the distance from its center to a point", () => {

		const octant = new PointOctant(
			new Vector3(-1, -1, -1),
			new Vector3(1, 1, 1)
		);

		const point = new Vector3(1, 2, 3);

		assert.equal(
			octant.distanceToCenterSquared(point),
			point.distanceToSquared(octant.center),
			"should calculate the squared distance"
		);

	});

	it("can determine whether a point lies inside it", () => {

		const octant = new PointOctant(
			new Vector3(-1, -1, -1),
			new Vector3(1, 1, 1)
		);

		const point = new Vector3(0, 0, 0);

		assert.equal(octant.contains(point.set(0, 0, 0), 0), true, "should determine that it contains the point");
		assert.equal(octant.contains(point.set(2, 0, 0), 0), false, "should determine that the point lies outside");

	});

});
