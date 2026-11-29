import { Box3Like, BoxIntersector, layout, Node, RaycasterLike, Tree, Vector3, Vector3Like } from "sparse-octree";
import { IntermediateOctant } from "./IntermediateOctant.js";
import { KeyDesign } from "./KeyDesign.js";
import { Octant } from "./Octant.js";
import { OctantWrapper } from "./OctantWrapper.js";
import { OctreeIterator } from "./OctreeIterator.js";
import { OctreeRaycaster } from "../raycasting/OctreeRaycaster.js";
import { calculateOffsetIndex } from "../utils/calculateOffsetIndex.js";

const u = /* @__PURE__ */ new Vector3();
const v = /* @__PURE__ */ new Vector3();

/**
 * Recursively deletes octant children.
 *
 * @param octree - An octree.
 * @param octant - The current octant.
 * @param keyX - The X-coordinate of the current octant's key.
 * @param keyY - The Y-coordinate of the current octant's key.
 * @param keyZ - The Z-coordinate of the current octant's key.
 * @param level - The depth of the current octant.
 */

function removeChildren<T>(octree: Octree<T>, octant: IntermediateOctant<T>,
	keyX: number, keyY: number, keyZ: number, level: number): void {

	// The finest grid has no children, and intermediate octants may have an empty child mask.
	if(level === octree.depth || octant.children === 0) {

		return;

	}

	// Descend one level to look up the children.
	++level;

	const grid = octree.getGrid(level);
	const keyDesign = octree.keyDesign;
	const children = octant.children;

	// Translate the key coordinates to the child grid.
	keyX *= 2; keyY *= 2; keyZ *= 2;

	for(let i = 0; i < 8; ++i) {

		// Check if the child exists.
		if((children & (1 << i | 0)) !== 0) {

			const offset = layout[i];
			v.set(keyX + offset[0], keyY + offset[1], keyZ + offset[2]);
			const key = keyDesign.packKey(v.x, v.y, v.z);

			// Get the child octant and remove it from the grid.
			const child = grid.get(key) as IntermediateOctant<T>;
			grid.delete(key);

			removeChildren(octree, child, v.x, v.y, v.z, level);

		}

	}

	octant.children = 0;

}

/**
 * Recursively creates intermediate parent octants from the bottom up.
 *
 * @param octree - An octree.
 * @param keyX - The X-coordinate of the created octant's key.
 * @param keyY - The Y-coordinate of the created octant's key.
 * @param keyZ - The Z-coordinate of the created octant's key.
 * @param level - The depth of the created octant.
 */

function createParents<T>(octree: Octree<T>, keyX: number, keyY: number, keyZ: number, level: number): void {

	// Move up one level and find the child's bit index in its parent.
	const grid = octree.getGrid(--level);
	const i = calculateOffsetIndex(keyX, keyY, keyZ);

	// Translate the key coordinates to the parent grid.
	const x = keyX >>> 1, y = keyY >>> 1, z = keyZ >>> 1;
	const key = octree.keyDesign.packKey(x, y, z);
	const parent = grid.get(key) as IntermediateOctant<T> | undefined;

	if(parent !== undefined) {

		// The parent is already linked into the tree, so only its child mask needs updating.
		parent.children |= 1 << i;

	} else {

		// Record the first child and link the new parent to its own parent.
		const parent = new IntermediateOctant<T>();
		parent.children = 1 << i;
		grid.set(key, parent);
		createParents(octree, x, y, z, level);

	}

}

/**
 * Recursively removes empty parent nodes from the bottom up.
 *
 * @param octree - An octree.
 * @param keyX - The X-coordinate of the deleted octant's key.
 * @param keyY - The Y-coordinate of the deleted octant's key.
 * @param keyZ - The Z-coordinate of the deleted octant's key.
 * @param level - The depth of the deleted octant.
 */

function prune<T>(octree: Octree<T>, keyX: number, keyY: number, keyZ: number, level: number): void {

	// Move up one level and find the deleted child's bit index in its parent.
	const grid = octree.getGrid(--level);
	const i = calculateOffsetIndex(keyX, keyY, keyZ);

	// Translate the key coordinates to the parent grid.
	const x = keyX >>> 1, y = keyY >>> 1, z = keyZ >>> 1;
	const key = octree.keyDesign.packKey(x, y, z);
	const parent = grid.get(key) as IntermediateOctant<T>;

	// Clear the deleted child's bit.
	parent.children &= ~(1 << i);

	// Keep the root and any parent that still has data or children.
	if(level > 0 && parent.children === 0 && parent.data === null) {

		grid.delete(key);
		prune(octree, x, y, z, level);

	}

}

