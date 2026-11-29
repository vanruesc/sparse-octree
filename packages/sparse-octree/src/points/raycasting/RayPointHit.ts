import { RaycasterLike } from "../../math/RaycasterLike.js";
import { Vector3 } from "../../math/Vector3.js";
import { Vector3Like } from "../../math/Vector3Like.js";
import { RayPointIntersection } from "./RayPointIntersection.js";

/**
 * Reusable storage for a point raycast candidate.
 *
 * @internal
 */

export class RayPointHit {

	/**
	 * The closest position on the ray.
	 */

	readonly point: Vector3;

	/**
	 * The distance from the ray origin to the closest position.
	 */

	distance: number;

	/**
	 * The squared distance from the tested point to the ray.
	 */

	distanceToRaySq: number;

	/**
	 * Constructs reusable storage for a point raycast candidate.
	 */

	constructor() {

		this.point = new Vector3();
		this.distance = 0.0;
		this.distanceToRaySq = 0.0;

	}

	/**
	 * Projects a point onto the ray and checks the threshold and distance limits.
	 *
	 * @param raycaster - The raycaster.
	 * @param point - The point to test.
	 * @param thresholdSq - The squared point threshold.
	 * @return Whether the point hits. The stored hit data is valid when this method returns true.
	 */

	testPoint(raycaster: RaycasterLike, point: Vector3Like, thresholdSq: number): boolean {

		const { origin, direction } = raycaster.ray;

		const projection = (
			(point.x - origin.x) * direction.x +
			(point.y - origin.y) * direction.y +
			(point.z - origin.z) * direction.z
		);

		const behind = projection < 0.0;

		const x = behind ? origin.x : origin.x + direction.x * projection;
		const y = behind ? origin.y : origin.y + direction.y * projection;
		const z = behind ? origin.z : origin.z + direction.z * projection;

		const dx = x - point.x;
		const dy = y - point.y;
		const dz = z - point.z;

		const distanceToRaySq = dx * dx + dy * dy + dz * dz;

		if(distanceToRaySq < thresholdSq) {

			const ox = origin.x - x;
			const oy = origin.y - y;
			const oz = origin.z - z;

			const distance = Math.sqrt(ox * ox + oy * oy + oz * oz);

			if(distance >= (raycaster.near ?? 0) && distance <= (raycaster.far ?? Infinity)) {

				this.point.set(x, y, z);
				this.distance = distance;
				this.distanceToRaySq = distanceToRaySq;

				return true;

			}

		}

		return false;

	}

	/**
	 * Creates an intersection from the current hit with its own projected point.
	 *
	 * @remarks Call after a successful {@link testPoint} and before testing another point.
	 * @param data - The tested point's data.
	 * @return The intersection for the current hit.
	 */

	toIntersection<T>(data: T): RayPointIntersection<T> {

		return new RayPointIntersection<T>(this.distance, Math.sqrt(this.distanceToRaySq), this.point, data);

	}

}
