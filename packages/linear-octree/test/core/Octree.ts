import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Box3, Vector3 } from "three";
import { KeyDesign, Octree, OctreeIterator } from "linear-octree";

const bounds = new Box3(
	new Vector3(-1, -1, -1),
	new Vector3(1, 1, 1)
);

const p = new Vector3();
const v = new Vector3();
const keyCoordinates = new Vector3();

describe("Octree", () => {

	it("can be instantiated", () => {

		const keyDesign = new KeyDesign(1, 1, 1);
		assert.doesNotThrow(() => new Octree(bounds, keyDesign));

	});

	it("can return its depth", () => {

		const keyDesign = new KeyDesign(32, 0, 21);
		const octree = new Octree(bounds, keyDesign);
		const levels = 1 + Math.max(keyDesign.x, keyDesign.y, keyDesign.z);
		assert.equal(octree.depth, levels - 1, "should return the tree depth");
		assert.equal(octree.levels, levels, "should return the levels");
		assert.deepEqual(octree.getCellSize(0, new Vector3()), bounds.getSize(new Vector3()));

	});

	it("correctly calculates key coordinates", () => {

		const keyDesign = new KeyDesign(21, 11, 21);
		const octree = new Octree(bounds, keyDesign);

		p.set(1, 1, 1);
		assert.deepEqual(octree.calculateKeyCoordinates(p, 0, keyCoordinates), new Vector3(0, 0, 0));
		assert.deepEqual(octree.calculateKeyCoordinates(p, 1, keyCoordinates), new Vector3(1, 0, 1));
		keyDesign.getMaxKeyCoordinates(v);
		octree.calculateKeyCoordinates(p, octree.depth, keyCoordinates);
		let key = keyDesign.packKey(keyCoordinates.x, keyCoordinates.y, keyCoordinates.z);

		assert.deepEqual(keyCoordinates, v, "should return the max key coordinates");
		assert.equal(key, keyDesign.packKey(v.x, v.y, v.z), "should return the last key");

		p.set(0, 0, 0);
		v.divideScalar(2).round();
		octree.calculateKeyCoordinates(p, octree.depth, keyCoordinates);
		key = keyDesign.packKey(keyCoordinates.x, keyCoordinates.y, keyCoordinates.z);

		assert.deepEqual(keyCoordinates, v, "should return the center (+0.5) key coordinates");
		assert.equal(key, keyDesign.packKey(v.x, v.y, v.z), "should return the center (+0.5) key");

	});

	it("can set and get data", () => {

		const keyDesign = new KeyDesign(2, 2, 2);
		const octree = new Octree(bounds, keyDesign);
		const data = "text";

		p.set(0.5, 0, 0);
		octree.calculateKeyCoordinates(p, octree.depth, keyCoordinates);
		octree.set(keyCoordinates, octree.depth, data);

		assert.equal(octree.get(keyCoordinates, octree.depth), data, "should return the data");

	});

	it("can delete data", () => {

		const keyDesign = new KeyDesign(2, 2, 2);
		const octree = new Octree(bounds, keyDesign);
		const data = "text";

		p.set(0.5, 0, 0);
		octree.calculateKeyCoordinates(p, octree.depth, keyCoordinates);
		octree.set(keyCoordinates, octree.depth, data);
		octree.delete(keyCoordinates);

		assert.notEqual(octree.get(keyCoordinates, octree.depth), data, "should no longer have the data");

	});

	it("can get an octant by point", () => {

		const keyDesign = new KeyDesign(2, 2, 2);
		const octree = new Octree(bounds, keyDesign);
		const data = "text";

		p.set(0, 0, 0);
		octree.calculateKeyCoordinates(p, octree.depth, keyCoordinates);
		octree.set(keyCoordinates, octree.depth, null);

		p.set(1, 0.1, -0.7);
		octree.calculateKeyCoordinates(p, octree.depth, keyCoordinates);
		octree.set(keyCoordinates, octree.depth, data);

		const octant = octree.getOctantByPoint(p);

		assert.equal(octant?.data, data, "should find the right octant");

	});

	it("finds nodes by depth level", () => {

		const keyDesign = new KeyDesign(2, 2, 2);
		const octree = new Octree(bounds, keyDesign);
		octree.set(keyCoordinates.set(0, 0, 0), octree.depth, "first leaf");
		octree.set(keyCoordinates.set(1, 0, 0), octree.depth, "second leaf");

		const rootNodes = octree.findNodesByLevel(0);
		const parentNodes = octree.findNodesByLevel(1);
		const leafNodes = octree.findNodesByLevel(octree.depth);

		assert.equal(rootNodes.length, 1);
		assert.deepEqual({ ...rootNodes[0].min }, { ...bounds.min });
		assert.deepEqual({ ...rootNodes[0].max }, { ...bounds.max });
		assert.deepEqual(rootNodes, Array.from(new OctreeIterator(octree, 0)));
		assert.deepEqual(parentNodes, Array.from(octree.octants(1)));
		assert.equal(leafNodes.length, 2);
		assert.deepEqual(leafNodes, Array.from(octree.octants()));
		assert.deepEqual(Array.from(octree.octants(1), node => node.id.level), [1]);
		assert.deepEqual(Array.from(octree, node => node.id.level), [2, 2]);

	});

	it("stores root data and preserves the root when clearing or changing the key design", () => {

		const keyDesign = new KeyDesign(2);
		const octree = new Octree<string>(bounds, keyDesign);
		const root = octree.root.octant;
		assert.equal(octree.getGrid(0).get(0), root);
		assert.equal(octree.findNodesByLevel(0).length, 1);

		octree.set(0, 0, "root");
		octree.set(0, 1, "parent");
		octree.set(0, 2, "leaf");
		assert.equal(octree.get(0, 0), "root");
		assert.equal(octree.getOctantByPoint(bounds.max, 0), root);
		assert.throws(() => octree.set(1, 0, "invalid"), /out of bounds/);
		assert.throws(() => octree.set(2, 1, "invalid"), /out of bounds/);

		octree.delete(0);
		assert.equal(octree.get(0, 1), "parent");
		octree.set(0, 2, "leaf");
		octree.delete(0, 1);
		assert.equal(octree.get(0, 2), undefined);
		assert.equal(octree.get(0, 0), "root");

		octree.set(0, 2, "leaf");
		octree.delete(0, 0);
		assert.equal(octree.get(0, 2), undefined);
		assert.equal(octree.get(0, 0), null);
		assert.equal(octree.getGrid(0).get(0), root);

		octree.set(0, 2, "old leaf");
		keyDesign.set(0, 0, 0);
		assert.equal(octree.depth, 0);
		assert.deepEqual(Array.from(octree), Array.from(octree.octants(0)));
		octree.set(0, 0, "only octant");
		assert.equal(octree.getOctantByPoint(bounds.max)?.data, "only octant");
		assert.equal(octree.cull({ intersectsBox: () => true })[0].id.level, 0);

	});

});