/**
 * Recursively collects octants that lie inside the specified region.
 *
 * @param octree - An octree.
 * @param octant - The current octant.
 * @param keyX - The X-coordinate of the current octant's key.
 * @param keyY - The Y-coordinate of the current octant's key.
 * @param keyZ - The Z-coordinate of the current octant's key.
 * @param level - The depth of the current octant.
 * @param region - A region.
 * @param bounds - Reusable storage for the current node bounds.
 * @param result - A list to be filled with intersecting nodes.
 */

function cull<T>(octree: Octree<T>, octant: IntermediateOctant<T>,
	keyX: number, keyY: number, keyZ: number, level: number,
	region: BoxIntersector, bounds: OctantWrapper<T>, result: OctantWrapper<T>[]): void {

	const cellSize = octree.getCellSize(level, u);
	bounds.setBounds(keyX, keyY, keyZ, cellSize, octree.min);

	if(!region.intersectsBox(bounds)) {

		return;

	}

	const keyDesign = octree.keyDesign;

	if(octant.data !== null) {

		bounds.octant = octant;
		bounds.id.set(keyDesign.packKey(keyX, keyY, keyZ), level);
		result.push(bounds.clone());

	}

	// Stop at the finest grid or when the current branch has no children.
	if(level === octree.depth || octant.children === 0) {

		return;

	}

	// Descend one level to look up the children.
	++level;

	const grid = octree.getGrid(level);
	const children = octant.children;

	// Translate the key coordinates to the child grid.
	keyX *= 2; keyY *= 2; keyZ *= 2;

	for(let i = 0; i < 8; ++i) {

		// Check if the child exists.
		if((children & (1 << i | 0)) !== 0) {

			const offset = layout[i];
			v.set(keyX + offset[0], keyY + offset[1], keyZ + offset[2]);
			const key = keyDesign.packKey(v.x, v.y, v.z);

			const child = grid.get(key) as IntermediateOctant<T>;
			cull(octree, child, v.x, v.y, v.z, level, region, bounds, result);

		}

	}

}

/**
 * An octree that subdivides space for fast spatial searches.
 *
 * This linear implementation offers constant time access to octants at any depth level as well as octant neighbours
 * and parent nodes.
 *
 * Levels count from the root at depth `0` to the finest grid at {@link Octree.depth | depth}.
 *
 * @param T - The type of the octant data.
 */

export class Octree<T> implements Tree, Iterable<OctantWrapper<T>> {

	/**
	 * The cell size at the finest depth.
	 */

	private readonly cellSize: Vector3;

	/**
	 * @see {@link keyDesign}
	 */

	private readonly _keyDesign: KeyDesign;

	/**
	 * The hierarchical octant grids, stored from finest to coarsest.
	 */

	private grids: Map<number, Octant<T>>[];

	/**
	 * The root node of this octree. Its key and level are both `0`.
	 */

	readonly root: OctantWrapper<T>;

	/**
	 * Constructs a new octree.
	 *
	 * Each octant can be uniquely identified by a 3D coordinate and a level. The tree depth is defined by the highest
	 * number of bits in the key design.
	 *
	 * If the bounds of the octree are defined directly, the cell size will depend on the bounds and the key design.
	 * Alternatively, the bounds can be calculated from a desired cell size via {@link KeyDesign.calculateBounds}.
	 *
	 * @param bounds - The bounds of the octree.
	 * @param keyDesign - The bit allotments for the octant coordinates.
	 */

	constructor(bounds: Box3Like, keyDesign = new KeyDesign()) {

		this._keyDesign = keyDesign;
		this._keyDesign.addEventListener("change", () => {

			this.createGrids();
			this.updateCellSize();

		});

		const root = new OctantWrapper<T>(new IntermediateOctant<T>(), bounds);
		Object.freeze(root.min);
		Object.freeze(root.max);
		Object.freeze(root.center);
		Object.freeze(root);
		this.root = root;

		this.grids = [];
		this.createGrids();

		this.cellSize = new Vector3();
		this.updateCellSize();

	}

	get min(): Vector3Like {

		return this.root.min;

	}

	get max(): Vector3Like {

		return this.root.max;

	}

	/**
	 * The midpoint of the root octant's bounds.
	 */

	get center(): Readonly<Vector3Like> {

		return this.root.center;

	}

	/**
	 * The depth of the finest grid, as configured by the key design.
	 */

	get depth(): number {

		return this.grids.length - 1;

	}

	/**
	 * Fetches all nodes of a specific depth level.
	 *
	 * @param level - The depth from the root, where `0` is the root level.
	 * @return The nodes.
	 */

	findNodesByLevel(level: number): Node[] {

		return Array.from(this.octants(level));

	}

	/**
	 * The number of depth levels, including the root level.
	 */

	get levels(): number {

		return this.grids.length;

	}

	/**
	 * The key design.
	 */

