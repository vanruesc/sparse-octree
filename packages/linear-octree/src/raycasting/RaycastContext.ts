import type { RayLike } from "sparse-octree";
import type { OctantWrapper } from "../core/OctantWrapper.js";
import type { Octree } from "../core/Octree.js";

/**
 * The inputs and results shared by all steps of a single raycast.
 *
 * @param T - The type of the octant data.
 * @internal
 */

export class RaycastContext<T> {

	/**
	 * The octree being traversed.
	 */

	readonly octree: Octree<T>;

	/**
	 * The original ray, used to test bounds and resolve parallel axes.
	 */

	readonly ray: RayLike;

	/**
	 * The array that collects intersecting octants.
	 */

	readonly result: OctantWrapper<T>[];

	/**
	 * The first depth where traversal bounds match actual bounds on all axes.
	 */

	readonly unstretchedLevel: number;

	/**
	 * Creates a context for a single raycast.
	 *
	 * @param octree - The octree to traverse.
	 * @param ray - The original ray.
	 * @param result - The array to fill with intersecting octants.
	 * @param unstretchedLevel - The first depth where traversal bounds match actual bounds.
	 */

	constructor(octree: Octree<T>, ray: RayLike, result: OctantWrapper<T>[], unstretchedLevel: number) {

		this.octree = octree;
		this.ray = ray;
		this.result = result;
		this.unstretchedLevel = unstretchedLevel;

	}

}
