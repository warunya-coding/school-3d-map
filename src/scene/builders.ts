import * as THREE from 'three';
import {
  createDomeCourtTexture,
  createGlowSpriteTexture,
  createMainRoadTexture,
  createRedCrossTexture,
  createSchoolSignTexture,
  createThaiFlagTexture,
} from './textures';

export interface NightLightRegistry {
  windowMaterials: THREE.MeshStandardMaterial[];
  lampBulbMaterials: THREE.MeshStandardMaterial[];
  lampGlowSprites: THREE.Sprite[];
  nightPointLights: { light: THREE.PointLight; maxIntensity: number }[];
  headlightMaterials: THREE.MeshStandardMaterial[];
  taillightMaterials: THREE.MeshStandardMaterial[];
  signMaterial: THREE.MeshStandardMaterial;
}

export interface AnimatedCar {
  group: THREE.Group;
  direction: 1 | -1;
  speed: number;
  laneZ: number;
  limitX: number;
}

export interface BuiltCampusResult {
  root: THREE.Group;
  clickTargets: THREE.Object3D[];
  nightRegistry: NightLightRegistry;
  flagMesh: THREE.Mesh;
  flagBasePositions: Float32Array;
  cars: AnimatedCar[];
  clouds: { group: THREE.Group; speed: number; limitX: number }[];
  stars: THREE.Points;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

/** Helper to create a hipped low-poly roof via extruded/tapered geometry */
function createHippedRoofGeometry(
  width: number,
  depth: number,
  height: number,
  ridgeInset = 2.6
): THREE.BufferGeometry {
  const hw = width / 2;
  const hd = depth / 2;
  const rw = Math.max(0.4, hw - ridgeInset);
  const rd = Math.max(0.4, hd - ridgeInset);

  // If wider along X, ridge runs along X; else ridge runs along Z
  const ridgeAlongX = width >= depth;
  const rX = ridgeAlongX ? rw : 0.15;
  const rZ = ridgeAlongX ? 0.15 : rd;

  const vertices = new Float32Array([
    // Base rectangle (y = 0)
    -hw, 0, -hd, // 0
     hw, 0, -hd, // 1
     hw, 0,  hd, // 2
    -hw, 0,  hd, // 3
    // Top ridge rectangle (y = height)
    -rX, height, -rZ, // 4
     rX, height, -rZ, // 5
     rX, height,  rZ, // 6
    -rX, height,  rZ, // 7
  ]);

  const indices = [
    // Back slope (-Z)
    0, 4, 5, 0, 5, 1,
    // Right slope (+X)
    1, 5, 6, 1, 6, 2,
    // Front slope (+Z)
    2, 6, 7, 2, 7, 3,
    // Left slope (-X)
    3, 7, 4, 3, 4, 0,
    // Top ridge cap
    4, 7, 6, 4, 6, 5,
    // Bottom soffit
    0, 1, 2, 0, 2, 3,
  ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Helper to create curved barrel-vault roof geometry */
function createCurvedRoofGeometry(
  spanWidth: number,
  lengthDepth: number,
  archHeight: number,
  thickness: number,
  segments = 16
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const half = spanWidth / 2;

  // Outer arch
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = -half + t * spanWidth;
    const y = Math.sin(t * Math.PI) * archHeight;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  // Inner arch return
  for (let i = segments; i >= 0; i--) {
    const t = i / segments;
    const x = -half + t * spanWidth;
    const y = Math.sin(t * Math.PI) * archHeight - thickness;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthDepth,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geo.translate(0, 0, -lengthDepth / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildCampusScene(
  anisotropy: number,
  enableShadows: boolean
): BuiltCampusResult {
  const root = new THREE.Group();
  const clickTargets: THREE.Object3D[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const setShadows = (mesh: THREE.Mesh, cast = true, receive = true) => {
    mesh.castShadow = enableShadows && cast;
    mesh.receiveShadow = enableShadows && receive;
    return mesh;
  };

  const registerClickable = (
    locationId: string,
    center: [number, number, number],
    size: [number, number, number]
  ) => {
    const proxy = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(size[0], size[1], size[2])),
      trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    proxy.position.set(center[0], center[1] + size[1] / 2, center[2]);
    proxy.userData.locationId = locationId;
    root.add(proxy);
    clickTargets.push(proxy);
  };

  // Shared Night Light Registry
  const windowMaterials: THREE.MeshStandardMaterial[] = [];
  const lampBulbMaterials: THREE.MeshStandardMaterial[] = [];
  const lampGlowSprites: THREE.Sprite[] = [];
  const nightPointLights: { light: THREE.PointLight; maxIntensity: number }[] = [];
  const headlightMaterials: THREE.MeshStandardMaterial[] = [];
  const taillightMaterials: THREE.MeshStandardMaterial[] = [];

  // Create varied window materials (warm amber, cozy gold, soft daylight white)
  const makeWindowMat = (dayColor: number, nightHex: number) => {
    const m = trackMat(
      new THREE.MeshStandardMaterial({
        color: dayColor,
        roughness: 0.16,
        metalness: 0.25,
        emissive: new THREE.Color(nightHex),
        emissiveIntensity: 0,
      })
    );
    windowMaterials.push(m);
    return m;
  };

  const winWarmA = makeWindowMat(0xbae6fd, 0xfde68a);
  const winWarmB = makeWindowMat(0x93c5fd, 0xfcd34d);
  const winWarmC = makeWindowMat(0xe0f2fe, 0xfef3c7);
  const winGlass = makeWindowMat(0x7dd3fc, 0xfde047);

  // Shared Architectural Materials (contrasting roughness/metalness for cute Low-Poly tactile feel)
  const matCreamWall = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.86, metalness: 0.02 })
  );
  const matIvoryWall = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.84, metalness: 0.02 })
  );
  const matWhiteTrim = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.62, metalness: 0.04 })
  );
  const matPinkWall = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.78, metalness: 0.02 })
  );
  const matPinkSoft = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.76, metalness: 0.02 })
  );
  const matPinkFence = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.65, metalness: 0.05 })
  );
  const matMintWall = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd1fae5, roughness: 0.82, metalness: 0.02 })
  );
  const matCoralRoof = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe85d4a,
      roughness: 0.48,
      metalness: 0.06,
      flatShading: true,
    })
  );
  const matOrangeRoof = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.46,
      metalness: 0.06,
      flatShading: true,
    })
  );
  const matBlueRoof = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.42,
      metalness: 0.14,
      flatShading: true,
    })
  );
  const matSkyRoof = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.4,
      metalness: 0.18,
      flatShading: true,
    })
  );
  const matSilverRoof = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.34,
      metalness: 0.35,
      flatShading: true,
    })
  );
  const matSlateRoof = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.42,
      metalness: 0.25,
      flatShading: true,
    })
  );
  const matMetalPole = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.26, metalness: 0.78 })
  );
  const matDarkMetal = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.72 })
  );
  const matGold = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.82 })
  );
  const matConcrete = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9, metalness: 0.0 })
  );
  const matRoadAsphalt = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92, metalness: 0.02 })
  );
  const matWalkway = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.88, metalness: 0.02 })
  );
  const matWarmBrick = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.85, metalness: 0.02 })
  );

  // Textures
  const texSign = trackTex(createSchoolSignTexture(anisotropy));
  const texCourt = trackTex(createDomeCourtTexture(anisotropy));
  const texFlag = trackTex(createThaiFlagTexture(anisotropy));
  const texMainRoad = trackTex(createMainRoadTexture(anisotropy));
  const texGlow = trackTex(createGlowSpriteTexture());
  const texRedCross = trackTex(createRedCrossTexture(anisotropy));

  const signMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      map: texSign,
      roughness: 0.35,
      metalness: 0.12,
      emissive: new THREE.Color(0xfffbeb),
      emissiveMap: texSign,
      emissiveIntensity: 0.05,
    })
  );

  // =========================================================================
  // 1. EXPANSIVE GROUND, CAMPUS LAWN & ROAD NETWORK
  // =========================================================================
  // Extended surrounding countryside ground (blends into horizon fog)
  const outerGround = setShadows(
    new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(420, 420)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x86c96e, roughness: 0.96, metalness: 0 }))
    ),
    false,
    true
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = 0;
  root.add(outerGround);

  // Elevated bright manicured campus grass pad
  const campusLawn = setShadows(
    new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(88, 0.14, 82)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x77cf63, roughness: 0.92, metalness: 0 }))
    ),
    false,
    true
  );
  campusLawn.position.set(0, 0.02, -1);
  root.add(campusLawn);

  // Main West Highway (ถนนใหญ่ด้านหน้า) along Z = +47
  const mainRoadMat = trackMat(
    new THREE.MeshStandardMaterial({ map: texMainRoad, roughness: 0.88, metalness: 0.02 })
  );
  const mainRoad = setShadows(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(360, 0.12, 10)), mainRoadMat),
    false,
    true
  );
  mainRoad.position.set(0, 0.04, 47);
  root.add(mainRoad);

  // Front sidewalks bordering main road
  const sidewalkGeo = trackGeo(new THREE.BoxGeometry(360, 0.18, 2.2));
  const frontWalkNear = setShadows(new THREE.Mesh(sidewalkGeo, matConcrete), false, true);
  frontWalkNear.position.set(0, 0.06, 41.0);
  root.add(frontWalkNear);
  const frontWalkFar = setShadows(new THREE.Mesh(sidewalkGeo, matConcrete), false, true);
  frontWalkFar.position.set(0, 0.06, 53.0);
  root.add(frontWalkFar);

  // Pedestrian Crosswalk (ทางม้าลาย) in front of the main gate
  const zebraGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.03, 7.6));
  for (let i = -3; i <= 3; i++) {
    const stripe = new THREE.Mesh(zebraGeo, matWhiteTrim);
    stripe.position.set(-14.5 + i * 1.9, 0.115, 47);
    root.add(stripe);
  }

  // Secondary South Road (along X = +50) matching Image 1
  const sideRoad = setShadows(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.5, 0.1, 160)), matRoadAsphalt),
    false,
    true
  );
  sideRoad.position.set(50.5, 0.03, -25);
  root.add(sideRoad);

  // Internal Campus Asphalt Road Loop (y = 0.11 so zero z-fighting with lawn at 0.09)
  const addRoadSegment = (x: number, z: number, w: number, d: number) => {
    const seg = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.08, d)), matRoadAsphalt),
      false,
      true
    );
    seg.position.set(x, 0.1, z);
    root.add(seg);
  };

  // Main entrance driveway spur from Main Road -> Front Boulevard
  addRoadSegment(-14.5, 36.5, 5.6, 11.2);
  // Secondary south entrance spur
  addRoadSegment(17.5, 36.5, 5.2, 11.2);
  // Front campus boulevard
  addRoadSegment(-2.5, 31.0, 45.2, 5.0);
  // North road (front of Buildings 1, 2, 3)
  addRoadSegment(-22.5, 2.5, 5.0, 62.0);
  // South road (front of Library, 4, 5, Gym)
  addRoadSegment(17.5, 2.5, 5.0, 62.0);
  // Back boulevard (between Multipurpose Hall & Building 6)
  addRoadSegment(-2.5, -25.5, 45.2, 5.0);

  // Decorative paved central plaza connecting Dome, Flagpole & Multipurpose Hall
  const centerPlaza = setShadows(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(35.0, 0.06, 11.5)), matWarmBrick),
    false,
    true
  );
  centerPlaza.position.set(-2.5, 0.105, 0.5);
  root.add(centerPlaza);

  // =========================================================================
  // 2. CAMPUS PERIMETER WALL & CUTE PINK-AND-WHITE FRONT FENCE
  // =========================================================================
  const buildPerimeterWalls = () => {
    const wallGroup = new THREE.Group();
    const pillarGeo = trackGeo(new THREE.BoxGeometry(0.65, 2.2, 0.65));
    const finialGeo = trackGeo(new THREE.OctahedronGeometry(0.32, 0));

    // Helper for decorative front fence segments (pink lower wall + white balusters)
    const addFrontFenceSection = (xStart: number, xEnd: number) => {
      const length = xEnd - xStart;
      if (length <= 0.5) return;
      const midX = (xStart + xEnd) / 2;

      const base = setShadows(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length, 1.05, 0.36)), matPinkSoft)
      );
      base.position.set(midX, 0.62, 40.0);
      wallGroup.add(base);

      const cap = setShadows(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length, 0.16, 0.44)), matWhiteTrim)
      );
      cap.position.set(midX, 1.2, 40.0);
      wallGroup.add(cap);

      const topRail = setShadows(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length, 0.12, 0.16)), matPinkFence)
      );
      topRail.position.set(midX, 1.9, 40.0);
      wallGroup.add(topRail);

      const numPillars = Math.max(2, Math.round(length / 4.2) + 1);
      for (let i = 0; i < numPillars; i++) {
        const px = xStart + (i / (numPillars - 1)) * length;
        const pillar = setShadows(new THREE.Mesh(pillarGeo, matWhiteTrim));
        pillar.position.set(px, 1.15, 40.0);
        wallGroup.add(pillar);

        const finial = new THREE.Mesh(finialGeo, matPinkFence);
        finial.position.set(px, 2.45, 40.0);
        wallGroup.add(finial);
      }
    };

    // Front fence broken for Main Gate (-18..-11), School Sign (-5.5..+8.5), South Gate (+14.8..+20.2)
    addFrontFenceSection(-44, -18.2);
    addFrontFenceSection(-10.8, -5.6);
    addFrontFenceSection(8.6, 14.6);
    addFrontFenceSection(20.4, 44);

    // Side & Back perimeter walls (neat cream stucco with white coping)
    const addSolidWall = (x: number, z: number, w: number, d: number) => {
      const wall = setShadows(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 2.1, d)), matIvoryWall)
      );
      wall.position.set(x, 1.05, z);
      wallGroup.add(wall);

      const top = setShadows(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.12, 0.16, d + 0.12)), matWhiteTrim)
      );
      top.position.set(x, 2.15, z);
      wallGroup.add(top);
    };

    addSolidWall(-44, -1, 0.45, 82.4); // North / Left wall
    addSolidWall(44, -1, 0.45, 82.4); // South / Right wall
    addSolidWall(0, -42, 88.4, 0.45); // East / Back wall

    root.add(wallGroup);
  };
  buildPerimeterWalls();

  // =========================================================================
  // 3. FRONT ENTRANCE, SCHOOL SIGN, GUARDHOUSE & BUDDHA SHRINE
  // =========================================================================
  const buildFrontEntranceAndSign = () => {
    const group = new THREE.Group();

    // --- Grand School Sign Wall at X = +1.5, Z = +40.2 ---
    const signBase = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.6, 3.6, 0.85)), matPinkSoft)
    );
    signBase.position.set(1.5, 1.85, 40.15);
    group.add(signBase);

    const signFrame = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.6, 2.8, 0.3)), matGold)
    );
    signFrame.position.set(1.5, 2.1, 40.55);
    group.add(signFrame);

    const signFace = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(13.1, 2.45)),
      signMaterial
    );
    signFace.position.set(1.5, 2.1, 40.72);
    group.add(signFace);

    // Ornate corner pillars flanking the school sign
    for (const dx of [-7.4, 7.4]) {
      const p = setShadows(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 4.3, 1.1)), matWhiteTrim)
      );
      p.position.set(1.5 + dx, 2.15, 40.15);
      group.add(p);
      const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.7, 0.7, 4)), matPinkFence);
      cap.rotation.y = Math.PI / 4;
      cap.position.set(1.5 + dx, 4.65, 40.15);
      group.add(cap);
    }

    // Colorful miniature school & royal flags lined above the sign (like Image 2!)
    const miniFlagColors = [0xfacc15, 0x38bdf8, 0xf472b6, 0xa855f7, 0xef4444, 0xfacc15, 0x38bdf8];
    miniFlagColors.forEach((col, i) => {
      const fx = -3.8 + i * 1.75;
      const pole = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6)),
        matMetalPole
      );
      pole.position.set(fx, 4.7, 40.15);
      group.add(pole);

      const pennant = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.65, 0.42, 0.05)),
        trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }))
      );
      pennant.position.set(fx + 0.34, 5.55, 40.15);
      group.add(pennant);
    });

    // Night spotlight illuminating the school sign
    const signLight = new THREE.PointLight(0xfff1c2, 0, 18, 1.6);
    signLight.position.set(1.5, 3.8, 42.6);
    group.add(signLight);
    nightPointLights.push({ light: signLight, maxIntensity: 6.5 });

    // --- Main Entrance Gate Arch Pillars at X = -14.5, Z = +40.0 ---
    for (const gx of [-18.0, -11.0]) {
      const gatePillar = setShadows(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 4.6, 1.3)), matWhiteTrim)
      );
      gatePillar.position.set(gx, 2.3, 40.0);
      group.add(gatePillar);

      const accentBand = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.4, 0.5, 1.4)),
        matPinkFence
      );
      accentBand.position.set(gx, 3.6, 40.0);
      group.add(accentBand);

      const globeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfef9c3,
          roughness: 0.25,
          emissive: new THREE.Color(0xfde047),
          emissiveIntensity: 0,
        })
      );
      lampBulbMaterials.push(globeMat);
      const globe = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 10, 8)), globeMat);
      globe.position.set(gx, 4.95, 40.0);
      group.add(globe);

      const sprite = new THREE.Sprite(
        trackMat(
          new THREE.SpriteMaterial({
            map: texGlow,
            color: 0xfde047,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        )
      );
      sprite.position.set(gx, 4.95, 40.0);
      sprite.scale.set(4.5, 4.5, 1);
      group.add(sprite);
      lampGlowSprites.push(sprite);
    }

    // Open gate leaves
    for (const side of [-1, 1]) {
      const leaf = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.6, 1.7, 0.14)),
        matDarkMetal
      );
      leaf.position.set(-14.5 + side * 3.1, 1.0, 38.6);
      leaf.rotation.y = side * (Math.PI / 2 - 0.18);
      group.add(leaf);
    }

    root.add(group);
    registerClickable('gate', [-6, 0, 40.2], [26, 6, 4]);
  };
  buildFrontEntranceAndSign();

  // --- Guardhouse (ป้อมยาม) ---
  const buildGuardhouse = () => {
    const g = new THREE.Group();
    g.position.set(-21.5, 0.08, 36.8);

    const plinth = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.5, 0.3, 3.5)), matConcrete)
    );
    plinth.position.y = 0.15;
    g.add(plinth);

    const body = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.9, 2.5, 2.9)), matCreamWall)
    );
    body.position.y = 1.55;
    g.add(body);

    const winBand = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.0, 1.05, 3.0)),
      winWarmA
    );
    winBand.position.y = 1.95;
    g.add(winBand);

    const roof = setShadows(
      new THREE.Mesh(trackGeo(createHippedRoofGeometry(4.1, 4.1, 1.45, 1.4)), matCoralRoof)
    );
    roof.position.y = 2.8;
    g.add(roof);

    // Cute red-white striped barrier arm extending toward road
    const barPost = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.4, 1.1, 0.4)),
      matOrangeRoof
    );
    barPost.position.set(2.3, 0.55, 0.8);
    g.add(barPost);

    const arm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.4, 0.14, 0.14)),
      matWhiteTrim
    );
    arm.position.set(3.8, 1.0, 0.8);
    arm.rotation.z = 0.22;
    g.add(arm);

    root.add(g);
    registerClickable('guardhouse', [-21.5, 0, 36.8], [4.5, 4.8, 4.5]);
  };
  buildGuardhouse();

  // --- Buddha Shrine Pavilion (หอพระพุทธรูป) ---
  const buildBuddhaShrine = () => {
    const g = new THREE.Group();
    g.position.set(-7.5, 0.08, 36.0);

    // Stepped white marble base
    const step1 = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.35, 4.2)), matWhiteTrim)
    );
    step1.position.y = 0.175;
    g.add(step1);

    const step2 = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.3, 0.45, 3.3)), matIvoryWall)
    );
    step2.position.y = 0.575;
    g.add(step2);

    // 4 Pavilion columns
    for (const cx of [-1.2, 1.2]) {
      for (const cz of [-1.2, 1.2]) {
        const col = setShadows(
          new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 2.5, 8)), matWhiteTrim)
        );
        col.position.set(cx, 2.0, cz);
        g.add(col);
      }
    }

    // Golden Buddha statue inside (lotus pedestal + body + head + ushnisha)
    const pedestal = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.65, 0.82, 0.45, 10)),
      matGold
    );
    pedestal.position.y = 1.05;
    g.add(pedestal);

    const torso = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.55, 1.05, 8)),
      matGold
    );
    torso.position.y = 1.75;
    g.add(torso);

    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 10, 8)), matGold);
    head.position.y = 2.38;
    g.add(head);

    const flame = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.09, 0.32, 6)), matGold);
    flame.position.y = 2.75;
    g.add(flame);

    // Double-tiered Thai pitched red-gold roof
    const lowerRoof = setShadows(
      new THREE.Mesh(trackGeo(createHippedRoofGeometry(4.3, 4.3, 1.2, 1.3)), matCoralRoof)
    );
    lowerRoof.position.y = 3.15;
    g.add(lowerRoof);

    const upperRoof = setShadows(
      new THREE.Mesh(trackGeo(createHippedRoofGeometry(2.8, 2.8, 1.1, 1.0)), matOrangeRoof)
    );
    upperRoof.position.y = 4.15;
    g.add(upperRoof);

    const spire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.22, 0.9, 6)), matGold);
    spire.position.y = 5.55;
    g.add(spire);

    const shrineLight = new THREE.PointLight(0xfde68a, 0, 11, 1.7);
    shrineLight.position.set(0, 2.6, 0.6);
    g.add(shrineLight);
    nightPointLights.push({ light: shrineLight, maxIntensity: 4.0 });

    root.add(g);
    registerClickable('shrine', [-7.5, 0, 36.0], [4.6, 6.2, 4.6]);
  };
  buildBuddhaShrine();

  // =========================================================================
  // 4. CLASSIC 2-STORY THAI SCHOOL BUILDING BUILDER (อาคาร 1, 2, 3, 4, 5)
  // =========================================================================
  const buildClassicSchoolBuilding = (opts: {
    id: string;
    x: number;
    z: number;
    length: number;
    depth: number;
    facingDir: 1 | -1; // +1 faces +X (for Left Zone 1-3), -1 faces -X (for Right Zone 4-5)
    roofMat?: THREE.Material;
    wallMat?: THREE.Material;
  }) => {
    const {
      id,
      x,
      z,
      length,
      depth,
      facingDir,
      roofMat = matCoralRoof,
      wallMat = matCreamWall,
    } = opts;
    const g = new THREE.Group();
    g.position.set(x, 0.08, z);

    const h = 6.2; // 2 floors
    // Ground plinth & stairs
    const plinth = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(depth + 0.8, 0.4, length + 0.8)), matConcrete)
    );
    plinth.position.y = 0.2;
    g.add(plinth);

    // Main recessed classroom volume
    const bodyDepth = depth - 1.5;
    const body = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bodyDepth, h, length - 0.4)), wallMat)
    );
    body.position.set(-facingDir * 0.75, 0.4 + h / 2, 0);
    g.add(body);

    // 2nd floor open corridor slab & overhang
    const floorBand = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(depth, 0.34, length)), matWhiteTrim)
    );
    floorBand.position.set(0, 3.45, 0);
    g.add(floorBand);

    const eaveBand = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(depth + 0.6, 0.32, length + 0.6)), matWhiteTrim)
    );
    eaveBand.position.set(0, 0.4 + h, 0);
    g.add(eaveBand);

    // 2nd-floor balcony railing on front corridor
    const rail = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.95, length - 0.3)), matWhiteTrim)
    );
    rail.position.set(facingDir * (depth / 2 - 0.14), 4.05, 0);
    g.add(rail);

    // Front corridor columns
    const numCols = Math.max(5, Math.round(length / 3.0) + 1);
    const colGeo = trackGeo(new THREE.BoxGeometry(0.32, h, 0.32));
    for (let i = 0; i < numCols; i++) {
      const cz = -length / 2 + 0.4 + (i / (numCols - 1)) * (length - 0.8);
      const col = setShadows(new THREE.Mesh(colGeo, matWhiteTrim));
      col.position.set(facingDir * (depth / 2 - 0.2), 0.4 + h / 2, cz);
      g.add(col);
    }

    // Center entrance steps & small porch canopy
    const steps = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 0.45, 3.4)), matWalkway)
    );
    steps.position.set(facingDir * (depth / 2 + 0.65), 0.225, 0);
    g.add(steps);

    // Multi-pane Classroom Windows (front & back, both floors) that glow warmly at night!
    const numWin = Math.floor(length / 2.2);
    const winGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.25, 1.35));
    const winPool = [winWarmA, winWarmB, winWarmC];
    for (let floor = 0; floor < 2; floor++) {
      const wy = floor === 0 ? 1.95 : 4.95;
      for (let i = 0; i < numWin; i++) {
        const wz = -(numWin - 1) * 1.05 + i * 2.1;
        const wMat = winPool[(i + floor) % winPool.length];

        // Front corridor wall window
        const wf = new THREE.Mesh(winGeo, wMat);
        wf.position.set(facingDir * (bodyDepth / 2 - 0.72), wy, wz);
        g.add(wf);

        // Rear exterior wall window
        const wb = new THREE.Mesh(winGeo, wMat);
        wb.position.set(-facingDir * (bodyDepth / 2 + 0.76), wy, wz);
        g.add(wb);
      }
    }

    // Vibrant Hipped Roof with overhanging eaves
    const roof = setShadows(
      new THREE.Mesh(
        trackGeo(createHippedRoofGeometry(depth + 1.8, length + 1.8, 2.5, 2.5)),
        roofMat
      )
    );
    roof.position.y = 0.52 + h;
    g.add(roof);

    // Cute white ridge cap accent
    const ridge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.24, Math.max(2, length - 3.2))),
      matWhiteTrim
    );
    ridge.position.y = 0.52 + h + 2.55;
    g.add(ridge);

    root.add(g);
    registerClickable(id, [x, 0, z], [depth + 1.4, h + 3.2, length + 1.4]);
  };

  // Left Zone (North): อาคาร 1, 2, 3
  buildClassicSchoolBuilding({ id: 'building-1', x: -33, z: 21, length: 16, depth: 8.2, facingDir: 1 });
  buildClassicSchoolBuilding({ id: 'building-2', x: -33, z: -1, length: 16, depth: 8.2, facingDir: 1 });
  buildClassicSchoolBuilding({ id: 'building-3', x: -33, z: -23, length: 16, depth: 8.2, facingDir: 1 });

  // Right Zone (South): อาคาร 4, 5
  buildClassicSchoolBuilding({ id: 'building-4', x: 31.5, z: 8, length: 14.5, depth: 8.2, facingDir: -1 });
  buildClassicSchoolBuilding({ id: 'building-5', x: 31.5, z: -10, length: 14.5, depth: 8.2, facingDir: -1 });

  // =========================================================================
  // 5. อาคาร 6 สีชมพู หลังคาสีฟ้า (SIGNATURE 3-STORY BUILDING AT BACK-CENTER)
  // =========================================================================
  const buildBuilding6PinkBlue = () => {
    const g = new THREE.Group();
    const x = -2.5;
    const z = -34.5;
    const length = 33.5; // runs along X
    const depth = 8.4; // runs along Z
    const floors = 3;
    const floorH = 3.0;
    const totalH = floors * floorH; // 9.0

    g.position.set(x, 0.08, z);

    // Plinth
    const plinth = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length + 0.9, 0.45, depth + 0.9)), matConcrete)
    );
    plinth.position.y = 0.225;
    g.add(plinth);

    // Main pastel pink 3-story structure
    const bodyDepth = depth - 1.5;
    const body = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length - 0.4, totalH, bodyDepth)), matPinkWall)
    );
    body.position.set(0, 0.45 + totalH / 2, -0.75);
    g.add(body);

    // Soft pink decorative center vertical facade feature
    const centerPortico = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, totalH + 0.4, depth + 0.5)), matPinkSoft)
    );
    centerPortico.position.set(0, 0.45 + totalH / 2, 0.15);
    g.add(centerPortico);

    // Floor slabs & crisp white railings across all 3 floors (facing +Z into campus)
    for (let f = 1; f <= floors; f++) {
      const sy = 0.45 + f * floorH;
      const slab = setShadows(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length + 0.3, 0.32, depth + 0.2)), matWhiteTrim)
      );
      slab.position.set(0, sy, 0);
      g.add(slab);

      if (f < floors) {
        const rail = setShadows(
          new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length - 0.4, 0.9, 0.18)), matWhiteTrim)
        );
        rail.position.set(0, sy + 0.55, depth / 2 - 0.15);
        g.add(rail);
      }
    }

    // Tall corridor columns
    const numCols = 11;
    const colGeo = trackGeo(new THREE.BoxGeometry(0.36, totalH, 0.36));
    for (let i = 0; i < numCols; i++) {
      const cx = -length / 2 + 0.5 + (i / (numCols - 1)) * (length - 1.0);
      const col = setShadows(new THREE.Mesh(colGeo, matWhiteTrim));
      col.position.set(cx, 0.45 + totalH / 2, depth / 2 - 0.2);
      g.add(col);
    }

    // Blue-trimmed glowing windows on all 3 floors (front & back)
    const winGeo = trackGeo(new THREE.BoxGeometry(1.55, 1.35, 0.16));
    const winPool = [winWarmA, winWarmC, winWarmB];
    const numWin = 12;
    for (let f = 0; f < floors; f++) {
      const wy = 0.45 + f * floorH + 1.55;
      for (let i = 0; i < numWin; i++) {
        const wx = -(numWin - 1) * 1.28 + i * 2.56;
        if (Math.abs(wx) < 2.2) continue; // keep center portico clean
        const wm = winPool[(i + f) % winPool.length];
        const wf = new THREE.Mesh(winGeo, wm);
        wf.position.set(wx, wy, bodyDepth / 2 - 0.72);
        g.add(wf);

        const wb = new THREE.Mesh(winGeo, wm);
        wb.position.set(wx, wy, -bodyDepth / 2 - 0.78);
        g.add(wb);
      }
      // Center portico tall glass window
      const cw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 1.7, 0.18)), winGlass);
      cw.position.set(0, wy, depth / 2 + 0.42);
      g.add(cw);
    }

    // Grand entrance steps at center front
    const steps = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.48, 1.6)), matWalkway)
    );
    steps.position.set(0, 0.24, depth / 2 + 0.9);
    g.add(steps);

    // Vibrant SKY / COBALT BLUE Hipped Roof (อาคาร 6 สีชมพูหลังคาสีฟ้า!)
    const roof = setShadows(
      new THREE.Mesh(
        trackGeo(createHippedRoofGeometry(length + 2.2, depth + 2.2, 3.0, 3.0)),
        matBlueRoof
      )
    );
    roof.position.y = 0.56 + totalH;
    g.add(roof);

    // Center gable dormer accent in bright sky blue
    const gableRoof = setShadows(
      new THREE.Mesh(trackGeo(createHippedRoofGeometry(6.8, 3.8, 2.2, 1.4)), matSkyRoof)
    );
    gableRoof.position.set(0, 0.56 + totalH, depth / 2 - 0.5);
    g.add(gableRoof);

    // Bright sky-blue ridge cap
    const ridge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(length - 3.8, 0.28, 0.42)),
      matSkyRoof
    );
    ridge.position.y = 0.56 + totalH + 3.04;
    g.add(ridge);

    root.add(g);
    registerClickable('building-6', [x, 0, z], [length + 2, totalH + 4, depth + 2]);
  };
  buildBuilding6PinkBlue();

  // =========================================================================
  // 6. CENTER DOME (โดมเอนกประสงค์) — ICONIC CURVED ROOF + BASKETBALL COURT
  // =========================================================================
  const buildDome = () => {
    const g = new THREE.Group();
    const x = -2.5;
    const z = 16.5;
    const spanX = 21.5;
    const depthZ = 17.5;
    const eaveH = 5.4;
    const archH = 4.6;

    g.position.set(x, 0.08, z);

    // Concrete raised floor slab
    const slab = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(spanX + 1.0, 0.36, depthZ + 1.0)), matConcrete),
      false,
      true
    );
    slab.position.y = 0.18;
    g.add(slab);

    // Painted multi-sport basketball court on top (offset +0.02 to prevent z-fighting)
    const courtMat = trackMat(
      new THREE.MeshStandardMaterial({ map: texCourt, roughness: 0.72, metalness: 0.04 })
    );
    const court = setShadows(
      new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(spanX - 0.8, depthZ - 1.0)), courtMat),
      false,
      true
    );
    court.rotation.x = -Math.PI / 2;
    court.position.y = 0.38;
    g.add(court);

    // Cute Basketball Hoops at left (-X) and right (+X) ends
    for (const side of [-1, 1]) {
      const hoopPost = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 3.2, 8)),
        matBlueRoof
      );
      hoopPost.position.set(side * (spanX / 2 - 1.5), 1.9, 0);
      g.add(hoopPost);

      const board = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.12, 1.1, 1.7)),
        matWhiteTrim
      );
      board.position.set(side * (spanX / 2 - 2.0), 3.2, 0);
      g.add(board);

      const rim = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.32, 0.05, 6, 12)),
        matOrangeRoof
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.set(side * (spanX / 2 - 2.4), 2.95, 0);
      g.add(rim);
    }

    // Sturdy Steel Support Columns along Left and Right edges
    const colGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.32, eaveH, 8));
    const numCols = 5;
    for (const side of [-1, 1]) {
      for (let i = 0; i < numCols; i++) {
        const cz = -depthZ / 2 + 0.9 + (i / (numCols - 1)) * (depthZ - 1.8);
        const col = setShadows(new THREE.Mesh(colGeo, matWhiteTrim));
        col.position.set(side * (spanX / 2 - 0.35), 0.36 + eaveH / 2, cz);
        g.add(col);
      }
      // Longitudinal truss beam
      const beam = setShadows(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.55, depthZ)), matBlueRoof)
      );
      beam.position.set(side * (spanX / 2 - 0.35), eaveH + 0.25, 0);
      g.add(beam);
    }

    // Iconic Bright Silver-White Curved Barrel-Vault Dome Roof
    const domeGeo = trackGeo(createCurvedRoofGeometry(spanX + 1.6, depthZ + 1.2, archH, 0.38, 18));
    const domeRoof = setShadows(new THREE.Mesh(domeGeo, matSilverRoof));
    domeRoof.position.y = eaveH + 0.32;
    g.add(domeRoof);

    // Signature Blue Raised Central Skylight Strip along top of Dome (like Image 2!)
    const skylightGeo = trackGeo(createCurvedRoofGeometry(4.4, depthZ + 1.4, 0.85, 0.25, 10));
    const skylight = setShadows(new THREE.Mesh(skylightGeo, matBlueRoof));
    skylight.position.y = eaveH + archH + 0.1;
    g.add(skylight);

    // Decorative front/back royal blue fascia sign strip under the arch
    for (const fz of [depthZ / 2 + 0.4, -depthZ / 2 - 0.4]) {
      const banner = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(7.2, 0.95, 0.2)),
        matBlueRoof
      );
      banner.position.set(0, eaveH + 0.8, fz);
      g.add(banner);
    }

    // Hanging overhead court floodlights that glow warmly at night!
    const domeBulbMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.2,
        emissive: new THREE.Color(0xfffbeb),
        emissiveIntensity: 0,
      })
    );
    lampBulbMaterials.push(domeBulbMat);

    for (const lx of [-5.2, 5.2]) {
      for (const lz of [-4.2, 4.2]) {
        const fixture = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.45, 0.65, 0.35, 8)),
          domeBulbMat
        );
        fixture.position.set(lx, eaveH + 2.1, lz);
        g.add(fixture);
      }
    }

    // Warm interior court point lights for nighttime ambiance
    const domeLight1 = new THREE.PointLight(0xfff1c9, 0, 28, 1.5);
    domeLight1.position.set(-4.5, eaveH + 1.6, 0);
    g.add(domeLight1);
    nightPointLights.push({ light: domeLight1, maxIntensity: 10.0 });

    const domeLight2 = new THREE.PointLight(0xfff1c9, 0, 28, 1.5);
    domeLight2.position.set(4.5, eaveH + 1.6, 0);
    g.add(domeLight2);
    nightPointLights.push({ light: domeLight2, maxIntensity: 10.0 });

    root.add(g);
    registerClickable('dome', [x, 0, z], [spanX + 1.6, eaveH + archH + 1, depthZ + 1.4]);
  };
  buildDome();

  // =========================================================================
  // 7. FLAGPOLE PLAZA (เสาธงชาติ) + ANIMATED THAI FLAG
  // =========================================================================
  const flagGroup = new THREE.Group();
  flagGroup.position.set(-2.5, 0.12, 0.5);

  // Multi-tiered circular floral planter & stepped pedestal
  const ringOuter = setShadows(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.2, 4.4, 0.32, 20)), matWhiteTrim),
    false,
    true
  );
  ringOuter.position.y = 0.16;
  flagGroup.add(ringOuter);

  const ringGarden = setShadows(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(3.6, 3.6, 0.36, 20)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.9 }))
    ),
    false,
    true
  );
  ringGarden.position.y = 0.2;
  flagGroup.add(ringGarden);

  // Cute pink/yellow low-poly flower ring around pedestal
  const flowerColors = [0xf472b6, 0xfacc15, 0xfb7185, 0xffffff];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const flower = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(0.35, 0)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: flowerColors[i % flowerColors.length],
          roughness: 0.78,
          flatShading: true,
        })
      )
    );
    flower.position.set(Math.cos(a) * 2.95, 0.55, Math.sin(a) * 2.95);
    flagGroup.add(flower);
  }

  const pedMid = setShadows(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.8, 2.2, 0.75, 16)), matWhiteTrim)
  );
  pedMid.position.y = 0.65;
  flagGroup.add(pedMid);

  const pedTop = setShadows(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 1.25, 0.65, 12)), matPinkSoft)
  );
  pedTop.position.y = 1.25;
  flagGroup.add(pedTop);

  // Tall gleaming brushed-metal flagpole
  const poleH = 12.6;
  const flagpole = setShadows(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.18, poleH, 10)), matMetalPole)
  );
  flagpole.position.y = 1.55 + poleH / 2;
  flagGroup.add(flagpole);

  const finialBall = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 10, 8)), matGold);
  finialBall.position.y = 1.55 + poleH + 0.18;
  flagGroup.add(finialBall);

  // Animated waving Thai National Flag
  const flagGeo = trackGeo(new THREE.PlaneGeometry(3.8, 2.5, 14, 6));
  // Shift geometry so left edge (x = 0) attaches directly to pole
  flagGeo.translate(1.9, 0, 0);
  const flagBasePositions = new Float32Array(flagGeo.attributes.position.array);
  const flagMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: texFlag,
      roughness: 0.65,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  const flagMesh = setShadows(new THREE.Mesh(flagGeo, flagMat), true, false);
  flagMesh.position.set(0.12, 1.55 + poleH - 1.45, 0);
  flagGroup.add(flagMesh);

  root.add(flagGroup);
  registerClickable('flagpole', [-2.5, 0, 0.5], [7.5, 15, 7.5]);

  // =========================================================================
  // 8. MULTIPURPOSE HALL (อาคารอเนกประสงค์)
  // =========================================================================
  const buildMultipurposeHall = () => {
    const g = new THREE.Group();
    const x = -2.5;
    const z = -14.5;
    const w = 21.0;
    const d = 14.2;
    const h = 5.4;

    g.position.set(x, 0.08, z);

    const plinth = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 1.0, 0.5, d + 1.0)), matConcrete)
    );
    plinth.position.y = 0.25;
    g.add(plinth);

    const body = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), matIvoryWall)
    );
    body.position.y = 0.5 + h / 2;
    g.add(body);

    // Wide grand front glass atrium facing Flagpole Plaza (+Z)
    const atriumFrame = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 4.0, 0.9)), matWhiteTrim)
    );
    atriumFrame.position.set(0, 2.5, d / 2 + 0.35);
    g.add(atriumFrame);

    const atriumGlass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(8.6, 3.3, 0.2)),
      winGlass
    );
    atriumGlass.position.set(0, 2.35, d / 2 + 0.78);
    g.add(atriumGlass);

    // Front entry stairs & awning canopy
    const stairs = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.0, 0.45, 1.8)), matWalkway)
    );
    stairs.position.set(0, 0.225, d / 2 + 1.3);
    g.add(stairs);

    const canopy = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.4, 0.32, 2.2)), matBlueRoof)
    );
    canopy.position.set(0, 4.45, d / 2 + 1.0);
    g.add(canopy);

    // Side & front architectural pilasters + glowing tall windows
    const winGeoFront = trackGeo(new THREE.BoxGeometry(1.7, 2.3, 0.16));
    for (const wx of [-8.0, -5.8, 5.8, 8.0]) {
      const wf = new THREE.Mesh(winGeoFront, winWarmA);
      wf.position.set(wx, 2.8, d / 2 + 0.06);
      g.add(wf);
      const wb = new THREE.Mesh(winGeoFront, winWarmB);
      wb.position.set(wx, 2.8, -d / 2 - 0.06);
      g.add(wb);
    }

    const winGeoSide = trackGeo(new THREE.BoxGeometry(0.16, 2.3, 1.9));
    for (let i = -2; i <= 2; i++) {
      const wz = i * 2.55;
      const wl = new THREE.Mesh(winGeoSide, winWarmC);
      wl.position.set(-w / 2 - 0.06, 2.9, wz);
      g.add(wl);
      const wr = new THREE.Mesh(winGeoSide, winWarmC);
      wr.position.set(w / 2 + 0.06, 2.9, wz);
      g.add(wr);
    }

    // Modern silver-blue wide hipped roof with overhanging eaves
    const eave = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 1.4, 0.35, d + 1.4)), matWhiteTrim)
    );
    eave.position.y = 0.5 + h;
    g.add(eave);

    const roof = setShadows(
      new THREE.Mesh(
        trackGeo(createHippedRoofGeometry(w + 2.2, d + 2.2, 3.1, 4.2)),
        matSlateRoof
      )
    );
    roof.position.y = 0.65 + h;
    g.add(roof);

    // Rooftop skylight monitor
    const monitor = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.5, 0.55, 5.0)), matSilverRoof)
    );
    monitor.position.y = 0.65 + h + 3.05;
    g.add(monitor);

    root.add(g);
    registerClickable('multipurpose', [x, 0, z], [w + 2, h + 4.2, d + 2]);
  };
  buildMultipurposeHall();

  // =========================================================================
  // 9. LIBRARY (อาคารห้องสมุด) & INFIRMARY (เรือนพยาบาล)
  // =========================================================================
  const buildLibrary = () => {
    const g = new THREE.Group();
    const x = 31;
    const z = 24.5;
    const w = 11.4;
    const d = 10.6;
    const h = 5.6;

    g.position.set(x, 0.08, z);

    const plinth = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.8, 0.4, d + 0.8)), matConcrete)
    );
    plinth.position.y = 0.2;
    g.add(plinth);

    // Cozy pastel mint-cream 2-story library walls
    const body = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), matMintWall)
    );
    body.position.y = 0.4 + h / 2;
    g.add(body);

    // Decorative horizontal trim band
    const midTrim = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.3, 0.3, d + 0.3)), matWhiteTrim)
    );
    midTrim.position.y = 3.25;
    g.add(midTrim);

    // Large cozy reading-room windows on all sides
    for (let floor = 0; floor < 2; floor++) {
      const wy = floor === 0 ? 1.8 : 4.55;
      for (const offset of [-3.1, 0, 3.1]) {
        const wLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 1.5, 2.0)), winWarmA);
        wLeft.position.set(-w / 2 - 0.04, wy, offset);
        g.add(wLeft);

        const wFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 1.5, 0.18)), winWarmC);
        wFront.position.set(offset, wy, d / 2 + 0.04);
        g.add(wFront);

        const wBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 1.5, 0.18)), winWarmB);
        wBack.position.set(offset, wy, -d / 2 - 0.04);
        g.add(wBack);
      }
    }

    // Welcoming entrance porch facing South Road (-X)
    const porch = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.4, 4.2)), matWalkway)
    );
    porch.position.set(-w / 2 - 0.9, 0.2, 0);
    g.add(porch);

    const porchCanopy = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.3, 4.6)), matOrangeRoof)
    );
    porchCanopy.position.set(-w / 2 - 0.9, 3.2, 0);
    g.add(porchCanopy);

    // Vibrant coral-orange hipped roof
    const roof = setShadows(
      new THREE.Mesh(
        trackGeo(createHippedRoofGeometry(w + 2.0, d + 2.0, 2.6, 2.2)),
        matCoralRoof
      )
    );
    roof.position.y = 0.45 + h;
    g.add(roof);

    root.add(g);
    registerClickable('library', [x, 0, z], [w + 2, h + 3.2, d + 2]);
  };
  buildLibrary();

  const buildInfirmary = () => {
    const g = new THREE.Group();
    const x = 31;
    const z = 35.2;
    const w = 8.4;
    const d = 4.6;
    const h = 3.2;

    g.position.set(x, 0.08, z);

    const plinth = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.5, 0.3, d + 0.5)), matConcrete)
    );
    plinth.position.y = 0.15;
    g.add(plinth);

    const body = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), matWhiteTrim)
    );
    body.position.y = 0.3 + h / 2;
    g.add(body);

    // Iconic Red Cross signboard facing West/Front (+Z) and Road (-X)
    const crossMat = trackMat(
      new THREE.MeshStandardMaterial({ map: texRedCross, roughness: 0.4 })
    );
    const crossFront = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.5, 1.5)), crossMat);
    crossFront.position.set(-2.3, 2.0, d / 2 + 0.06);
    g.add(crossFront);

    const crossSide = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.5, 1.5)), crossMat);
    crossSide.rotation.y = -Math.PI / 2;
    crossSide.position.set(-w / 2 - 0.06, 2.0, 0);
    g.add(crossSide);

    // Glowing clinic windows
    for (const wx of [0.3, 2.5]) {
      const wf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 1.2, 0.14)), winWarmC);
      wf.position.set(wx, 1.95, d / 2 + 0.04);
      g.add(wf);
    }

    const roof = setShadows(
      new THREE.Mesh(
        trackGeo(createHippedRoofGeometry(w + 1.3, d + 1.3, 1.65, 1.4)),
        matSkyRoof
      )
    );
    roof.position.y = 0.35 + h;
    g.add(roof);

    root.add(g);
    registerClickable('infirmary', [x, 0, z], [w + 1.4, h + 2.2, d + 1.4]);
  };
  buildInfirmary();

  // =========================================================================
  // 10. GYMNASIUM (โรงยิม) — MODERN CURVED ROOF INDOOR SPORTS HALL
  // =========================================================================
  const buildGymnasium = () => {
    const g = new THREE.Group();
    const x = 31.5;
    const z = -31.5;
    const w = 15.6;
    const d = 13.6;
    const h = 5.4;

    g.position.set(x, 0.08, z);

    const plinth = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.8, 0.4, d + 0.8)), matConcrete)
    );
    plinth.position.y = 0.2;
    g.add(plinth);

    const body = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), matIvoryWall)
    );
    body.position.y = 0.4 + h / 2;
    g.add(body);

    // Blue decorative lower dado stripe
    const dado = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.12, 1.1, d + 0.12)), matSkyRoof)
    );
    dado.position.y = 0.95;
    g.add(dado);

    // High clerestory windows wrapping all around (glow warmly at night!)
    const clerestoryX = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w - 2.2, 1.25, d + 0.18)),
      winWarmA
    );
    clerestoryX.position.y = 4.35;
    g.add(clerestoryX);

    const clerestoryZ = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.18, 1.25, d - 2.2)),
      winWarmB
    );
    clerestoryZ.position.y = 4.35;
    g.add(clerestoryZ);

    // Front double glass entrance facing campus road (-X)
    const entryGlass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, 3.0, 5.2)),
      winGlass
    );
    entryGlass.position.set(-w / 2 - 0.08, 1.9, 0);
    g.add(entryGlass);

    const entryAwning = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.35, 6.4)), matBlueRoof)
    );
    entryAwning.position.set(-w / 2 - 0.9, 3.65, 0);
    g.add(entryAwning);

    // Sleek Curved Arched Roof (Blue + Silver trim, matching Image 1 & 2)
    const roofGeo = trackGeo(createCurvedRoofGeometry(w + 1.8, d + 1.4, 3.1, 0.45, 16));
    const gymRoof = setShadows(new THREE.Mesh(roofGeo, matBlueRoof));
    gymRoof.position.y = 0.4 + h;
    g.add(gymRoof);

    // Silver-white side arch fascia trims
    const archTrimGeo = trackGeo(createCurvedRoofGeometry(w + 1.9, 0.45, 3.15, 0.48, 16));
    for (const tz of [d / 2 + 0.72, -d / 2 - 0.72]) {
      const trim = new THREE.Mesh(archTrimGeo, matSilverRoof);
      trim.position.set(0, 0.4 + h, tz);
      g.add(trim);
    }

    const gymLight = new THREE.PointLight(0xfff1c9, 0, 18, 1.6);
    gymLight.position.set(-w / 2 - 1.5, 3.2, 0);
    g.add(gymLight);
    nightPointLights.push({ light: gymLight, maxIntensity: 5.5 });

    root.add(g);
    registerClickable('gym', [x, 0, z], [w + 2, h + 3.8, d + 2]);
  };
  buildGymnasium();

  // =========================================================================
  // 11. CUTE RESTROOM PAVILIONS (ห้องน้ำ) MATCHING IMAGE 1
  // =========================================================================
  const buildRestroom = (x: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.08, z);

    const body = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 2.5, 3.0)), matIvoryWall)
    );
    body.position.y = 1.25;
    g.add(body);

    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.3, 0.55, 1.8)), winWarmC);
    win.position.y = 1.95;
    g.add(win);

    const roof = setShadows(
      new THREE.Mesh(trackGeo(createHippedRoofGeometry(5.1, 3.9, 1.25, 1.1)), matOrangeRoof)
    );
    roof.position.y = 2.5;
    g.add(roof);

    root.add(g);
  };
  buildRestroom(-36.5, 9.5);
  buildRestroom(-36.5, -12.5);
  buildRestroom(-35.0, -35.8);
  buildRestroom(38.0, -19.5);

  // =========================================================================
  // 12. INSTANCED LOW-POLY TREES, PALMS & FLOWER BUSHES (BLAZING PERFORMANCE)
  // =========================================================================
  const buildFoliage = () => {
    // Leafy tree positions: lush framing inside & outside the school
    const leafyCoords: [number, number, number][] = [
      // Front-left & front-right garden trees
      [-39, 35, 1.15], [-34, 36, 0.95], [-28, 36, 1.1],
      [-40, 26, 1.05], [-40, 14, 1.1], [-40, 4, 0.95], [-40, -7, 1.15], [-40, -18, 1.0], [-40, -29, 1.1],
      // Between Buildings 1-2-3 front edge
      [-27, 10, 0.9], [-27, -12, 0.9], [-27, -34, 1.0],
      // Around Dome & Flagpole Plaza
      [-16, 23, 1.0], [-16, 11, 0.95], [11.5, 23, 1.05], [11.5, 11, 0.95],
      [-15, -10, 1.0], [-15, -19, 0.95], [11.5, -10, 1.0], [11.5, -19, 0.95],
      // Behind Building 6 & Gym
      [-23, -36, 1.1], [17, -36, 1.0], [41, -35, 1.1], [41, -22, 1.0],
      // Right Zone garden trees (Library, 4, 5)
      [23, 35, 0.95], [40, 35, 1.05], [40, 25, 1.1], [40, 14, 1.0],
      [40, 2, 1.05], [40, -10, 1.0], [23, 17, 0.9], [23, -1, 0.9], [23, -19, 0.95],
      // Street trees lining Main Road & surrounding neighborhood
      [-48, 38, 1.2], [-48, 22, 1.1], [-48, 4, 1.25], [-48, -14, 1.15], [-48, -32, 1.2],
      [-36, 56, 1.15], [-18, 56, 1.05], [4, 56, 1.2], [24, 56, 1.1], [42, 56, 1.2],
      [58, 30, 1.15], [58, 10, 1.2], [58, -12, 1.1], [58, -32, 1.25],
      [-24, -49, 1.2], [-4, -49, 1.15], [18, -49, 1.2], [38, -49, 1.1],
    ];

    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.36, 2.2, 6));
    const trunkMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x8d5b4c, roughness: 0.92, flatShading: true })
    );
    const crown1Geo = trackGeo(new THREE.DodecahedronGeometry(1.65, 0));
    const crown2Geo = trackGeo(new THREE.DodecahedronGeometry(1.18, 0));
    const crownMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, flatShading: true })
    );

    const count = leafyCoords.length;
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const crowns1 = new THREE.InstancedMesh(crown1Geo, crownMat, count);
    const crowns2 = new THREE.InstancedMesh(crown2Geo, crownMat, count);
    trunks.castShadow = enableShadows;
    crowns1.castShadow = enableShadows;
    crowns2.castShadow = enableShadows;
    crowns1.receiveShadow = enableShadows;

    const dummy = new THREE.Object3D();
    const palette = [0x4ade80, 0x22c55e, 0x65a30d, 0x34d399, 0x84cc16];
    const tmpColor = new THREE.Color();

    leafyCoords.forEach(([tx, tz, sc], i) => {
      const rot = (i * 1.618) % (Math.PI * 2);
      // Trunk
      dummy.position.set(tx, 1.1 * sc, tz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      // Lower lush crown
      dummy.position.set(tx, 2.75 * sc, tz);
      dummy.rotation.set(0.15, rot, 0.1);
      dummy.scale.set(sc, sc * 0.92, sc);
      dummy.updateMatrix();
      crowns1.setMatrixAt(i, dummy.matrix);

      // Upper offset fluffy crown
      dummy.position.set(tx + 0.35 * sc, 3.95 * sc, tz - 0.25 * sc);
      dummy.rotation.set(-0.2, rot + 1.1, 0.15);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      crowns2.setMatrixAt(i, dummy.matrix);

      tmpColor.setHex(palette[i % palette.length]);
      crowns1.setColorAt(i, tmpColor);
      tmpColor.offsetHSL(0.02, 0.04, 0.06);
      crowns2.setColorAt(i, tmpColor);
    });

    trunks.instanceMatrix.needsUpdate = true;
    crowns1.instanceMatrix.needsUpdate = true;
    crowns2.instanceMatrix.needsUpdate = true;
    if (crowns1.instanceColor) crowns1.instanceColor.needsUpdate = true;
    if (crowns2.instanceColor) crowns2.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns1.computeBoundingSphere();
    crowns2.computeBoundingSphere();

    root.add(trunks, crowns1, crowns2);

    // Tropical Palm Trees around Flagpole Plaza, Dome & Entrance (just like Image 1!)
    const palmCoords: [number, number][] = [
      [-10.5, 4.5], [5.5, 4.5], [-10.5, -3.5], [5.5, -3.5],
      [-12, 27], [7, 27], [22.5, 29], [22.5, 21],
      [-27, 28], [-27, -28], [22.5, -26], [14.5, 36.5],
    ];
    const palmTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.28, 4.6, 6));
    const palmFrondGeo = trackGeo(new THREE.ConeGeometry(0.42, 2.5, 4));
    const palmFrondMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72, flatShading: true })
    );

    palmCoords.forEach(([px, pz], idx) => {
      const palm = new THREE.Group();
      palm.position.set(px, 0.08, pz);
      const t = setShadows(new THREE.Mesh(palmTrunkGeo, trunkMat));
      t.position.y = 2.3;
      palm.add(t);

      for (let f = 0; f < 6; f++) {
        const ang = (f / 6) * Math.PI * 2 + idx * 0.4;
        const frond = setShadows(new THREE.Mesh(palmFrondGeo, palmFrondMat));
        frond.position.set(Math.cos(ang) * 0.95, 4.45, Math.sin(ang) * 0.95);
        frond.rotation.z = -Math.cos(ang) * 1.15;
        frond.rotation.x = Math.sin(ang) * 1.15;
        palm.add(frond);
      }
      root.add(palm);
    });

    // Cute colorful blooming flower bushes lining walkways & building fronts
    const bushCoords: [number, number, number][] = [
      [-26, 25, 0xf472b6], [-26, 17, 0xfacc15], [-26, 3, 0xf472b6], [-26, -5, 0xfb923c],
      [-26, -19, 0xf472b6], [-26, -27, 0xfacc15],
      [25, 12, 0xf472b6], [25, 4, 0xfacc15], [25, -6, 0xf472b6], [25, -14, 0x38bdf8],
      [-8, 27, 0xf472b6], [3, 27, 0xfacc15], [-10, -22, 0xf472b6], [5, -22, 0xfacc15],
      [-4, 37.5, 0xf472b6], [1.5, 37.5, 0xfacc15], [6.5, 37.5, 0xf472b6],
      [-15, -30, 0xf472b6], [-8, -30, 0xfacc15], [3, -30, 0xf472b6], [10, -30, 0xfacc15],
    ];
    const bushGeo = trackGeo(new THREE.IcosahedronGeometry(0.68, 0));
    const bushMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, flatShading: true })
    );
    const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCoords.length);
    bushCoords.forEach(([bx, bz, hex], i) => {
      dummy.position.set(bx, 0.45, bz);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.scale.set(1.15, 0.78, 1.15);
      dummy.updateMatrix();
      bushes.setMatrixAt(i, dummy.matrix);
      tmpColor.setHex(hex);
      bushes.setColorAt(i, tmpColor);
    });
    bushes.instanceMatrix.needsUpdate = true;
    if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
    bushes.computeBoundingSphere();
    root.add(bushes);
  };
  buildFoliage();

  // =========================================================================
  // 13. STREETLAMPS (ไฟถนน — GLOW WARMLY AT NIGHT!)
  // =========================================================================
  const buildStreetLamps = () => {
    const lampPositions: { x: number; z: number; hasPointLight?: boolean }[] = [
      // Main West Road streetlamps
      { x: -34, z: 41.3, hasPointLight: true },
      { x: -22, z: 41.3 },
      { x: -6, z: 41.3 },
      { x: 10, z: 41.3, hasPointLight: true },
      { x: 26, z: 41.3 },
      { x: 38, z: 41.3 },
      { x: -28, z: 52.6 },
      { x: -8, z: 52.6, hasPointLight: true },
      { x: 14, z: 52.6 },
      { x: 34, z: 52.6 },
      // Internal North Road streetlamps
      { x: -19.5, z: 26, hasPointLight: true },
      { x: -19.5, z: 10 },
      { x: -19.5, z: -6, hasPointLight: true },
      { x: -19.5, z: -22 },
      // Internal South Road streetlamps
      { x: 14.5, z: 26, hasPointLight: true },
      { x: 14.5, z: 10 },
      { x: 14.5, z: -6, hasPointLight: true },
      { x: 14.5, z: -22 },
      // Back Boulevard & Flagpole Plaza lamps
      { x: -10, z: -28.2 },
      { x: 4, z: -28.2, hasPointLight: true },
      { x: -10, z: 28.2 },
      { x: 4, z: 28.2 },
    ];

    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.13, 4.4, 6));
    const headGeo = trackGeo(new THREE.SphereGeometry(0.32, 8, 6));
    const sharedBulbMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        roughness: 0.25,
        emissive: new THREE.Color(0xfde047),
        emissiveIntensity: 0,
      })
    );
    lampBulbMaterials.push(sharedBulbMat);

    lampPositions.forEach(({ x, z, hasPointLight }) => {
      const lamp = new THREE.Group();
      lamp.position.set(x, 0.1, z);

      const base = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.24, 0.3, 0.35, 6)),
        matDarkMetal
      );
      base.position.y = 0.175;
      lamp.add(base);

      const pole = setShadows(new THREE.Mesh(poleGeo, matDarkMetal), true, false);
      pole.position.y = 2.2;
      lamp.add(pole);

      const cap = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.42, 0.24, 6)),
        matDarkMetal
      );
      cap.position.y = 4.65;
      lamp.add(cap);

      const bulb = new THREE.Mesh(headGeo, sharedBulbMat);
      bulb.position.y = 4.38;
      lamp.add(bulb);

      const glowSprite = new THREE.Sprite(
        trackMat(
          new THREE.SpriteMaterial({
            map: texGlow,
            color: 0xfde047,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        )
      );
      glowSprite.position.set(0, 4.38, 0);
      glowSprite.scale.set(4.2, 4.2, 1);
      lamp.add(glowSprite);
      lampGlowSprites.push(glowSprite);

      if (hasPointLight) {
        const pt = new THREE.PointLight(0xfde68a, 0, 22, 1.6);
        pt.position.set(0, 4.2, 0);
        lamp.add(pt);
        nightPointLights.push({ light: pt, maxIntensity: 6.0 });
      }

      root.add(lamp);
    });
  };
  buildStreetLamps();

  // =========================================================================
  // 14. SURROUNDING LOW-POLY NEIGHBORHOOD HOUSES (NATURAL OUTDOOR CONTEXT)
  // =========================================================================
  const buildNeighborhood = () => {
    const houseConfigs: [number, number, number, number, number][] = [
      // [x, z, rotY, roofHex, wallHex]
      [-58, 28, Math.PI / 2, 0xf97316, 0xfef3c7],
      [-58, 12, Math.PI / 2, 0x38bdf8, 0xf8fafc],
      [-58, -6, Math.PI / 2, 0xf43f5e, 0xffedd5],
      [-58, -24, Math.PI / 2, 0x10b981, 0xfef9c3],
      [-32, -56, 0, 0x6366f1, 0xf8fafc],
      [-10, -56, 0, 0xf97316, 0xfef3c7],
      [14, -56, 0, 0xec4899, 0xfff1f2],
      [36, -56, 0, 0x0ea5e9, 0xf0f9ff],
      [64, 24, -Math.PI / 2, 0xf97316, 0xfef3c7],
      [64, 4, -Math.PI / 2, 0x14b8a6, 0xf0fdfa],
      [64, -18, -Math.PI / 2, 0xe85d4a, 0xfffbeb],
      [-28, 63, Math.PI, 0x3b82f6, 0xf8fafc],
      [6, 63, Math.PI, 0xf43f5e, 0xfef3c7],
      [34, 63, Math.PI, 0xf59e0b, 0xfffbeb],
    ];

    houseConfigs.forEach(([hx, hz, rotY, roofHex, wallHex]) => {
      const h = new THREE.Group();
      h.position.set(hx, 0, hz);
      h.rotation.y = rotY;

      const body = setShadows(
        new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(7.2, 3.6, 5.8)),
          trackMat(new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.86 }))
        )
      );
      body.position.y = 1.8;
      h.add(body);

      const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 1.1, 6.0)), winWarmB);
      win.position.y = 2.0;
      h.add(win);

      const roof = setShadows(
        new THREE.Mesh(
          trackGeo(createHippedRoofGeometry(8.4, 7.0, 2.1, 1.8)),
          trackMat(
            new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.52, flatShading: true })
          )
        )
      );
      roof.position.y = 3.6;
      h.add(roof);

      root.add(h);
    });
  };
  buildNeighborhood();

  // =========================================================================
  // 15. CUTE ANIMATED LOW-POLY CARS ON THE MAIN ROAD
  // =========================================================================
  const cars: AnimatedCar[] = [];
  const headMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      roughness: 0.2,
      emissive: new THREE.Color(0xfef08a),
      emissiveIntensity: 0,
    })
  );
  const tailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfca5a5,
      roughness: 0.25,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0,
    })
  );
  headlightMaterials.push(headMat);
  taillightMaterials.push(tailMat);

  const carSpecs: { color: number; x: number; laneZ: number; dir: 1 | -1; speed: number }[] = [
    { color: 0xfb7185, x: -45, laneZ: 49.4, dir: 1, speed: 6.5 },
    { color: 0x38bdf8, x: 25, laneZ: 49.4, dir: 1, speed: 5.8 },
    { color: 0xfacc15, x: 55, laneZ: 44.6, dir: -1, speed: 7.2 },
    { color: 0x34d399, x: -10, laneZ: 44.6, dir: -1, speed: 6.0 },
  ];

  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 8));
  wheelGeo.rotateX(Math.PI / 2);

  carSpecs.forEach((spec) => {
    const car = new THREE.Group();
    const carBodyMat = trackMat(
      new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.35, metalness: 0.15 })
    );

    const chassis = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.85, 1.75)), carBodyMat)
    );
    chassis.position.y = 0.72;
    car.add(chassis);

    const cabin = setShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.72, 1.5)), matWhiteTrim)
    );
    cabin.position.set(-0.2, 1.42, 0);
    car.add(cabin);

    const glass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.96, 0.48, 1.54)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.3 }))
    );
    glass.position.set(-0.2, 1.44, 0);
    car.add(glass);

    // 4 wheels
    for (const wx of [-1.05, 1.05]) {
      for (const wz of [-0.85, 0.85]) {
        const w = new THREE.Mesh(wheelGeo, matDarkMetal);
        w.position.set(wx, 0.38, wz);
        car.add(w);
      }
    }

    // Headlights (+X front) & Taillights (-X rear)
    for (const lz of [-0.55, 0.55]) {
      const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.24, 0.32)), headMat);
      hl.position.set(1.72, 0.75, lz);
      car.add(hl);

      const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.22, 0.32)), tailMat);
      tl.position.set(-1.72, 0.75, lz);
      car.add(tl);
    }

    car.position.set(spec.x, 0.1, spec.laneZ);
    if (spec.dir === -1) car.rotation.y = Math.PI;
    root.add(car);

    cars.push({
      group: car,
      direction: spec.dir,
      speed: spec.speed,
      laneZ: spec.laneZ,
      limitX: 95,
    });
  });

  // =========================================================================
  // 16. CUTE PUFFY LOW-POLY CLOUDS & NIGHT STARFIELD
  // =========================================================================
  const clouds: { group: THREE.Group; speed: number; limitX: number }[] = [];
  const cloudMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0,
      transparent: true,
      opacity: 0.92,
      flatShading: true,
    })
  );
  const cloudPuffGeo = trackGeo(new THREE.DodecahedronGeometry(2.6, 0));

  const cloudData: [number, number, number, number][] = [
    [-55, 36, -32, 0.95],
    [-12, 40, -44, 1.15],
    [38, 37, -26, 0.85],
    [-40, 39, 18, 1.0],
    [28, 41, 22, 1.1],
    [68, 35, -8, 0.9],
  ];
  cloudData.forEach(([cx, cy, cz, sc], i) => {
    const cg = new THREE.Group();
    const offsets: [number, number, number, number][] = [
      [0, 0, 0, 1.1],
      [-2.4, -0.35, 0.3, 0.85],
      [2.5, -0.25, -0.2, 0.9],
      [0.4, 0.9, 0.1, 0.78],
    ];
    offsets.forEach(([ox, oy, oz, ps]) => {
      const puff = new THREE.Mesh(cloudPuffGeo, cloudMat);
      puff.position.set(ox, oy, oz);
      puff.scale.set(ps * 1.15, ps * 0.72, ps);
      cg.add(puff);
    });
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(sc);
    root.add(cg);
    clouds.push({ group: cg, speed: 0.55 + (i % 3) * 0.22, limitX: 110 });
  });

  // Twinkling Starfield Dome (visible at dusk & night)
  const starCount = 420;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44; // Upper hemisphere
    const r = 165 + Math.random() * 25;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi) + 12;
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xfef9c3,
      size: 1.4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  const stars = new THREE.Points(starGeo, starMat);
  root.add(stars);

  return {
    root,
    clickTargets,
    nightRegistry: {
      windowMaterials,
      lampBulbMaterials,
      lampGlowSprites,
      nightPointLights,
      headlightMaterials,
      taillightMaterials,
      signMaterial,
    },
    flagMesh,
    flagBasePositions,
    cars,
    clouds,
    stars,
    disposables: {
      geometries,
      materials,
      textures,
    },
  };
}
