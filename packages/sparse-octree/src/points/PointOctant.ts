import { layout } from "../core/layout.js";
import { Octant } from "../core/Octant.js";
import { Vector3 } from "../math/Vector3.js";
import { Vector3Like } from "../math/Vector3Like.js";
import { PointData } from "./PointData.js";

const p = /* @__PURE__ */ new Vector3();
const center = /* @__PURE__ */ new Vector3();

/**
 * Selects the first biased half of a parent axis that contains a coordinate.
 *
 * @param value - The coordinate inside the parent bounds.
 * @param mid - The split coordinate.
 * @param bias - The padding applied to each half.
 * @return 0 for the lower half, 1 for the upper half, or -1 if neither contains the coordinate.
 */

function findHalf(value: number, mid: number, bias: number): number {

	if(value <= mid + bias) {

		return 0;

	}

	return value >= mid - bias ? 1 : -1;

}

/**
 * An octant that contains points.
 *
 * @param T - The type of the data.
 */

export class PointOctant<T = unknown> extends Octant<PointData<T>, null> {

	declare children: (PointOctant<T> | null)[] | null;

	/**
	 * Constructs a new point octant.
	 *
	 * @param min - The lower bounds.
	 * @param max - The upper bounds.
	 */

	constructor(min: Vector3Like, max: Vector3Like) {

		super(min, max);

	}

	/**
	 * Subdivides this octant into eight empty child slots.
	 *
	 * @remarks The current child octants will be discarded.
	 * Call {@link redistribute} to move existing points into children.
	 */

	override split(): void {

		this.children = layout.map(() => null);

	}

	/**
	 * Finds the layout index of the octant that contains a point.
	 *
	 * @param point - A point inside this octant's biased bounds.
	 * @param bias - The boundary padding.
	 * @return The layout index of the octant, or -1 if no octant contains the point.
	 * @internal
	 */

	findChildIndex(point: Vector3Like, bias: number): number {

		const mid = this.getCenter(center);
		const x = findHalf(point.x, mid.x, bias);
		const y = findHalf(point.y, mid.y, bias);
		const z = findHalf(point.z, mid.z, bias);

		return (x | y | z) < 0 ? -1 : (x << 2) | (y << 1) | z;

	}

	/**
	 * Returns the child that owns a point in a subdivided octant, allocating it if needed.
	 *
	 * @param point - A point inside this octant's biased bounds.
	 * @param bias - The boundary padding.
	 * @return The containing child, or `null` if this octant is a leaf or no child region contains the point.
	 * @internal
	 */

	getOrCreateChild(point: Vector3Like, bias: number): PointOctant<T> | null {

		const children = this.children;
		const index = this.findChildIndex(point, bias);

		if(children === null || index < 0) {

			return null;

		}

		return children[index] ??= this.createChild(index, this.getCenter(center)) as PointOctant<T>;

	}

	/**
	 * Calculates the squared distance from this octant to the given point.
	 *
	 * @param point - A point.
	 * @return The distance squared.
	 */

	distanceToSquared(point: Vector3Like): number {

		const { min, max } = this;
		const clampedPoint = p.set(
			Math.max(min.x, Math.min(max.x, point.x)),
			Math.max(min.y, Math.min(max.y, point.y)),
			Math.max(min.z, Math.min(max.z, point.z))
		);
		return Vector3.distanceToSquared(clampedPoint, point);

	}

	/**
	 * Calculates the squared distance from the center of this octant to the given point.
	 *
	 * @param point - A point.
	 * @return The distance squared.
	 */

	distanceToCenterSquared(point: Vector3Like): number {

		return Vector3.distanceToSquared(point, this.getCenter(p));

	}

	/**
	 * Checks if the given point lies inside this octant's boundaries.
	 *
	 * This method can also be used to check if this octant intersects a sphere by providing a radius as bias.
	 *
	 * @param point - A point.
	 * @param bias - A padding that extends the boundaries temporarily.
	 * @return Whether the given point lies inside this octant.
	 */

	contains(point: Vector3Like, bias: number): boolean {

		const min = this.min;
		const max = this.max;

		return (
			point.x >= min.x - bias &&
			point.y >= min.y - bias &&
			point.z >= min.z - bias &&
			point.x <= max.x + bias &&
			point.y <= max.y + bias &&
			point.z <= max.z + bias
		);

	}

	/**
	 * Redistributes the points of this octant to its children.
	 *
	 * Has no effect if there are no points or if this octant has no children.
	 *
	 * @param bias - A proximity threshold. Default is `0`.
	 */

	redistribute(bias = 0): void {

		const pointData = this.data;

		if(this.children === null || pointData === null) {

			return;

		}

		const points = pointData.points;
		const data = pointData.data;

		for(let i = 0, il = points.length; i < il; ++i) {

			const point = points[i];
			const child = this.contains(point, bias) ? this.getOrCreateChild(point, bias) : null;

			if(child !== null) {

				const childData = child.data ??= new PointData<T>();
				childData.points.push(point);
				childData.data.push(data[i]);

			}

		}

		this.data = null;

	}

	/**
	 * Deletes all child nodes and collects their points.
	 */

	merge(): void {

		const children = this.children;

		if(children === null) {

			return;

		}

		const pointData = new PointData<T>();

		for(let i = 0, l = children.length; i < l; ++i) {

			const child = children[i];

			if(child === null) {

				continue;

			}

			child.merge();
			const childData = child.data;

			if(childData !== null) {

				pointData.points = pointData.points.concat(childData.points);
				pointData.data = pointData.data.concat(childData.data);

			}

		}

		this.children = null;
		this.data = pointData;

	}

}
