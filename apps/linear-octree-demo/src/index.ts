import {
	Box3,
	FogExp2,
	PerspectiveCamera,
	Scene,
	WebGLRenderer
} from "three";

import { Pane } from "tweakpane";
import { OctreeHelper } from "octree-helper";
import { ControlMode, SpatialControls } from "spatial-controls";
import { calculateVerticalFoV, OctreeRaycaster, FrustumCuller } from "./utils/index.js";
import { KeyDesign, Octree } from "linear-octree";

window.addEventListener("load", () => {

	document.querySelector(".loading")?.classList.add("hidden");

	// Renderer

	const renderer = new WebGLRenderer({
		powerPreference: "high-performance",
		antialias: true,
		stencil: false,
		depth: true
	});

	renderer.debug.checkShaderErrors = (window.location.hostname === "localhost");
	renderer.setPixelRatio(window.devicePixelRatio);

	const container = document.querySelector(".viewport")!;
	container.append(renderer.domElement);

	// Scene

	const scene = new Scene();
	scene.fog = new FogExp2(0x0d0d0d, 0.025);
	renderer.setClearColor(scene.fog.color);

	// Camera & Controls

	const camera = new PerspectiveCamera();
	const { position, quaternion } = camera;
	const controls = new SpatialControls(position, quaternion, renderer.domElement);
	const settings = controls.settings;
	settings.general.mode = ControlMode.THIRD_PERSON;
	settings.zoom.setRange(1e-6, 60);
	settings.rotation.sensitivity = 2.2;
	settings.rotation.damping = 0.05;
	settings.translation.sensitivity = 0.25;
	settings.translation.damping = 0.1;
	settings.zoom.sensitivity = 1;
	settings.zoom.damping = 0.1;
	controls.position.set(5, 2, 3);

	camera.updateMatrixWorld(); // Update for the first raycast operation.

	// Octree

	const maxBits = 4;
	const draftBounds = new Box3();
	draftBounds.min.set(-1, -1, -1);
	draftBounds.max.set(1, 1, 1);

	let octree = new Octree<number>(draftBounds, new KeyDesign(3, 3, 3));
	console.log(octree);

	fillOctree(octree);

	// Octree Helper

	console.time("Creating octree helper");

	const octreeHelper = new OctreeHelper(octree);
	octreeHelper.visible = true;

	console.timeEnd("Creating octree helper");
	console.log(octreeHelper);

	scene.add(octreeHelper);

	// Raycasting

	const octreeRaycaster = new OctreeRaycaster(octree, camera, renderer.domElement);
	scene.add(octreeRaycaster.getMesh());

	// Frustum culling

	const frustumCuller = new FrustumCuller(octree, 2 ** (3 * maxBits));
	scene.add(frustumCuller.getCameraHelper());
	scene.add(frustumCuller.getMesh());

	// Settings

	const pane = new Pane({ container: container.querySelector<HTMLElement>(".tp")! });
	const folder = pane.addFolder({ title: "Settings" });

	octreeRaycaster.registerOptions(folder);
	frustumCuller.registerOptions(folder);

	const params = {
		"level mask": maxBits + 1,
		"bits": {
			"x": octree.keyDesign.x,
			"y": octree.keyDesign.y,
			"z": octree.keyDesign.z
		}
	};

	const axes = ["x", "y", "z"] as const;
	const keyFolder = folder.addFolder({ title: "Key Design", expanded: false });

	for(const axis of axes) {

		keyFolder.addBinding(params.bits, axis, { min: 0, max: maxBits, step: 1 }).on("change", updateKeyDesign);

	}

	const boundsFolder = folder.addFolder({ title: "Bounds", expanded: false });

	for(const edge of ["min", "max"] as const) {

		for(const axis of axes) {

			boundsFolder.addBinding(draftBounds[edge], axis, { label: `${edge} ${axis.toUpperCase()}`, format: String })
				.on("change", updateBoundsButton);

		}

	}

	const recreateButton = boundsFolder.addButton({ title: "Recreate octree" }).on("click", () => {

		const { x, y, z } = params.bits;
		const tree = new Octree<number>(draftBounds, new KeyDesign(x, y, z));
		fillOctree(tree);
		octree = tree;
		octreeHelper.octree = tree;
		applyLevelMask();
		octreeRaycaster.setOctree(tree);
		frustumCuller.setOctree(tree);

	});

	const helperFolder = folder.addFolder({ title: "Octree Helper" });
	helperFolder.addBinding(octreeHelper, "visible");
	helperFolder.addBinding(params, "level mask", { min: 0, max: maxBits + 1, step: 1 }).on("change", applyLevelMask);

	// Resize Handler

	function onResize(): void {

		const width = container.clientWidth, height = container.clientHeight;
		camera.aspect = width / height;
		camera.fov = calculateVerticalFoV(90, Math.max(camera.aspect, 16 / 9));
		camera.updateProjectionMatrix();
		renderer.setSize(width, height);

	}

	window.addEventListener("resize", onResize);
	onResize();

	// Render Loop

	renderer.setAnimationLoop((timestamp) => {

		controls.update(timestamp);
		renderer.render(scene, camera);

	});

	// #region Helpers

	/**
	 * Populates every leaf cell for the demo.
	 *
	 * @param tree - The octree to populate.
	 */

	function fillOctree(tree: Octree<number>): void {

		const keyDesign = tree.keyDesign;
		const depth = tree.depth;
		const box = new Box3();
		keyDesign.getMinKeyCoordinates(box.min);
		keyDesign.getMaxKeyCoordinates(box.max);

		console.time("Filling octree");

		for(const key of keyDesign.keyRange(box.min, box.max)) {

			tree.set(key, depth, Math.random());

		}

		console.timeEnd("Filling octree");

	}

	/**
	 * Shows the selected octree level or all levels when the mask exceeds the last level.
	 */

	function applyLevelMask(): void {

		const mask = params["level mask"];
		const levels = octreeHelper.children.length;

		for(let i = 0, l = levels; i < l; ++i) {

			octreeHelper.children[i].visible = (mask >= levels || mask === i);

		}

	}

	/**
	 * Applies the configured key design, refills the octree, and refreshes the helper.
	 */

	function updateKeyDesign(): void {

		const { x, y, z } = params.bits;
		octree.keyDesign.set(x, y, z);
		fillOctree(octree);
		octreeHelper.update();
		applyLevelMask();

	}

	/**
	 * Enables recreation only when every axis has a finite, positive extent.
	 */

	function updateBoundsButton(): void {

		const valid = axes.every((axis) => {

			const extent = draftBounds.max[axis] - draftBounds.min[axis];
			return Number.isFinite(extent) && extent > 0;

		});

		recreateButton.disabled = !valid;
		recreateButton.title = valid ? "Recreate octree" : "Each min must be below its max";

	}

	// #endregion

});
