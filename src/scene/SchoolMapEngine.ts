import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CAMPUS_LOCATIONS,
  CampusLocation,
  OVERVIEW_CAMERA,
} from '../data/campusLocations';
import { buildCampusScene, BuiltCampusResult } from './builders';

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  distance: number;
}

interface EngineCallbacks {
  onSelectLocation: (id: string | null) => void;
  onUpdateLabels: (labels: ProjectedLabel[]) => void;
  onContextLost?: () => void;
}

// Module-scoped reusable vectors & colors for zero-GC animation loop
const _projVec = new THREE.Vector3();
const _skyColor = new THREE.Color();
const _fogColor = new THREE.Color();
const _sunColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();

const COLOR_NIGHT_SKY = new THREE.Color(0x0b1224);
const COLOR_DAWN_SKY = new THREE.Color(0xfdba74);
const COLOR_DAY_SKY = new THREE.Color(0x87d8ff);
const COLOR_SUNSET_SKY = new THREE.Color(0xf97316);

const COLOR_NIGHT_FOG = new THREE.Color(0x0f172a);
const COLOR_DAWN_FOG = new THREE.Color(0xfed7aa);
const COLOR_DAY_FOG = new THREE.Color(0xc7ecff);
const COLOR_SUNSET_FOG = new THREE.Color(0xfdba74);

const COLOR_SUN_NOON = new THREE.Color(0xfffbeb);
const COLOR_SUN_WARM = new THREE.Color(0xff9e5e);
const COLOR_MOON_LIGHT = new THREE.Color(0x8ab4f8);

