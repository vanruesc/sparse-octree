import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Box3, Vector3 } from "three";
import { CubicOctant } from "sparse-octree";

const box = new Box3(
	new Vector3(-1, -1, -1),
	new Vector3(1, 1, 1)
);

describe("CubicOctant", () => {

	it("can be instantiated", () => {

		assert.doesNotThrow(() => new CubicOctant());

	});

	it("can compute its center", () => {

		const octant = new CubicOctant(box.min, 2);

		assert.ok(
			new Vector3().copy(octant.center).equals(new Vector3(0, 0, 0)),
			"should be able to compute its center"
		);

	});

	it("can compute its dimensions", () => {

		const octant = new CubicOctant(box.min, 2);

		assert.ok(
			octant.getDimensions(new Vector3()).equals(new Vector3(2, 2, 2)),
			"should be able to compute its dimensions"
		);

	});

	it("creates and reuses cubic children on demand", () => {

		const octant = new CubicOctant(box.min, 2);

		const child = octant.getChildAt(7);
		assert.deepEqual(octant.children, [null, null, null, null, null, null, null, child]);
		assert.deepEqual({ ...child.min }, { x: 0, y: 0, z: 0 });
		assert.equal(child.size, 1);
		assert.strictEqual(octant.getChildAt(7), child);

	});

	it("allows subclasses to pass constructor arguments to children", () => {

		/**
		 * A cubic octant that shares its label with its descendants.
		 */

		class LabeledOctant extends CubicOctant {

			/**
			 * The label shared by this octant and its children.
			 */

			readonly label: string;

			/**
			 * Constructs a labeled octant.
			 *
			 * @param label - The label.
			 */

			constructor(label: string) {

				super(box.min, 2);
				this.label = label;

			}

			/**
			 * Creates a child with the parent's label.
			 *
			 * @return The labeled child.
			 */

			protected override createChild(): this {

				const Child = this.constructor as new (label: string) => this;
				return new Child(this.label);

			}

		}

		const root = new LabeledOctant("region");
		const child = root.getChildAt(7);
		const grandchild = child.getChildAt(7);

		assert.equal(child.label, "region");
		assert.deepEqual({ ...child.max }, { x: 1, y: 1, z: 1 });
		assert.deepEqual({ ...child.center }, { x: 0.5, y: 0.5, z: 0.5 });
		assert.equal(grandchild.label, "region");
		assert.equal(grandchild.size, 0.5);
		assert.deepEqual({ ...grandchild.center }, { x: 0.75, y: 0.75, z: 0.75 });

	});

});
