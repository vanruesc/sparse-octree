import { Vector3 } from "../math/Vector3.js";
import { Vector3Like } from "../math/Vector3Like.js";
import { DataContainer } from "./DataContainer.js";
import { Node } from "./Node.js";
import { layout } from "./layout.js";

/**
 * A cubic octant.
 *
 * @param T - The type of the data.
 */

export class CubicOctant<T = unknown> implements Node, DataContainer<T> {

	readonly min: Readonly<Vector3Like>;
	data: T | null;

	/**
	 * @see {@link size}
	 */

	private _size: number;

	/**
	 * @see {@link children}
	 */

	protected _children: (this | null)[] | null;

	/**
	 * Constructs a new cubic octant.
	 *
	 * @param min - The lower bounds.
	 * @param size - The size of the octant.
	 */

	constructor(min?: Vector3Like, size = 0) {

		this.min = (min === undefined) ? new Vector3() : Vector3.from(min);
		this._size = size;
		this._children = null;
		this.data = null;

	}

	/**
	 * The child slots in layout order. Null entries represent unallocated children.
	 *
	 * @remarks Leaf nodes have no children and return `null`.
	 */

	get children(): readonly (this | null)[] | null {

		return this._children;

	}

	/**
	 * The size of this octant.
	 */

	get size(): number {

		return this._size;

	}

	/**
	 * The upper bounds of this octant.
	 *
	 * @remarks Accessing this property creates a new vector.
	 */

	get max(): Readonly<Vector3Like> {

		const { min, size } = this;

		return new Vector3(
			min.x + size,
			min.y + size,
			min.z + size
		);

	}

	/**
	 * The midpoint of this octant's bounds.
	 *
	 * @remarks Accessing this property creates a new vector.
	 */

	get center(): Readonly<Vector3Like> {

		const min = this.min;
		const halfSize = this.size * 0.5;

		return new Vector3(
			min.x + halfSize,
			min.y + halfSize,
			min.z + halfSize
		);

	}

	/**
	 * Returns the size of this octant as a vector.
	 *
	 * @param target - A target vector.
	 * @return The size.
	 */

	getDimensions<V extends Vector3Like>(target: V): V {

		const { size } = this;
		target.x = size;
		target.y = size;
		target.z = size;
		return target;

	}

	/**
	 * Sets the bounds of the given child based on its layout position.
	 *
	 * @param child - The child node to update.
	 * @param index - The layout index of the child node.
	 */

	private updateChildBounds(child: this, index: number): void {

		const min = this.min;
		const halfSize = this.size * 0.5;
		const combination = layout[index];
		const childMin = child.min as Vector3Like;

		childMin.x = (combination[0] === 0) ? min.x : min.x + halfSize;
		childMin.y = (combination[1] === 0) ? min.y : min.y + halfSize;
		childMin.z = (combination[2] === 0) ? min.z : min.z + halfSize;
		child._size = halfSize;

	}

	/**
	 * Constructs a fresh child node.
	 *
	 * @remarks The default implementation calls this octant's constructor without arguments. Override this method to
	 * apply custom octant initialization logic. The child's lower bounds and size will be updated immediately afterward.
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
