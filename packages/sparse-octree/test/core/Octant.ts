import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Box3, Vector3 } from "three";
import { Octant } from "sparse-octree";

const box = new Box3(
	new Vector3(-1, -1, -1),
	new Vector3(1, 1, 1)
);

describe("Octant", () => {

	it("can be instantiated", () => {

		assert.doesNotThrow(() => new Octant());

	});

	it("can compute its center", () => {

		const octant = new Octant(box.min, box.max);

		assert.ok(
			new Vector3().copy(octant.center).equals(new Vector3(0, 0, 0)),
			"should be able to compute its center"
		);

	});

	it("can compute its dimensions", () => {

		const octant = new Octant(box.min, box.max);

		assert.ok(
			octant.getDimensions(new Vector3()).equals(new Vector3(2, 2, 2)),
			"should be able to compute its dimensions"
		);

	});

	it("creates and reuses children on demand", () => {

		const octant = new Octant(box.min, box.max);

		assert.equal(octant.children, null);

		const lower = octant.getChildAt(0);
		assert.deepEqual(octant.children, [lower, null, null, null, null, null, null, null]);
		assert.deepEqual({ ...lower.center }, { x: -0.5, y: -0.5, z: -0.5 });
		assert.deepEqual({ ...octant.getChildAt(7).center }, { x: 0.5, y: 0.5, z: 0.5 });
		assert.strictEqual(octant.getChildAt(0), lower);

	});

	it("rejects invalid child indices before allocating slots", () => {

		const octant = new Octant(box.min, box.max);

		for(const index of [-1, 8, 1.5, NaN]) {

			assert.throws(() => octant.getChildAt(index), RangeError);

		}

		assert.equal(octant.children, null);

	});

	it("initializes child bounds and center for a subclass with a no-argument constructor", () => {

		/**
		 * An octant with preset root bounds.
		 */

		class CustomOctant extends Octant {

			/**
			 * Constructs an octant with its preset bounds.
			 */

			constructor() {

				super(box.min, box.max);

			}

		}

		const octant = new CustomOctant();
		const child = octant.getChildAt(7);

		assert.ok(child instanceof CustomOctant);
		assert.deepEqual({ ...child.min }, { x: 0, y: 0, z: 0 });
		assert.deepEqual({ ...child.max }, { x: 1, y: 1, z: 1 });
		assert.deepEqual({ ...child.center }, { x: 0.5, y: 0.5, z: 0.5 });
		assert.deepEqual({ ...child.getChildAt(7).center }, { x: 0.75, y: 0.75, z: 0.75 });

	});

	it("allows subclasses to pass constructor arguments to children", () => {

		/**
		 * An octant that shares its label with its descendants.
		 */

		class LabeledOctant extends Octant {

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

				super(box.min, box.max);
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

		assert.equal(child.label, "region");
		assert.deepEqual({ ...child.center }, { x: 0.5, y: 0.5, z: 0.5 });
		assert.strictEqual(root.getChildAt(7), child);
		assert.equal(child.getChildAt(0).label, "region");

	});

});
