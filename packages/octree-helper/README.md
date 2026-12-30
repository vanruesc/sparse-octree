# Octree Helper

[![CI](https://github.com/vanruesc/sparse-octree/actions/workflows/ci.yml/badge.svg)](https://github.com/vanruesc/sparse-octree/actions/workflows/ci.yml)
[![Version](https://badgen.net/npm/v/octree-helper?color=green)](https://www.npmjs.com/package/octree-helper)

An octree wireframe helper for three.js.

```js
import { OctreeHelper } from "octree-helper";

const helper = new OctreeHelper(octree);
scene.add(helper);
```

Call `helper.update()` after the octree changes and `helper.dispose()` to release its geometry and materials.
