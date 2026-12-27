export const threejsAndWebglSkill = `# Three.js & Real 3D Scenes in HyperFrames (\`three-scene\`)

## 1. When to Use \`three-scene\` Clips

Whenever the user asks for real 3D depth, camera orbits, dollies, rotating geometry, particle fields, wireframe coils, or lit surfaces, create a clip with \`spec.kind = "three-scene"\`.

- Never fake camera orbits with CSS \`perspective()\` — Three.js provides true perspective projection, lighting, and depth occlusion.
- Set \`transparentBackground: true\` (the default) when you want the 3D scene to composite as a layer _over_ a \`<video>\` clip or underneath a \`motion-graphic\` typography overlay (\`zIndex\` controls stacking order).
- Set \`transparentBackground: false\` and provide \`backgroundColor\` (plus optional \`fog\`) when the 3D world is the full-screen environment.

## 2. Declarative 3D Camera & Objects (Fastest & Most Reliable)

You can build sophisticated 3D scenes purely declaratively without writing raw WebGL boilerplate:

- **Camera Orbit**:
  \`\`\`json
  "camera": {
    "fov": 45,
    "orbit": {
      "radius": 5.5,
      "height": 1.6,
      "startAngleDeg": -35,
      "endAngleDeg": 145,
      "target": [0, 0, 0]
    }
  }
  \`\`\`
- **Camera Keyframes** (for push-ins, crane descents, and multi-stop dollies):
  \`\`\`json
  "camera": {
    "fov": 42,
    "keyframes": [
      { "time": 0, "position": [0, 3.5, 9], "lookAt": [0, 0, 0], "ease": "power2.out" },
      { "time": 2.5, "position": [2.2, 1.2, 4.2], "lookAt": [0, 0.2, 0], "ease": "power3.inOut" },
      { "time": 5.0, "position": [-1.5, 0.8, 3.6], "lookAt": [0, 0, 0], "ease": "sine.inOut" }
    ]
  }
  \`\`\`
- **Declarative Geometries**:
  Supported \`geometry\` values: \`"icosahedron"\`, \`"octahedron"\`, \`"torus"\`, \`"torusKnot"\`, \`"sphere"\`, \`"box"\`, \`"cylinder"\`, \`"plane"\`, \`"ring"\`, \`"wireCoil"\`, \`"gridHelper"\`, \`"particles"\`.
  Combine a solid \`"physical"\` core mesh with a slightly larger \`"wireframe"\` shell and \`"particles"\` for a high-craft tech aesthetic.

## 3. Escape Hatch: \`customThreeJs\` (\`setupJs\` + \`poseAtJs\`)

When you need bespoke procedural 3D structures (e.g. a custom DNA helix, bar chart towers, orbital rings, or wave terrain):

- \`setupJs\`: Runs once at scene init. Receives \`(THREE, scene, camera, renderer, objects, random)\`. Store any custom meshes on \`objects.myGroup = group; scene.add(group);\`.
- \`poseAtJs\`: Runs deterministically on every frame seek (\`hf-seek\`). Receives \`(t, progress, THREE, scene, camera, objects, random)\` where \`t\` is clip-local seconds (\`0\` to \`durationSeconds\`) and \`progress\` is \`0..1\`.
- Never use \`requestAnimationFrame\` or \`Math.random()\` inside \`setupJs\` or \`poseAtJs\`.
`
