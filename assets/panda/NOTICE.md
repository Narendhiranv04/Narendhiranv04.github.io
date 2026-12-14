# Franka Panda model

The arm uses the visual geometry and transforms of the [Franka Emika Panda in MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie/tree/main/franka_emika_panda), derived from [franka_description](https://github.com/frankaemika/franka_ros/tree/develop/franka_description). The model is distributed under the [Apache License 2.0](LICENSE.txt).

## Changes for this portfolio

- `structure.json` contains the visual link hierarchy, parent-relative positions and quaternions from `panda.xml`, plus buffer lengths. Physics, collision shapes and actuator settings are omitted.
- `surface.gz` packs the OBJ surfaces by link. Vertices were deduplicated, reindexed and quantized, and materials were mapped to four tones. In JSON order each link has seven signed little-endian 16-bit integers per vertex (position × 60000, normal × 32767, tone index), followed by unsigned little-endian 16-bit triangle indices.
- `panda.webp` is a fallback render using the portfolio's pose, camera and halftone shader. The point cloud is sampled in the browser from the triangles. The views are illustrations, not simulation results.

The renderer uses [Three.js r170](https://github.com/mrdoob/three.js/tree/r170) under its [MIT license](three-LICENSE.txt).
