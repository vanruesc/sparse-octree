# Octree Helper

An octree wireframe helper for three.js.

```js
import { OctreeHelper } from "octree-helper";

const helper = new OctreeHelper(octree);
scene.add(helper);
```

Call `helper.update()` after the octree changes and `helper.dispose()` to release its geometry and materials.
