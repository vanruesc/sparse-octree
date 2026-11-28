import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Box3, Raycaster, Vector3 } from "three";
import { PointOctree } from "sparse-octree";

const box = new Box3(
	new Vector3(-1, -1, -1),
	new Vector3(1, 1, 1)
);

const data0 = {};
const data1 = {};
const data2 = {};

describe("PointOctree", () => {

	it("can be instantiated", () => {

		assert.doesNotThrow(() => new PointOctree(box.min, box.max));

	});

	it("can add a point", () => {

		const octree = new PointOctree(box.min, box.max, 0.0, 1, 1);

		assert.ok(octree.set(new Vector3(0, 0, 0), data0), "should succeed");
		assert.equal(octree.countPoints(), 1, "should be able to add a point");

	});

	it("overwrites duplicates", () => {

		const octree = new PointOctree(box.min, box.max, 0.0, 1, 1);
		const p1 = new Vector3(0, 0, 0);
		const p2 = new Vector3(1, 0, 0);

		octree.set(p1, data0);
		octree.set(p1, data1);
		octree.set(p2, data0);
		octree.set(p2, data2);

		assert.equal(octree.countPoints(), 2, "should overwrite duplicates");
		assert.equal(octree.get(p1), data1, "should find the correct data");
		assert.equal(octree.get(p2), data2, "should find the correct data");

	});

	it("inserts packed XYZ coordinates into a populated tree", () => {

		const octree = new PointOctree<string>(box.min, box.max, 0.25, 1, 1);
		const boundary = new Vector3(0.25, 0.25, 0.25);
		const outer = new Vector3(1.25, 1.25, 1.25);
		const origin = new Vector3(0, 0, 0);

		const positions = new Float32Array([
			0.25, 0.25, 0.25,
			1.25, 1.25, 1.25,
			0, 0, 0,
			1.5, 0, 0,
			NaN, 0, 0,
			0.25, 0.25, 0.25
		]);

		octree.set(boundary, "old");
		assert.equal(octree.setAll(positions, "new"), 4);
		positions.fill(0);

		assert.equal(octree.countPoints(), 3);
		assert.equal(octree.getDepth(), 1);

		assert.deepEqual(
			octree.children?.map(child => child?.data?.points.length ?? null),
			[2, null, null, null, null, null, null, 1]
		);

		assert.equal(octree.get(boundary), "new");
		assert.equal(octree.get(outer), "new");
		assert.equal(octree.get(new Vector3(1.5, 0, 0)), null);
		assert.equal(octree.remove(origin), "new");
		assert.equal(octree.countPoints(), 2);

	});

	it("accepts complete triples from plain arrays at depth zero", () => {

		const octree = new PointOctree<number>(box.min, box.max, 0, 1, 0);

		assert.equal(octree.setAll([], 1), 0);
		assert.equal(octree.setAll([0, 0, 0, 1, 1, 1, 0, 0], 2), 2);
		assert.equal(octree.countPoints(), 2);
		assert.equal(octree.getDepth(), 0);

	});

	it("can remove a point", () => {

		const octree = new PointOctree(box.min, box.max, 0.0, 1, 1);

		octree.set(new Vector3(0, 0, 0), data0);

		assert.equal(octree.remove(new Vector3(0, 0, 0)), data0, "should return the data of the removed point");
		assert.equal(octree.countPoints(), 0, "should remove a point completely");

	});

	it("can look a point up", () => {

		const octree = new PointOctree(box.min, box.max, 0.0, 1, 1);

		assert.equal(octree.get(new Vector3(0, 0, 0)), null, "should return null if there is no point");

		octree.set(new Vector3(0, 0, 0), data0);

		assert.equal(octree.get(new Vector3(0, 0, 0)), data0, "should find points and return their data");

	});

	it("adds points to intersecting octants", () => {

		const octree = new PointOctree(box.min, box.max, 0.0, 1, 1);

		octree.set(new Vector3(2, 0, 0), data0);

		assert.equal(octree.countPoints(), 0, "should not add if the point lies outside");

	});

	it("splits octants that are at maximum capacity", () => {

		const octree = new PointOctree(box.min, box.max, 0.0, 1, 1);

		octree.set(new Vector3(0, 0, 0), data0);
		octree.set(new Vector3(1, 0, 0), data1);

		assert.equal(octree.getDepth(), 1, "should split octants when necessary");
		assert.equal(octree.countPoints(), 2, "should not lose any points during a split");

	});

	it("skips unallocated child slots when finding ray intersections", () => {

		const octree = new PointOctree(box.min, box.max, 0, 1, 1);
		octree.set(new Vector3(0.75, 0.75, 0.75), data0);
		octree.set(new Vector3(0.75, -0.75, -0.75), data1);
		const raycaster = new Raycaster(new Vector3(-2, -0.75, -0.75), new Vector3(1, 0, 0));

		assert.equal(octree.children?.[0], null);
		assert.deepEqual(octree.getIntersectingNodes(raycaster), [octree.children?.[4]]);

	});

	it("merges octants if possible", () => {

		const octree = new PointOctree(box.min, box.max, 0.0, 1, 2);

		octree.set(new Vector3(0, 0, 0), data0);
		octree.set(new Vector3(1, 0, 0), data1);
		octree.set(new Vector3(0.9, 0, 0), data2);

		octree.remove(new Vector3(1, 0, 0));

		assert.equal(octree.getDepth(), 1, "should merge octants when possible");

	});

	it("preserves descendant points when removal merges an ancestor", () => {

		const octree = new PointOctree<string>(box.min, box.max, 0, 2, 8);
		const points = [-0.8, -0.7, -0.6, 0.8].map(value => new Vector3(value, value, value));
		const data = ["A", "B", "C", "D"];

		for(let i = 0; i < points.length; ++i) {

			octree.set(points[i], data[i]);

		}

		assert.equal(octree.countPoints(), 4);
		assert.equal(octree.remove(points[0]), "A");
		assert.equal(octree.countPoints(), 3);
		assert.equal(octree.get(points[1]), "B");
		assert.equal(octree.get(points[2]), "C");

		// The clustered points still occupy descendants when removing D triggers a root merge.
		assert.ok(octree.getDepth() > 1);
		assert.equal(octree.remove(points[3]), "D");
		assert.equal(octree.countPoints(), 2, "should preserve points below immediate children");
		assert.equal(octree.get(points[1]), "B");
		assert.equal(octree.get(points[2]), "C");
		assert.equal(octree.get(points[0]), null);
		assert.equal(octree.get(points[3]), null);

	});

	it("can move points", () => {

		const octree = new PointOctree(box.min, box.max, 0.0, 1, 2);

		octree.set(new Vector3(0.5, 0.5, 0.5), data0);
		octree.set(new Vector3(-0.5, -0.5, -0.5), data1);

		const result0 = octree.move(new Vector3(0.5, 0.5, 0.5), new Vector3(0.5, 0.6, 0.5));
		const result1 = octree.move(new Vector3(-0.5, -0.5, -0.5), new Vector3(1, -0.5, 1));

		assert.equal(octree.countPoints(), 2, "should correctly relocate points");
		assert.equal(result0, data0, "should return the data of the updated point");
		assert.equal(result1, data1, "should return the data of the updated point");
		assert.equal(octree.get(new Vector3(0.5, 0.6, 0.5)), data0, "should correctly update points");
		assert.equal(octree.get(new Vector3(1, -0.5, 1)), data1, "should correctly update points");

	});

	it("removes points that are moved outside the tree", () => {

		// maxPoints = 1 forces a split, testing removal from a subdivided tree.
		// maxPoints = 8 keeps both points in the root leaf, testing removal without subdivision.
		for(const maxPoints of [1, 8]) {

			const octree = new PointOctree<string>(box.min, box.max, 0, maxPoints, 2);
			const point = new Vector3(-0.5, -0.5, -0.5);
			const other = new Vector3(0.5, 0.5, 0.5);
			const position = new Vector3(2, 0, 0);

			octree.set(point, "A");
			octree.set(other, "B");

			assert.equal(octree.move(point, position), "A");
			assert.equal(octree.countPoints(), 1);
			assert.equal(octree.get(point), null);
			assert.equal(octree.get(position), null);
			assert.equal(octree.get(other), "B");
			assert.equal(octree.move(point, position), null);
			assert.equal(octree.countPoints(), 1);

		}

	});

	it("overwrites an occupied position when moving between branches", () => {

		const octree = new PointOctree<string>(box.min, box.max, 0, 1, 2);
		const point = new Vector3(-0.5, -0.5, -0.5);
		const position = new Vector3(0.5, 0.5, 0.5);

		octree.set(point, "A");
		octree.set(position, "B");
		assert.equal(octree.getDepth(), 1);
		assert.equal(octree.countPoints(), 2);

		assert.equal(octree.move(point, position), "A");
		assert.equal(octree.countPoints(), 1);
		assert.equal(octree.get(point), null);
		assert.equal(octree.get(position), "A");
		assert.equal(octree.remove(position), "A");
		assert.equal(octree.countPoints(), 0);
		assert.equal(octree.get(position), null);

	});

	it("overwrites an occupied position when moving within a leaf", () => {

		const point = new Vector3(-0.5, -0.5, -0.5);
		const position = new Vector3(0.5, 0.5, 0.5);
		const other = new Vector3(0, 0, 0);
		const points = [point, position, other];
		const data = ["A", "B", "C"];

		// Destination last, source last, or an unrelated point last.
		for(const order of [[0, 1], [1, 0], [0, 1, 2]]) {

			const octree = new PointOctree<string>(box.min, box.max);

			for(const index of order) {

				octree.set(points[index], data[index]);

			}

			assert.equal(octree.getDepth(), 0);
			assert.equal(octree.move(point, position), "A");
			assert.equal(octree.countPoints(), order.length - 1);
			assert.equal(octree.get(point), null);
			assert.equal(octree.get(position), "A");
			assert.equal(octree.remove(position), "A");
			assert.equal(octree.countPoints(), order.length - 2);
			assert.equal(octree.get(position), null);

			if(order.length === 3) {

				assert.equal(octree.get(other), "C");

			}

		}

	});

	it("preserves points moved to their current position", () => {

		for(const maxPoints of [1, 8]) {

			for(const clonePosition of [false, true]) {

				const octree = new PointOctree<string>(box.min, box.max, 0, maxPoints, 2);
				const point = new Vector3(-0.5, -0.5, -0.5);
				const other = new Vector3(0.5, 0.5, 0.5);
				const position = clonePosition ? point.clone() : point;

				octree.set(point, "A");
				octree.set(other, "B");

				assert.equal(octree.move(point, position), "A");
				assert.equal(octree.countPoints(), 2);
				assert.equal(octree.get(point), "A");
				assert.equal(octree.get(other), "B");
				assert.equal(octree.remove(point), "A");
				assert.equal(octree.countPoints(), 1);
				assert.equal(octree.get(point), null);
				assert.equal(octree.get(other), "B");

			}

		}

	});

	it("does not insert a point when moving a missing point", () => {

		const octree = new PointOctree<string>(box.min, box.max, 0, 1, 2);
		const point = new Vector3(-0.5, -0.5, -0.5);
		const position = new Vector3(0.5, 0.5, 0.5);

		octree.set(new Vector3(-0.75, -0.75, -0.75), "A");
		octree.set(new Vector3(0.75, -0.75, -0.75), "B");

		assert.equal(octree.move(point, position), null);
		assert.equal(octree.countPoints(), 2);
		assert.equal(octree.get(position), null);
		assert.equal(octree.remove(point), null);

	});

	it("distinguishes null and undefined data from missing points when moving", () => {

		for(const data of [null, undefined]) {

			const octree = new PointOctree<null | undefined>(box.min, box.max, 0, 1, 2);
			const point = new Vector3(0, 0, 0);
			const position = new Vector3(0.75, 0.75, 0.75);

			octree.set(point, data);
			octree.set(new Vector3(0.75, -0.75, -0.75), data);

			assert.equal(octree.move(point, position), data);
			assert.equal(octree.countPoints(), 2);
			assert.equal(octree.get(point), null);
			assert.equal(octree.get(position), data);
			assert.equal(octree.remove(position), data);
			assert.equal(octree.countPoints(), 1);
			assert.equal(octree.get(position), null);

		}

	});

	it("finds the nearest point", () => {

		const octree = new PointOctree(box.min, box.max, 0.0, 1, 2);

		octree.set(new Vector3(0, 0, 0), null);
		octree.set(new Vector3(0.2, 0, 0), data1);
		octree.set(new Vector3(0.3, 0, 0), data0);
		octree.set(new Vector3(-0.75, -0.75, -0.75), data2);
		octree.set(new Vector3(-1, -1, -1), data2);

		let result = octree.findNearestPoint(new Vector3(0.2, 0, 0))?.data;
		assert.equal(result, data1, "should find the nearest point");
		result = octree.findNearestPoint(new Vector3(-0.9, -0.9, -0.9))?.data;
		assert.equal(result, data2, "should find the nearest point");
		result = octree.findNearestPoint(new Vector3(0.2, 0, 0), Infinity, true)?.data;
		assert.equal(result, data0, "should be able to skip itself");

	});

	it("finds the nearest point outside its leaf's bounds in a loose octree", () => {

		const octree = new PointOctree<string>(box.min, box.max, 0.125, 1, 8);
		const point = new Vector3(0.0625, -0.5, -0.5);

		octree.set(point, "A");
		octree.set(new Vector3(0.75, 0.75, 0.75), "B");
		assert.equal(octree.getDepth(), 1);
		assert.equal(octree.get(point), "A");

		// Bias assigns A to the first child, whose upper x bound is zero.
		const result = octree.findNearestPoint(point, 0.01);

		assert.notEqual(result, null, "should search the biased bounds of the leaf");
		assert.deepEqual({ ...result?.point }, { ...point });
		assert.equal(result?.data, "A");
		assert.equal(result?.distance, 0);

	});

	it("finds points inside a radius", () => {

		const octree = new PointOctree(box.min, box.max, 0.0, 1, 2);

		octree.set(new Vector3(0, 0, 0), data0);
		octree.set(new Vector3(0, 0.1, 0.005), data0);
		octree.set(new Vector3(-0.075, -0.1, 0.005), data1);
		octree.set(new Vector3(1, 0, 0), data1);
		octree.set(new Vector3(0.9, 0, 0), data2);
		octree.set(new Vector3(0.9, 0, 0.00125), data2);

		assert.equal(octree.findPoints(new Vector3(0, 0, 0), 0.15).length, 3, "should find points inside a radius");
		assert.equal(octree.findPoints(new Vector3(0, 0, 0), 0.15, true).length, 2, "should be able to skip itself");

	});

	it("finds points outside their leaf's bounds in a loose octree", () => {

		const octree = new PointOctree<string>(box.min, box.max, 0.125, 1, 8);
		const point = new Vector3(0.0625, -0.5, -0.5);

		octree.set(point, "A");
		octree.set(new Vector3(0.75, 0.75, 0.75), "B");
		assert.equal(octree.getDepth(), 1);
		assert.equal(octree.get(point), "A");

		// The radius is smaller than A's displacement beyond its leaf's bounds.
		const result = octree.findPoints(point, 0.01);

		assert.equal(result.length, 1, "should search the biased bounds of the leaf");
		assert.deepEqual({ ...result[0].point }, { ...point });
		assert.equal(result[0].data, "A");
		assert.equal(result[0].distance, 0);

	});

	it("retrieves leaves when octree is small", () => {

		const octree = new PointOctree(box.min, box.max);

		octree.set(new Vector3(0.0, 0, 0), data0);
		octree.set(new Vector3(0.1, 0, 0), data1);
		octree.set(new Vector3(0.2, 0, 0), data2);

		const found = [];

		for(const node of octree.leaves()) {

			if(node.data !== null && node.data.points !== null) {

				found.push(...node.data.points);

			}

		}

		assert.equal(found.length, 3, "should find 3 points");

	});

	it("retrieves leaves when octree is large", () => {

		const octree = new PointOctree(box.min, box.max);

		for(let i = 0; i < 100; i++) {

			octree.set(new Vector3(i / 100, 0, 0), data0);

		}

		const found = [];

		for(const node of octree.leaves()) {

			if(node.data !== null && node.data.points !== null) {

				found.push(...node.data.points);

			}

		}

		assert.equal(found.length, 100, "should find 100 points");

	});

	it("intersects root when octree is small", () => {

		const octree = new PointOctree(box.min, box.max);

		octree.set(new Vector3(0.0, 0, 0), data0);
		octree.set(new Vector3(0.1, 0, 0), data1);
		octree.set(new Vector3(0.2, 0, 0), data2);

		const raycaster = new Raycaster(
			new Vector3(0, 0, 0),
			new Vector3(0, 0, -1)
		);

		raycaster.params.Points.threshold = 0.5;
		const found = octree.raycast(raycaster);

		assert.equal(found.length, 3, "should find 3 points");

	});

	it("raycasts points within the threshold in adjacent octants", () => {

		for(const maxPoints of [8, 1]) {

			const octree = new PointOctree<string>(box.min, box.max, 0, maxPoints, 8);
			octree.set(new Vector3(0.05, -0.5, 0), "A");
			octree.set(new Vector3(0.75, 0.75, 0.75), "B");

			const raycaster = new Raycaster(new Vector3(-0.05, -0.5, 2), new Vector3(0, 0, -1));
			raycaster.params.Points.threshold = 0.2;

			// A remains within the threshold even when subdivision separates it from the ray.
			const result = octree.raycast(raycaster);
			assert.deepEqual(result.map(point => point.data), ["A"]);

		}

	});

	it("raycasts overlapping siblings in both directions across a split", () => {

		const octree = new PointOctree<string>(box.min, box.max, 0, 1, 8);
		octree.set(new Vector3(-0.03, -0.5, 0.25), "left");
		octree.set(new Vector3(0.03, -0.5, 0.25), "right");

		for(const sign of [-1, 1]) {

			// The ray crosses X = 0 at Z = 0.25, within range of both siblings.
			const origin = new Vector3(-0.075 * sign, -0.5, 1.5);
			const direction = new Vector3(0.06 * sign, 0, -1).normalize();
			const raycaster = new Raycaster(origin, direction);
			raycaster.params.Points.threshold = 0.05;

			const expected = sign > 0 ? ["left", "right"] : ["right", "left"];
			assert.deepEqual(octree.raycast(raycaster).map(point => point.data), expected);

		}

	});

	it("raycasts points within the threshold when the ray misses the root bounds", () => {

		const octree = new PointOctree<string>(box.min, box.max);
		octree.set(new Vector3(0.95, -0.5, 0), "A");

		const raycaster = new Raycaster(new Vector3(1.05, -0.5, 2), new Vector3(0, 0, -1));
		raycaster.params.Points.threshold = 0.2;

		const result = octree.raycast(raycaster);
		assert.deepEqual(result.map(point => point.data), ["A"]);

	});

	it("uses the current ray and threshold across repeated raycasts", () => {

		const octree = new PointOctree<string>(box.min, box.max, 0, 1, 8);
		octree.set(new Vector3(0.05, -0.5, 0), "A");
		octree.set(new Vector3(0.75, 0.75, 0.75), "B");

		const raycaster = new Raycaster(new Vector3(-0.05, -0.5, 2), new Vector3(0, 0, -1));
		raycaster.params.Points.threshold = 0.2;
		assert.deepEqual(octree.raycast(raycaster).map(point => point.data), ["A"]);

		raycaster.params.Points.threshold = 0.01;
		assert.deepEqual(octree.raycast(raycaster), []);

		const otherRaycaster = new Raycaster(new Vector3(0.75, 0.75, 2), new Vector3(0, 0, -1));
		otherRaycaster.params.Points.threshold = 0.01;
		assert.deepEqual(octree.raycast(otherRaycaster).map(point => point.data), ["B"]);

	});

	it("raycasts points within biased octant bounds", () => {

		const octree = new PointOctree<string>(box.min, box.max, 0.125, 1, 8);
		const point = new Vector3(0.0625, -0.5, 0);
		octree.set(point, "A");
		octree.set(new Vector3(0.75, 0.75, 0.75), "B");

		const raycaster = new Raycaster(new Vector3(0.0625, -0.5, 2), new Vector3(0, 0, -1));
		raycaster.params.Points.threshold = 0.01;

		const bounds = [...octree].map(node => ({ min: { ...node.min }, max: { ...node.max } }));
		const result = octree.raycast(raycaster);

		assert.deepEqual(result.map(point => point.data), ["A"]);
		assert.equal(octree.get(point), "A");
		assert.deepEqual([...octree].map(node => ({ min: { ...node.min }, max: { ...node.max } })), bounds);

	});

	it("filters raycast candidates by distance to the ray and near and far limits", () => {

		const octree = new PointOctree<string>(box.min, box.max, 0, 1, 8);
		octree.set(new Vector3(0, 0, 0.75), "near");
		octree.set(new Vector3(0, 0, -0.75), "far");
		octree.set(new Vector3(0.15, 0.15, 0), "outside threshold");
		octree.set(new Vector3(0.1, 0, 0), "A");
		octree.set(new Vector3(-0.1, 0, 0.25), "B");

		const raycaster = new Raycaster(new Vector3(0, 0, 3), new Vector3(0, 0, -1), 2.5, 3.5);
		raycaster.params.Points.threshold = 0.2;

		const result = octree.raycast(raycaster);
		assert.deepEqual(result.map(point => point.data), ["B", "A"]);
		assert.deepEqual(result.map(point => point.distance), [2.75, 3]);
		assert.deepEqual(result.map(({ point }) => ({ ...point })), [{ x: 0, y: 0, z: 0.25 }, { x: 0, y: 0, z: 0 }]);
		assert.deepEqual(result.map(point => point.distanceToRay), [0.1, 0.1]);

	});

	it("finds the closest raycast hit and preserves the first hit at equal distance", () => {

		const octree = new PointOctree<string>(box.min, box.max, 0, 1, 8);
		octree.set(new Vector3(0.0625, -0.5, 0.5), "right");
		octree.set(new Vector3(-0.0625, -0.5, 0.5), "left");
		octree.set(new Vector3(-0.0625, -0.5, -0.5), "far");

		const raycaster = new Raycaster(new Vector3(0, -0.5, 2), new Vector3(0, 0, -1));
		raycaster.params.Points.threshold = 0.125;

		const closest = octree.raycastClosest(raycaster);
		assert.equal(closest?.data, "left");
		assert.deepEqual(closest, octree.raycast(raycaster)[0]);

		raycaster.near = 2;
		raycaster.far = 2.5;
		assert.equal(octree.raycastClosest(raycaster)?.data, "far");
		assert.deepEqual({ ...closest?.point }, { x: 0, y: -0.5, z: 0.5 });

		raycaster.far = 2;
		assert.equal(octree.raycastClosest(raycaster), null);

	});

	it("raycasts points directly on a ray along an upper boundary", () => {

		for(const maxPoints of [8, 1]) {

			const octree = new PointOctree<string>(box.min, box.max, 0, maxPoints, 8);
			octree.set(new Vector3(1, 0.5, 0), "A");
			octree.set(new Vector3(-0.75, -0.75, -0.75), "B");

			const raycaster = new Raycaster(new Vector3(1, 0.5, 2), new Vector3(0, 0, -1));
			raycaster.params.Points.threshold = 0.01;

			const result = octree.raycast(raycaster);
			assert.deepEqual(result.map(point => point.data), ["A"]);

		}

	});

	it("moves points at splitting planes into the correct octant", () => {

		const octree = new PointOctree<string>(box.min, box.max, 0, 1, 8);

		octree.set(new Vector3(-0.5, 0.5, 1), "A");
		octree.set(new Vector3(0.5, -1, 0), "B");
		assert.equal(octree.countPoints(), 2);

		octree.move(new Vector3(-0.5, 0.5, 1), new Vector3(-0.5, 0.5, 0)); // z = 0 is a splitting plane
		assert.equal(octree.countPoints(), 2);

		octree.set(new Vector3(-0.5, 0.5, 0), "A2");
		assert.equal(octree.countPoints(), 2);
		assert.deepEqual(octree.findPoints(new Vector3(-0.5, 0.5, 0), 0.01).map(p => p.data), ["A2"]);

		assert.equal(octree.remove(new Vector3(-0.5, 0.5, 0)), "A2");
		assert.equal(octree.get(new Vector3(-0.5, 0.5, 0)), null);

	});

	it("moves points at splitting planes below the root into the correct octant", () => {

		const octree = new PointOctree<string>(box.min, box.max, 0, 1, 8);
		const point = new Vector3(-0.75, -0.25, 0);
		const position = new Vector3(-0.75, -0.25, -0.5);

		octree.set(point, "A");
		octree.set(new Vector3(-0.25, -1, -0.5), "B");
		assert.equal(octree.getDepth(), 2);
		assert.equal(octree.countPoints(), 2);

		// Both positions belong to the same root child; z = -0.5 splits its children.
		assert.equal(octree.move(point, position), "A");
		assert.equal(octree.countPoints(), 2);

		octree.set(position, "A2");
		assert.equal(octree.countPoints(), 2);
		assert.deepEqual(octree.findPoints(position, 0.01).map(p => p.data), ["A2"]);

		assert.equal(octree.remove(position), "A2");
		assert.equal(octree.get(position), null);

	});

	it("moves points in overlapping biased octants into the correct octant", () => {

		const octree = new PointOctree<string>(box.min, box.max, 0.125, 1, 8);
		const point = new Vector3(-0.5, 0.5, 1);
		const position = new Vector3(-0.5, 0.5, 0.0625);

		octree.set(point, "A");
		octree.set(new Vector3(0.5, -1, 0), "B");
		assert.equal(octree.getDepth(), 1);
		assert.equal(octree.countPoints(), 2);

		// The destination lies inside the overlap, away from the z = 0 splitting plane.
		assert.equal(octree.move(point, position), "A");
		assert.equal(octree.countPoints(), 2);

		octree.set(position, "A2");
		assert.equal(octree.countPoints(), 2);
		assert.deepEqual(octree.findPoints(position, 0.125).map(p => p.data), ["A2"]);

		assert.equal(octree.remove(position), "A2");
		assert.equal(octree.get(position), null);

	});

});
