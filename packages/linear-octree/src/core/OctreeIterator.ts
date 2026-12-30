import { Vector3 } from "sparse-octree";
import { Octant } from "./Octant.js";
import { OctantWrapper } from "./OctantWrapper.js";
import { Octree } from "./Octree.js";

/**
 * An octree iterator.
 *
 * @param T - The type of the octant data.
 */

export class OctreeIterator<T> implements Iterator<OctantWrapper<T>>, Iterable<OctantWrapper<T>> {

	/**
	 * The octree.
	 */

	private octree: Octree<T>;

	/**
	 * The size of the cells in the specified grid.
	 */

	private cellSize: Vector3;

	/**
	 * The depth from the root.
	 */

	private level: number;

	/**
	 * An internal octant grid entry iterator.
	 */

	private iterator!: Iterator<[number, Octant<T>]>;

	/**
	 * An iterator result.
	 */

	private result!: IteratorResult<OctantWrapper<T>>;

	/**
	 * Constructs a new octant iterator.
	 *
	 *
	 * @param octree - An octree.
	 * @param level - The depth from the root. Defaults to the finest depth.
	 */

	constructor(octree: Octree<T>, level = octree.depth) {

		this.octree = octree;
		this.cellSize = new Vector3();
		this.level = level;

		this.reset();

	}

	/**
	 * Resets this iterator.
	 *
	 * @return This iterator.
	 */

	reset(): OctreeIterator<T> {

		const level = this.level;
		const grid = this.octree.getGrid(level);

		this.octree.getCellSize(level, this.cellSize);
		this.iterator = grid.entries();

		this.result = {
			done: false
		} as IteratorResult<OctantWrapper<T>>;

		return this;

	}

	/**
	 * Iterates over the octants.
	 *
	 *
	 * @return The next octant wrapper.
	 */

	next(): IteratorResult<OctantWrapper<T>> {

		const result = this.result;
		const internalResult = this.iterator.next();
		const value = internalResult.value as [number, Octant<T>];

		if(internalResult.done !== true) {

			const octantWrapper = new OctantWrapper<T>();
			const { x, y, z } = this.octree.keyDesign.unpackKey(value[0], octantWrapper.min);
			octantWrapper.setBounds(x, y, z, this.cellSize, this.octree.min);
			octantWrapper.id.set(value[0], this.level);
			octantWrapper.octant = value[1];

			result.value = octantWrapper;

		} else {

			result.value = null;
			result.done = true;

		}

		return result;

	}

	/**
	 * Called when this iterator will no longer be run to completion.
	 *
	 * @param value - An interator result value.
	 * @return A premature completion result.
	 */

	return(value: OctantWrapper<T>): IteratorResult<OctantWrapper<T>> {

		this.result.value = value;
		this.result.done = true;

		return this.result;

	}

	/**
	 * Returns this iterator.
	 *
	 * @return This iterator.
	 */

	[Symbol.iterator](): Iterator<OctantWrapper<T>> {

		return this;

	}

}
