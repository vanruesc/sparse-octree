import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Box3, Raycaster, Vector3 } from "three";
import { KeyDesign, Octree } from "linear-octree";

const bounds = new Box3(
	new Vector3(-1, -1, -1),
	new Vector3(1, 1, 1)
);

const p = new Vector3();
const keyCoordinates = new Vector3();

describe("OctreeRaycaster", () => {

	it("can find intersecting octants", () => {

		const keyDesign = new KeyDesign(1, 1, 1);
		const octree = new Octree(bounds, keyDesign);
		const raycaster = new Raycaster(
			new Vector3(0.5, 0.5, 2),
			new Vector3(0, 0, -1)
		);

		p.set(0.5, 0.5, 0.5);
		octree.calculateKeyCoordinates(p, octree.depth, keyCoordinates);
		octree.set(keyCoordinates, octree.depth, "test");

		const result = octree.getIntersectingNodes(raycaster);

		assert.equal(result.length, 1, "should return one intersecting octant");
		assert.equal(result[0].id.level, octree.depth);

	});

	it("reports root, intermediate, and leaf depths for anisotropic grids", () => {

		const octree = new Octree<string>(bounds, new KeyDesign(3, 1, 0));
		const raycaster = new Raycaster(new Vector3(0.875, 0.5, 2), new Vector3(0, 0, -1));
		p.set(0.875, 0.5, 0);

		for(let level = 0; level <= octree.depth; ++level) {

			octree.calculateKeyCoordinates(p, level, keyCoordinates);
			octree.set(keyCoordinates, level, String(level));

		}

		const expected = [0, 1, 2, 3].flatMap(level => Array.from(octree.octants(level)));
		assert.deepEqual(octree.getIntersectingNodes(raycaster), expected);
		assert.deepEqual(octree.cull({ intersectsBox: () => true }), expected);

	});

	it("rejects hits outside the actual bounds of an anisotropic octant", {
		todo: "Ray traversal can report hits in stretched bounds"
	}, () => {

		const bounds = new Box3(new Vector3(), new Vector3(1, 1, 1));
		const octree = new Octree<string>(bounds, new KeyDesign(2, 0, 0));
		octree.set(new Vector3(0, 0, 0), 1, "left half");
		octree.set(new Vector3(1, 0, 0), 1, "right half");

		// The ray enters the left half and exits through the top at x = 0.25.
		const raycaster = new Raycaster(new Vector3(-1, -0.25, 0.5), new Vector3(1, 1, 0).normalize());
		const hits = octree.getIntersectingNodes(raycaster);

		assert.deepEqual(hits.map(hit => hit.octant?.data), ["left half"]);

	});

});
