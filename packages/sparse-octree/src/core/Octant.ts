import { Vector3 } from "../math/Vector3.js";
import { Vector3Like } from "../math/Vector3Like.js";
import { DataContainer } from "./DataContainer.js";
import { Node } from "./Node.js";
import { layout } from "./layout.js";

/**
 * An octant that is used by an octree to subdivide 3D space.
 *
 * @param T - The type of the data.
 */

export class Octant<T = unknown> implements Node, DataContainer<T> {

	readonly min: Readonly<Vector3Like>;
	readonly max: Readonly<Vector3Like>;
	data: T | null;

	/**
	 * The midpoint of this octant's bounds.
	 */

	readonly center: Readonly<Vector3Like>;

	/**
	 * @see {@link children}
	 */

	protected _children: (this | null)[] | null;

	/**
	 * Constructs a new octant.
	 *
	 * @param min - The lower bounds.
	 * @param max - The upper bounds.
	 */

	constructor(min?: Vector3Like, max?: Vector3Like) {

		this.min = (min === undefined) ? new Vector3() : Vector3.from(min);
		this.max = (max === undefined) ? new Vector3() : Vector3.from(max);

		this.center = new Vector3();
		this.updateCenter();

		this.data = null;
		this._children = null;

	}

	/**
	 * The child slots in layout order. Null entries represent unallocated children.
	 *
	 * @remarks Leaf nodes have no childen and return `null`.
	 */

	get children(): readonly (this | null)[] | null {

		return this._children;

	}

	getDimensions<V extends Vector3Like>(result: V): V {

		const { min, max } = this;
		result.x = max.x - min.x;
		result.y = max.y - min.y;
		result.z = max.z - min.z;
		return result;

	}

	/**
	 * Updates the bounds and the center.
	 */

	private updateCenter(): void {

		const { min, max } = this;
		(this.center as Vector3).set(
			(min.x + max.x) * 0.5,
			(min.y + max.y) * 0.5,
			(min.z + max.z) * 0.5
		);

	}

	/**
	 * Sets the bounds of the given child based on its layout position.
	 *
	 * @param parent - The parent node.
	 * @param child - The child node to update.
	 * @param index - The layout index of the child node.
	 */

	private updateChildBounds(child: this, index: number): void {

		const { min, max, center } = this;
		const combination = layout[index];
		const childMin = child.min as Vector3Like;
		const childMax = child.max as Vector3Like;

		childMin.x = (combination[0] === 0) ? min.x : center.x;
		childMin.y = (combination[1] === 0) ? min.y : center.y;
		childMin.z = (combination[2] === 0) ? min.z : center.z;

		childMax.x = (combination[0] === 0) ? center.x : max.x;
		childMax.y = (combination[1] === 0) ? center.y : max.y;
		childMax.z = (combination[2] === 0) ? center.z : max.z;

		child.updateCenter();

	}

	/**
	 * Constructs a fresh child node.
	 *
	 * @remarks The default implementation calls this octant's constructor without arguments. Override this method to
	 * apply custom octant initialization logic. The child's bounds and center will be updated immediately afterward.
	 * @return A new child octant.
	 */

	protected createChild(): this {

		const Child = this.constructor as new () => this;
		return new Child();

	}

	/**
	 * Retrieves the child node at the given index. Creates missing nodes on demand.
	 *
	 * @remarks Existing data on this octant stays in place.
	 * @param index - The child's layout index.
	 * @return The child at the requested index.
	 * @throws If the index is outside the layout or is not an integer.
	 */

	getChildAt(index: number): this {

		if(!Number.isInteger(index) || index < 0 || index >= layout.length) {

			throw new RangeError("Child index must be an integer from 0 to 7");

		}

		// Get the current child nodes or create a new list with placeholders.
		const children = this._children ?? layout.map(() => null);
		const existingChild = children[index];

		if(existingChild !== null && existingChild !== undefined) {

			return existingChild;

		}

		const child = this.createChild();
		this.updateChildBounds(child, index);
		children[index] = child;
		this._children ??= children;

		return child;

	}

}
