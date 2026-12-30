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

}