	get keyDesign(): KeyDesign {

		return this._keyDesign;

	}

	/**
	 * Creates new grids based on the current key design. Existing grids will be removed.
	 */

	private createGrids(): void {

		const keyDesign = this.keyDesign;
		const levels = 1 + Math.max(keyDesign.x, keyDesign.y, keyDesign.z);

		this.grids = [];

		while(this.grids.length < levels) {

			this.grids.push(new Map<number, Octant<T>>());

		}

		this.resetRoot();

	}

	/**
	 * Clears the root data and child mask and registers the root in its grid.
	 */

	private resetRoot(): void {

		const octant = this.root.octant as IntermediateOctant<T>;
		octant.data = null;
		octant.children = 0;
		this.getGrid(0).set(0, octant);

	}

	/**
	 * Updates the cell size based on the current key design and root dimensions.
	 */

	private updateCellSize(): void {

		const { min, max } = this.root;
		const keyDesign = this.keyDesign;

		this.cellSize.set(
			(max.x - min.x) / keyDesign.rangeX,
			(max.y - min.y) / keyDesign.rangeY,
			(max.z - min.z) / keyDesign.rangeZ
		);

	}

	/**
	 * Returns the size of the cells in the specified grid.
	 *
	 * @throws If the given level is outside the tree's integer depth range.
	 * @param level - The depth from the root.
	 * @param result - A vector to store the result in.
	 * @return The cell size.
	 */

	getCellSize<V extends Vector3Like>(level: number, result: V): V {

		const cellSize = this.cellSize;
		const keyDesign = this.keyDesign;
		const remaining = this.getGridIndex(level);

		result.x = cellSize.x * 2 ** Math.min(remaining, keyDesign.x);
		result.y = cellSize.y * 2 ** Math.min(remaining, keyDesign.y);
		result.z = cellSize.z * 2 ** Math.min(remaining, keyDesign.z);
		return result;

	}

	/**
	 * Converts a depth from the root to an index in the grid array.
	 *
	 * @throws If the given level is outside the tree's integer depth range.
	 * @param level - The depth from the root.
	 * @return The grid index, where `0` is the finest grid.
	 */

	private getGridIndex(level: number): number {

		const depth = this.depth;

		if(!Number.isInteger(level) || level < 0 || level > depth) {

			throw new Error(`Level ${level} is out of bounds [0, ${depth}]`);

		}

		return depth - level;

	}

	/**
	 * Returns the grid at the specified depth.
	 *
	 * @throws If the given level is outside the tree's integer depth range.
	 * @param level - The depth from the root.
	 * @return The requested grid.
	 */

	getGrid(level: number): Map<number, Octant<T>> {

		return this.grids[this.getGridIndex(level)];

	}

	/**
	 * Clears all data and removes the root's descendants.
	 */

	clear(): void {

		for(const grid of this.grids) {

			grid.clear();

		}

		this.resetRoot();

	}

	/**
	 * Checks if the given point lies inside this octree's boundaries.
	 *
	 * @param point - A point.
	 * @return Whether the given point lies inside this octree.
	 */

	containsPoint(point: Vector3Like): boolean {

		return this.root.containsPoint(point);

	}

	/**
	 * Calculates key coordinates based on a given position and level.
	 *
	 * @param position - A position.
	 * @param level - The depth from the root.
	 * @param result - A vector to store the result in.
	 * @return The key coordinates.
	 */

	calculateKeyCoordinates<V extends Vector3Like>(position: Vector3Like, level: number, result: V): V {

		if(!this.containsPoint(position)) {

			throw new Error("Position out of bounds");

		}

		const cellSize = this.getCellSize(level, u);
		const remaining = this.depth - level;

		const { min, keyDesign } = this;
		result.x = Math.min(Math.trunc((position.x - min.x) / cellSize.x), 2 ** Math.max(0, keyDesign.x - remaining) - 1);
		result.y = Math.min(Math.trunc((position.y - min.y) / cellSize.y), 2 ** Math.max(0, keyDesign.y - remaining) - 1);
		result.z = Math.min(Math.trunc((position.z - min.z) / cellSize.z), 2 ** Math.max(0, keyDesign.z - remaining) - 1);
		return result;

	}

	/**
	 * Retrieves an octant of a specific level that contains the given point.
	 *
	 * @param point - A point.
	 * @param level - The depth from the root. Defaults to the finest depth.
	 * @return The octant, or undefined if it doesn't exist.
	 */

	getOctantByPoint(point: Vector3Like, level = this.depth): Octant<T> | undefined {

		const keyDesign = this.keyDesign;
		const grid = this.getGrid(level);
		this.calculateKeyCoordinates(point, level, v);

		return grid.get(keyDesign.packKey(v.x, v.y, v.z));

	}

