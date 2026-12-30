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
	 * @param origin - The origin of the ray.
	 * @param direction - The unit direction of the ray.
	 * @param point - The point to test.
	 * @param thresholdSq - The squared point threshold.
	 * @param near - The inclusive minimum distance from the ray origin.
	 * @param far - The inclusive maximum distance from the ray origin.
	 * @return Whether the point hits. The stored hit data is valid when this method returns true.
	 */

	testPoint(origin: Vector3Like, direction: Vector3Like, point: Vector3Like, thresholdSq: number,
		near: number, far: number): boolean {

		const { x: ox, y: oy, z: oz } = origin;
		const { x: ux, y: uy, z: uz } = direction;
		const { x: px, y: py, z: pz } = point;
		const projection = (px - ox) * ux + (py - oy) * uy + (pz - oz) * uz;

		let x = ox;
		let y = oy;
		let z = oz;

		// Keep the ray origin for points behind it and let NaN projections fail the threshold check.
		if(!(projection < 0.0)) {

			x += ux * projection;
			y += uy * projection;
			z += uz * projection;

		}

		const dx = x - px;
		const dy = y - py;
		const dz = z - pz;
		const distanceToRaySq = dx * dx + dy * dy + dz * dz;

		if(distanceToRaySq < thresholdSq) {

			const rx = ox - x;
			const ry = oy - y;
			const rz = oz - z;

			const distance = Math.sqrt(rx * rx + ry * ry + rz * rz);

			if(distance >= near && distance <= far) {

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
