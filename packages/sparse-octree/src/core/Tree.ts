import { Node } from "./Node.js";

/**
 * A tree data structure.
 */

export interface Tree<T extends Node = Node> extends Node {

	/**
	 * Calculates the depth of this tree.
	 *
	 * @return The depth.
	 */

	getDepth(): number;

	/**
	 * Fetches all nodes of a specific depth level.
	 *
	 * @param level - The depth level, where 0 is the root level.
	 * @return The nodes.
	 */

	findNodesByLevel(level: number): T[];

}
