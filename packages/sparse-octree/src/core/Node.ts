import { Box3Like } from "../math/Box3Like.js";
import { Vector3Like } from "../math/Vector3Like.js";

/**
 * A tree node.
 */

export interface Node extends Box3Like {

	/**
	 * The midpoint of this node's bounds.
	 */

	readonly center: Readonly<Vector3Like>;

	/**
	 * A list of child nodes.
	 *
	 * @remarks Can be omitted or set to `null` if the node has no children.
	 */

	readonly children?: readonly (Node | null)[] | null;

	/**
	 * Calculates the size of this node.
	 *
	 * @param result - A vector to store the result in.
	 * @return A vector that describes the size of this node.
	 */

	getDimensions<T extends Vector3Like>(result: T): T;

}