const COLOR_HEMI_SKY_DAY = new THREE.Color(0xbae6fd);
const COLOR_HEMI_GROUND_DAY = new THREE.Color(0x528f52);
const COLOR_HEMI_SKY_SUNSET = new THREE.Color(0xfca5a5);
const COLOR_HEMI_GROUND_SUNSET = new THREE.Color(0x4c3a4d);
const COLOR_HEMI_SKY_NIGHT = new THREE.Color(0x1e3a8a);
const COLOR_HEMI_GROUND_NIGHT = new THREE.Color(0x0f172a);

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class SchoolMapEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envTexture: THREE.Texture;

  // Lighting & Celestial bodies
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private sunOrb: THREE.Mesh;
  private moonOrb: THREE.Mesh;

  // Campus built geometry
  private campus: BuiltCampusResult;
  private locationMap = new Map<string, CampusLocation>();
  private labelBuffer: ProjectedLabel[] = [];

  // Smooth camera transition state
  private desiredCamPos = new THREE.Vector3(...OVERVIEW_CAMERA.position);
  private desiredTarget = new THREE.Vector3(...OVERVIEW_CAMERA.target);
  private isTransitioning = false;

  // Time & animation state
  private timeOfDay = 13.5; // 0..24
  private autoRotate = false;
  private frameId = 0;
  private isDisposed = false;
  private lastTimestamp = 0;
  private elapsedTime = 0;

  // Raycasting
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverCheck = 0;

  // Event handler refs for cleanup
  private boundResize: () => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundContextLost: (e: Event) => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    for (const loc of CAMPUS_LOCATIONS) {
      this.locationMap.set(loc.id, loc);
      this.labelBuffer.push({
        id: loc.id,
        x: 0,
        y: 0,
        visible: false,
        distance: 0,
      });
    }

    // 1. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1, container.clientHeight || 1);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Studio Environment Map
    this.scene = new THREE.Scene();
    this.scene.background = COLOR_DAY_SKY.clone();
    this.scene.fog = new THREE.FogExp2(COLOR_DAY_FOG.getHex(), 0.0042);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    // 3. Camera & OrbitControls
    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(44, aspect, 0.5, 420);
    this.camera.position.set(...OVERVIEW_CAMERA.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...OVERVIEW_CAMERA.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.screenSpacePanning = false;
    this.controls.minDistance = 16;
    this.controls.maxDistance = 145;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.06;
    this.controls.minPolarAngle = 0.14;
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 0.55;

    // Cancel scripted fly-to when user grabs controls
    this.controls.addEventListener('start', () => {
      this.isTransitioning = false;
    });

    // 4. Lighting Rig (3-point outdoor sun/moon + hemisphere fill + subtle rim)
    this.hemiLight = new THREE.HemisphereLight(
      COLOR_HEMI_SKY_DAY.getHex(),
      COLOR_HEMI_GROUND_DAY.getHex(),
      0.85
    );
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(COLOR_SUN_NOON.getHex(), 2.2);
    this.sunLight.position.set(45, 72, 42);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    const d = 66;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    this.rimLight.position.set(-55, 28, -50);
    this.scene.add(this.rimLight);

    // Cute Low-Poly Sun & Moon Orbs in Sky
    this.sunOrb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(5.2, 1),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    this.scene.add(this.sunOrb);

    this.moonOrb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(4.0, 1),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
    );
    this.scene.add(this.moonOrb);

    // 5. Build Entire Low-Poly Campus
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.campus = buildCampusScene(maxAniso, !this.isSoftwareGl);
    this.scene.add(this.campus.root);

    // Apply initial daytime lighting
    this.setTimeOfDay(this.timeOfDay);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 6. Bind DOM listeners
    this.boundResize = this.handleResize.bind(this);
    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerUp = this.handlePointerUp.bind(this);
    this.boundPointerMove = this.handlePointerMove.bind(this);
    this.boundContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLost?.();
    };

    window.addEventListener('resize', this.boundResize);
    this.renderer.domElement.addEventListener('pointerdown', this.boundPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.boundPointerUp);
    this.renderer.domElement.addEventListener('pointermove', this.boundPointerMove);
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);

    // 7. Start animation loop
    this.lastTimestamp = performance.now();
    this.tick(this.lastTimestamp);
  }

  public focusLocation(locationId: string | null) {
    if (!locationId) {
      this.desiredCamPos.set(...OVERVIEW_CAMERA.position);
      this.desiredTarget.set(...OVERVIEW_CAMERA.target);
      this.isTransitioning = true;
      return;
    }
    const loc = this.locationMap.get(locationId);
    if (!loc) return;
    this.desiredCamPos.set(...loc.cameraPosition);
    this.desiredTarget.set(...loc.cameraTarget);
    this.isTransitioning = true;
  }

  public setAutoRotate(enabled: boolean) {
    this.autoRotate = enabled;
    this.controls.autoRotate = !this.isSoftwareGl && enabled;
  }

  public setTimeOfDay(hours: number) {
    this.timeOfDay = ((hours % 24) + 24) % 24;
    const h = this.timeOfDay;

    // Sun angle: rises at 06:00 (0 rad), noon at 12:00 (PI/2), sets at 18:00 (PI)
    const sunAngle = ((h - 6) / 12) * Math.PI;
    const sunY = Math.sin(sunAngle);
    const sunX = -Math.cos(sunAngle);

    // Position visible sun & moon orbs
    const orbitR = 148;
    this.sunOrb.position.set(sunX * orbitR, sunY * orbitR * 0.72, -45);
    this.sunOrb.visible = sunY > -0.15;

    const moonAngle = sunAngle + Math.PI;
    const moonY = Math.sin(moonAngle);
    const moonX = -Math.cos(moonAngle);
    this.moonOrb.position.set(moonX * orbitR, moonY * orbitR * 0.68, -45);
    this.moonOrb.visible = moonY > -0.12;

    // Compute smooth blend factors
    // daylight: 0 at night, 1 at bright day
    const daylight = THREE.MathUtils.smoothstep(sunY, -0.18, 0.35);
    // twilight: peaks near sunrise (6:00) and sunset (18:00)
    const twilight = Math.exp(-Math.pow((sunY - 0.04) / 0.22, 2));
    const isEvening = h >= 12;

    // Sky & Fog colors
    _skyColor.copy(COLOR_NIGHT_SKY).lerp(COLOR_DAY_SKY, daylight);
    _skyColor.lerp(isEvening ? COLOR_SUNSET_SKY : COLOR_DAWN_SKY, twilight * 0.72);
    (this.scene.background as THREE.Color).copy(_skyColor);

    _fogColor.copy(COLOR_NIGHT_FOG).lerp(COLOR_DAY_FOG, daylight);
    _fogColor.lerp(isEvening ? COLOR_SUNSET_FOG : COLOR_DAWN_FOG, twilight * 0.75);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_fogColor);
      this.scene.fog.density = THREE.MathUtils.lerp(0.0052, 0.0036, daylight);
    }

    // Directional Sun / Moon light
    if (sunY > -0.05) {
      this.sunLight.position.set(sunX * 85, Math.max(14, sunY * 90), 42);
      _sunColor.copy(COLOR_SUN_WARM).lerp(COLOR_SUN_NOON, THREE.MathUtils.smoothstep(sunY, 0.0, 0.5));
      this.sunLight.color.copy(_sunColor);
      this.sunLight.intensity = THREE.MathUtils.lerp(0.35, 2.25, daylight);
    } else {
      // Moonlight from above
      this.sunLight.position.set(moonX * 70, Math.max(22, moonY * 80), 32);
      this.sunLight.color.copy(COLOR_MOON_LIGHT);
      this.sunLight.intensity = 0.58;
    }

    // Hemisphere sky/ground fill
    _hemiSky.copy(COLOR_HEMI_SKY_NIGHT).lerp(COLOR_HEMI_SKY_DAY, daylight);
    _hemiSky.lerp(COLOR_HEMI_SKY_SUNSET, twilight * 0.6);
    _hemiGround.copy(COLOR_HEMI_GROUND_NIGHT).lerp(COLOR_HEMI_GROUND_DAY, daylight);
    _hemiGround.lerp(COLOR_HEMI_GROUND_SUNSET, twilight * 0.5);
    this.hemiLight.color.copy(_hemiSky);
    this.hemiLight.groundColor.copy(_hemiGround);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.36, 0.92, daylight);

    this.rimLight.intensity = THREE.MathUtils.lerp(0.22, 0.45, daylight);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.14, 0.58, daylight);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.95, 1.08, daylight);

    // Night illumination factor (0 in bright day, ramps smoothly from dusk into full night!)
    const nightFactor = 1.0 - THREE.MathUtils.smoothstep(sunY, -0.12, 0.2);

    const {
      windowMaterials,
      lampBulbMaterials,
      lampGlowSprites,
      nightPointLights,
      headlightMaterials,
      taillightMaterials,
      signMaterial,
    } = this.campus.nightRegistry;

    for (const wm of windowMaterials) {
      wm.emissiveIntensity = nightFactor * 1.45;
    }
    for (const bm of lampBulbMaterials) {
      bm.emissiveIntensity = nightFactor * 2.2;
    }
    for (const sp of lampGlowSprites) {
      (sp.material as THREE.SpriteMaterial).opacity = nightFactor * 0.85;
    }
    for (const entry of nightPointLights) {
      entry.light.intensity = nightFactor * entry.maxIntensity;
    }
    for (const hm of headlightMaterials) {
      hm.emissiveIntensity = nightFactor * 2.4;
    }
    for (const tm of taillightMaterials) {
      tm.emissiveIntensity = nightFactor * 1.9;
    }
    signMaterial.emissiveIntensity = 0.08 + nightFactor * 0.72;

    // Stars & Clouds visibility
    (this.campus.stars.material as THREE.PointsMaterial).opacity = Math.max(
      0,
      (nightFactor - 0.25) / 0.75
    );
    for (const c of this.campus.clouds) {
      c.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
          mat.opacity = THREE.MathUtils.lerp(0.28, 0.92, daylight);
        }
      });
    }
  }

  private handleResize() {
    if (this.isDisposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private updatePointer(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerDown(e: PointerEvent) {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  }

  private handlePointerUp(e: PointerEvent) {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    // Ignore orbit/pan drags
    if (dx * dx + dy * dy > 36) return;

    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.campus.clickTargets, false);
    if (hits.length > 0) {
      const locId = hits[0].object.userData.locationId as string | undefined;
      if (locId) {
        this.focusLocation(locId);
        this.callbacks.onSelectLocation(locId);
      }
    }
  }

  private handlePointerMove(e: PointerEvent) {
    const now = performance.now();
    if (now - this.lastHoverCheck < 75) return;
    this.lastHoverCheck = now;

    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.campus.clickTargets, false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  }

  private updateAnimations(dt: number) {
    this.elapsedTime += dt;

    // 1. Waving Thai National Flag
    const posAttr = this.campus.flagMesh.geometry.attributes.position as THREE.BufferAttribute;
    const base = this.campus.flagBasePositions;
    const t = this.elapsedTime * 3.4;
    for (let i = 0; i < posAttr.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const waveFactor = bx / 3.8; // 0 at flagpole, 1 at flying tip
      const zOffset =
        Math.sin(bx * 1.9 - t) * 0.24 * waveFactor +
        Math.cos(by * 1.4 - t * 0.7) * 0.06 * waveFactor;
      posAttr.setZ(i, zOffset);
    }
    posAttr.needsUpdate = true;

    // 2. Cute cars gliding smoothly on Main West Road
    for (const car of this.campus.cars) {
      car.group.position.x += car.direction * car.speed * dt;
      if (car.direction === 1 && car.group.position.x > car.limitX) {
        car.group.position.x = -car.limitX;
      } else if (car.direction === -1 && car.group.position.x < -car.limitX) {
        car.group.position.x = car.limitX;
      }
    }

    // 3. Drifting clouds
    for (const cloud of this.campus.clouds) {
      cloud.group.position.x += cloud.speed * dt;
      if (cloud.group.position.x > cloud.limitX) {
        cloud.group.position.x = -cloud.limitX;
      }
    }

    // 4. Smooth exponential camera fly-to transition
    if (this.isTransitioning) {
      const lambda = 4.8;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.desiredCamPos.x,
        lambda,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        this.desiredCamPos.y,
        lambda,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.desiredCamPos.z,
        lambda,
        dt
      );

      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.desiredTarget.x,
        lambda,
        dt
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.desiredTarget.y,
        lambda,
        dt
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.desiredTarget.z,
        lambda,
        dt
      );

      if (
        this.camera.position.distanceToSquared(this.desiredCamPos) < 0.08 &&
        this.controls.target.distanceToSquared(this.desiredTarget) < 0.04
      ) {
        this.camera.position.copy(this.desiredCamPos);
        this.controls.target.copy(this.desiredTarget);
        this.isTransitioning = false;
      }
    }
  }

  private projectLabels() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    for (let i = 0; i < CAMPUS_LOCATIONS.length; i++) {
      const loc = CAMPUS_LOCATIONS[i];
      const out = this.labelBuffer[i];
      _projVec.set(loc.labelPosition[0], loc.labelPosition[1], loc.labelPosition[2]);
      const dist = this.camera.position.distanceTo(_projVec);
      _projVec.project(this.camera);

      const inFront = _projVec.z >= -1 && _projVec.z <= 1;
      const sx = ((_projVec.x + 1) * 0.5) * w;
      const sy = ((-_projVec.y + 1) * 0.5) * h;

      out.x = sx;
      out.y = sy;
      out.distance = dist;
      out.visible =
        inFront && sx > -80 && sx < w + 80 && sy > -40 && sy < h + 40;
    }

    this.callbacks.onUpdateLabels(this.labelBuffer);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.isDisposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(now: number) {
    if (this.isDisposed) return;
    const dt = Math.min(0.1, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    this.updateAnimations(dt);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.projectLabels();

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = requestAnimationFrame((ts) => this.tick(ts));
    }
  }

  public dispose() {
    this.isDisposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.boundResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.boundPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.boundPointerUp);
    this.renderer.domElement.removeEventListener('pointermove', this.boundPointerMove);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);

    this.controls.dispose();
    this.envTexture.dispose();

    for (const g of this.campus.disposables.geometries) g.dispose();
    for (const m of this.campus.disposables.materials) m.dispose();
    for (const t of this.campus.disposables.textures) t.dispose();

    this.sunOrb.geometry.dispose();
    (this.sunOrb.material as THREE.Material).dispose();
    this.moonOrb.geometry.dispose();
    (this.moonOrb.material as THREE.Material).dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