	/**
	 * Removes a specific octant.
	 *
	 * Descendants and empty intermediate parents are removed as well. Deleting the root clears the tree.
	 *
	 * @param key - A packed key or key coordinates.
	 * @param level - The depth from the root. Defaults to the finest depth.
	 */

	delete(key: number | Vector3Like, level = this.depth): void {

		const keyDesign = this.keyDesign;
		const grid = this.getGrid(level);

		let keyCoordinates: Vector3Like | null = null;

		if(typeof key !== "number") {

			keyCoordinates = key;
			key = keyDesign.packKey(key.x, key.y, key.z);

		}

		if(grid.has(key)) {

			if(level === 0) {

				this.clear();

			} else {

				// Remove the descendants before deleting the octant itself.
				const octant = grid.get(key) as IntermediateOctant<T>;
				const { x, y, z } = keyCoordinates ?? keyDesign.unpackKey(key, v);
				removeChildren(this, octant, x, y, z, level);
				grid.delete(key);

				// Walk back toward the root and prune any newly empty parents.
				prune(this, x, y, z, level);

			}

		}

	}

	/**
	 * Retrieves data from a specific octant.
	 *
	 * @param key - A packed key or key coordinates.
	 * @param level - The depth from the root.
	 * @return The data, or undefined if the octant doesn't exist.
	 */

	get(key: number | Vector3Like, level: number): T | null | undefined {

		const keyDesign = this.keyDesign;
		const grid = this.getGrid(level);

		if(typeof key !== "number") {

			key = keyDesign.packKey(key.x, key.y, key.z);

		}

		return grid.get(key)?.data;

	}

	/**
	 * Adds data to a specific octant.
	 *
	 * Missing intermediate octants will be created automatically.
	 *
	 * @throws If the key is outside the grid at the given depth.
	 * @param key - A packed key or key coordinates.
	 * @param level - The depth from the root.
	 * @param data - The data.
	 */

	set(key: number | Vector3Like, level: number, data: T | null): void {

		const keyDesign = this.keyDesign;
		const grid = this.getGrid(level);

		let keyCoordinates: Vector3Like | null = null;

		if(typeof key !== "number") {

			keyCoordinates = key;
			key = keyDesign.packKey(key.x, key.y, key.z);

		}

		const { x, y, z } = keyCoordinates ?? keyDesign.unpackKey(key, v);
		const remaining = this.depth - level;

		if(!Number.isSafeInteger(key) || key < 0 || key !== keyDesign.packKey(x, y, z) ||
			!Number.isInteger(x) || x < 0 || x >= 2 ** Math.max(0, keyDesign.x - remaining) ||
			!Number.isInteger(y) || y < 0 || y >= 2 ** Math.max(0, keyDesign.y - remaining) ||
			!Number.isInteger(z) || z < 0 || z >= 2 ** Math.max(0, keyDesign.z - remaining)) {

			throw new Error(`Key ${key} is out of bounds at level ${level}`);

		}

		const existing = grid.get(key);

		if(existing !== undefined) {

			existing.data = data;

		} else {

			// Create the octant.
			const octant = (level === this.depth) ? new Octant<T>() : new IntermediateOctant<T>();

			octant.data = data;
			grid.set(key, octant);

			// Recursively create intermediate parent nodes.
			createParents(this, x, y, z, level);

		}

	}

	/**
	 * Recursively collects nodes that intersect with the specified region.
	 *
	 * @param region - A region.
	 * @return The nodes.
	 */

	cull(region: BoxIntersector): OctantWrapper<T>[] {

		const result: OctantWrapper<T>[] = [];
		const octant = this.root.octant as IntermediateOctant<T>;
		cull(this, octant, 0, 0, 0, 0, region, new OctantWrapper<T>(), result);
		return result;

	}

	/**
	 * Finds nodes that intersect with the given ray. The intersecting nodes are sorted by distance, closest first.
	 *
	 * @param raycaster - A raycaster.
	 * @return The intersecting nodes.
	 */

	getIntersectingNodes(raycaster: RaycasterLike): OctantWrapper<T>[] {

		return OctreeRaycaster.intersectOctree(this, raycaster.ray);

	}

	/**
	 * Returns a new octree iterator.
	 *
	 * The octants returned by this iterator are augmented wrappers with explicit positional information.
	 *
	 * @see {@link OctantWrapper}
	 * @param level - The depth from the root. Defaults to the finest depth.
	 * @return An octree iterator.
	 */

	octants(level = this.depth): OctreeIterator<T> {

		return new OctreeIterator(this, level);

	}

	/**
	 * Returns an iterator over all octants at the finest depth.
	 *
	 * @return An iterator.
	 */

	[Symbol.iterator](): Iterator<OctantWrapper<T>> {

		return this.octants();

	}

}
