import {
	AdditiveBlending,
	AmbientLight,
	BoxGeometry,
	BufferGeometry,
	CanvasTexture,
	Color as ThreeColor,
	DirectionalLight,
	DoubleSide,
	EdgesGeometry,
	Float32BufferAttribute,
	Group,
	IcosahedronGeometry,
	LineBasicMaterial,
	LineSegments,
	Mesh,
	MeshBasicMaterial,
	MeshLambertMaterial,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	ShaderMaterial,
	Shape,
	ShapeGeometry,
	SphereGeometry,
	Sprite,
	SpriteMaterial,
	Vector3,
	type Material,
	type Object3D,
} from 'three';

/** Maximum strips the shaders support. */
export const MAX_SCENE_STRIPS = 8;

/** Physical layout of one strip, as the scene needs it. */
export interface SceneStrip {
	lengthIn: number;
	enabled: boolean;
	/** Shown next to the light bar (hero quality only). */
	label?: string;
}

export type Rgb = readonly [number, number, number];

const TANK_H = 1.7;
const TANK_D = 1.5;
const SAND_Y = 0.12;

/** Small deterministic PRNG (mulberry32). */
function rng(seed: number): () => number {
	let a = (seed * 2654435761) >>> 0 || 1;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

// ---------------------------------------------------------------- shaders
const SAND_VERT = /* glsl */ `
varying vec3 vPos;
varying float vShade;
void main() {
	vec4 wp = modelMatrix * vec4(position, 1.0);
	vPos = wp.xyz;
	vShade = 0.85 + 0.15 * clamp(normal.y, 0.0, 1.0);
	gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const SAND_FRAG = /* glsl */ `
#define MAX_STRIPS ${MAX_SCENE_STRIPS}
uniform float uTime;
uniform vec3 uLight[MAX_STRIPS];
uniform float uLightZ[MAX_STRIPS];
uniform int uCount;
uniform vec3 uAmbient;
uniform vec3 uSand;
uniform float uSpread;
varying vec3 vPos;
varying float vShade;

// Tileable water caustic (sum of rotated sines).
float caustic(vec2 uv, float t) {
	vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
	vec2 i = p;
	float c = 1.0;
	const float inten = 0.005;
	for (int n = 0; n < 4; n++) {
		float tt = t * (1.0 - (3.5 / float(n + 1)));
		i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
		c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
	}
	c /= 4.0;
	c = 1.17 - pow(c, 1.4);
	return clamp(pow(abs(c), 8.0), 0.0, 2.0);
}

void main() {
	vec3 light = vec3(0.0);
	for (int k = 0; k < MAX_STRIPS; k++) {
		if (k >= uCount) break;
		float d = (vPos.z - uLightZ[k]) / uSpread;
		light += uLight[k] * (0.45 + 0.75 * exp(-d * d));
	}
	float lum = dot(light, vec3(0.2126, 0.7152, 0.0722));
	float cs = caustic(vPos.xz * 0.55, uTime * 0.45) + 0.5 * caustic(vPos.xz * 0.9 + 3.1, uTime * 0.6);
	vec3 col = uSand * vShade * (uAmbient + light * (0.55 + 0.55 * cs * clamp(lum * 1.5, 0.15, 1.0)));
	gl_FragColor = vec4(col, 1.0);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;

const RAY_VERT = /* glsl */ `
varying vec2 vUv;
varying float vX;
void main() {
	vUv = uv;
	vX = position.x;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const RAY_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uSeed;
varying vec2 vUv;
varying float vX;
void main() {
	float top = pow(vUv.y, 1.6);
	float edge = sin(3.14159265 * clamp(vUv.x, 0.0, 1.0));
	float streak = 0.55 + 0.25 * sin(vX * 9.0 + uTime * 0.7 + uSeed) + 0.2 * sin(vX * 23.0 - uTime * 1.1 + uSeed * 2.0);
	float a = top * edge * streak;
	gl_FragColor = vec4(uColor * a, 1.0);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;

const WATER_VERT = /* glsl */ `
varying vec3 vPos;
void main() {
	vec4 wp = modelMatrix * vec4(position, 1.0);
	vPos = wp.xyz;
	gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const WATER_FRAG = /* glsl */ `
uniform vec3 uTint;
uniform vec3 uDeep;
uniform float uHeight;
varying vec3 vPos;
void main() {
	float h = clamp(vPos.y / uHeight, 0.0, 1.0);
	vec3 col = uDeep + uTint * (0.35 + 0.65 * h);
	float a = mix(0.42, 0.22, h);
	gl_FragColor = vec4(col, a);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;

const SURFACE_FRAG = /* glsl */ `
uniform vec3 uTint;
uniform float uTime;
varying vec3 vPos;
void main() {
	float w = sin(vPos.x * 7.0 + uTime * 1.3) * sin(vPos.z * 9.0 - uTime * 1.1) + 0.6 * sin((vPos.x + vPos.z) * 13.0 + uTime * 2.0);
	float hl = smoothstep(0.7, 1.5, w);
	gl_FragColor = vec4(uTint * (0.12 + 0.6 * hl), 1.0);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;

// ---------------------------------------------------------------- geometry helpers
/** Open frustum "light wedge": 4 side quads from a narrow top rectangle to a wider bottom one. */
function wedgeGeometry(lenTop: number, wTop: number, lenBot: number, wBot: number, height: number): BufferGeometry {
	const t = [
		[-lenTop / 2, 0, wTop / 2],
		[lenTop / 2, 0, wTop / 2],
		[lenTop / 2, 0, -wTop / 2],
		[-lenTop / 2, 0, -wTop / 2],
	];
	const b = [
		[-lenBot / 2, -height, wBot / 2],
		[lenBot / 2, -height, wBot / 2],
		[lenBot / 2, -height, -wBot / 2],
		[-lenBot / 2, -height, -wBot / 2],
	];
	const pos: number[] = [];
	const uv: number[] = [];
	for (let s = 0; s < 4; s++) {
		const n = (s + 1) % 4;
		const quad = [b[s], b[n], t[n], b[s], t[n], t[s]];
		const quv = [
			[0, 0],
			[1, 0],
			[1, 1],
			[0, 0],
			[1, 1],
			[0, 1],
		];
		quad.forEach((p, k) => {
			pos.push(p[0], p[1], p[2]);
			uv.push(quv[k][0], quv[k][1]);
		});
	}
	const g = new BufferGeometry();
	g.setAttribute('position', new Float32BufferAttribute(pos, 3));
	g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
	return g;
}

/** Curved plant blade, base at y = 0. */
function bladeGeometry(height: number, width: number, bend: number): BufferGeometry {
	const g = new PlaneGeometry(width, height, 1, 6);
	g.translate(0, height / 2, 0);
	const p = g.getAttribute('position');
	for (let i = 0; i < p.count; i++) {
		const y = p.getY(i) / height;
		p.setX(i, p.getX(i) * (1 - 0.75 * y) + bend * y * y);
	}
	g.computeVertexNormals();
	return g;
}

interface Fish {
	group: Group;
	tail: Mesh;
	cx: number;
	cy: number;
	cz: number;
	ax: number;
	az: number;
	ay: number;
	w: number;
	phase: number;
	phase2: number;
}

interface Blade {
	mesh: Mesh;
	lean: number;
	phase: number;
	amp: number;
}

interface StripVisual {
	bar: Mesh<BoxGeometry, MeshBasicMaterial>;
	ray: Mesh<BufferGeometry, ShaderMaterial>;
	z: number;
}

/**
 * One aquarium scene: glass box, tinted water volume, sand with caustics, plants, rocks,
 * fish, a light bar + additive light wedge per strip. Plain three.js; no renderer.
 * Drive it with update() once per rendered frame.
 */
export class TankScene {
	readonly scene = new Scene();
	readonly camera = new PerspectiveCamera(32, 16 / 10, 0.05, 60);
	/** Extra yaw (radians) applied by user drag. */
	yaw = 0;
	/** Slow automatic camera orbit. When off the camera holds still (drag still works). */
	autoRotate = true;
	/** Orbit clock (s): only advances while autoRotate is on, so toggling never jumps. */
	private orbitT = 0;
	private lastUpdateT: number | null = null;

	private readonly root = new Group();
	private readonly ambient = new AmbientLight(0xffffff, 0.02);
	private readonly sun = new DirectionalLight(0xffffff, 0);
	private readonly sandMat: ShaderMaterial;
	private readonly waterMat: ShaderMaterial;
	private readonly surfaceMat: ShaderMaterial;
	private readonly frameMat = new LineBasicMaterial({ color: 0x9fd8ee, transparent: true, opacity: 0.35 });
	private fish: Fish[] = [];
	private blades: Blade[] = [];
	private strips: StripVisual[] = [];
	private layoutKey = '';
	private tankL = 4;
	private aspect = 1.6;
	private readonly lightTotal = new Vector3();
	private readonly tmpColor = new ThreeColor();
	private readonly deep = new ThreeColor(0.003, 0.01, 0.018);
	private readonly bg = new ThreeColor(0.012, 0.03, 0.05);

	constructor(
		private readonly seed: number,
		private readonly hero: boolean,
	) {
		this.scene.background = this.bg.clone();
		this.scene.add(this.ambient, this.sun, this.sun.target, this.root);
		this.sandMat = new ShaderMaterial({
			vertexShader: SAND_VERT,
			fragmentShader: SAND_FRAG,
			uniforms: {
				uTime: { value: 0 },
				uLight: { value: Array.from({ length: MAX_SCENE_STRIPS }, () => new Vector3()) },
				uLightZ: { value: new Array<number>(MAX_SCENE_STRIPS).fill(0) },
				uCount: { value: 0 },
				uAmbient: { value: new Vector3(0.012, 0.016, 0.026) },
				uSand: { value: new Vector3(0.78, 0.68, 0.5) },
				uSpread: { value: 0.5 },
			},
		});
		this.waterMat = new ShaderMaterial({
			vertexShader: WATER_VERT,
			fragmentShader: WATER_FRAG,
			transparent: true,
			depthWrite: false,
			uniforms: { uTint: { value: new Vector3() }, uDeep: { value: new Vector3(0.004, 0.014, 0.024) }, uHeight: { value: TANK_H } },
		});
		this.surfaceMat = new ShaderMaterial({
			vertexShader: WATER_VERT,
			fragmentShader: SURFACE_FRAG,
			transparent: true,
			depthWrite: false,
			blending: AdditiveBlending,
			side: DoubleSide,
			uniforms: { uTint: { value: new Vector3() }, uTime: { value: 0 } },
		});
	}

	/** (Re)build the tank when the strip layout changes. Cheap no-op otherwise. */
	setLayout(strips: SceneStrip[]): void {
		const key = strips.map((s) => `${s.lengthIn}:${s.enabled ? 1 : 0}:${s.label ?? ''}`).join(',');
		if (key === this.layoutKey) return;
		this.layoutKey = key;
		const maxLen = strips.reduce((m, s) => Math.max(m, s.lengthIn || 48), 0) || 48;
		this.tankL = Math.min(4.8, Math.max(1.6, maxLen / 12));
		this.rebuild(strips);
		this.frameCamera();
	}

	setAspect(aspect: number): void {
		if (Math.abs(aspect - this.aspect) < 1e-3) return;
		this.aspect = aspect;
		this.frameCamera();
	}

	/**
	 * Advance one frame.
	 * @param timeS   animation clock, seconds
	 * @param emitted linear RGB each strip emits (same order as setLayout strips)
	 */
	update(timeS: number, emitted: Rgb[]): void {
		const n = this.strips.length;
		const norm = 1.6 / Math.max(1, n);
		this.lightTotal.set(0, 0, 0);
		const uLight = this.sandMat.uniforms['uLight'].value as Vector3[];
		const uLightZ = this.sandMat.uniforms['uLightZ'].value as number[];
		for (let i = 0; i < n; i++) {
			const sv = this.strips[i];
			const e = emitted[i] ?? [0, 0, 0];
			const r = Math.max(0, e[0]);
			const g = Math.max(0, e[1]);
			const b = Math.max(0, e[2]);
			this.lightTotal.x += r * norm;
			this.lightTotal.y += g * norm;
			this.lightTotal.z += b * norm;
			if (i < MAX_SCENE_STRIPS) {
				uLight[i].set(r * norm, g * norm, b * norm);
				uLightZ[i] = sv.z;
			}
			// Light bar: hue at full saturation, brightness follows output (dark gray when off).
			const m = Math.max(r, g, b);
			const lvl = Math.min(1, m);
			const k = m > 1e-4 ? (0.25 + 0.75 * Math.sqrt(lvl)) / m : 0;
			sv.bar.material.color.setRGB(0.03 + r * k, 0.035 + g * k, 0.04 + b * k);
			(sv.ray.material.uniforms['uColor'].value as Vector3).set(r * 0.22, g * 0.22, b * 0.22);
			sv.ray.material.uniforms['uTime'].value = timeS;
		}
		this.sandMat.uniforms['uCount'].value = Math.min(n, MAX_SCENE_STRIPS);
		this.sandMat.uniforms['uTime'].value = timeS;
		this.surfaceMat.uniforms['uTime'].value = timeS;

		const L = this.lightTotal;
		this.sun.color.setRGB(Math.min(4, L.x), Math.min(4, L.y), Math.min(4, L.z));
		this.sun.intensity = 1.6;
		this.ambient.color.setRGB(0.02 + L.x * 0.22, 0.025 + L.y * 0.25, 0.04 + L.z * 0.28);
		this.ambient.intensity = 1;
		(this.waterMat.uniforms['uTint'].value as Vector3).set(L.x * 0.05, L.y * 0.09, L.z * 0.11);
		(this.surfaceMat.uniforms['uTint'].value as Vector3).set(L.x * 0.5, L.y * 0.55, L.z * 0.6);
		this.frameMat.color.setRGB(0.25 + Math.min(1, L.x) * 0.5, 0.35 + Math.min(1, L.y) * 0.5, 0.42 + Math.min(1, L.z) * 0.5);
		const bgk = 0.04;
		(this.scene.background as ThreeColor).setRGB(this.bg.r + L.x * bgk * 0.4, this.bg.g + L.y * bgk * 0.6, this.bg.b + L.z * bgk);

		this.animateLife(timeS);
		const dt = this.lastUpdateT === null ? 0 : Math.min(0.25, Math.max(0, timeS - this.lastUpdateT));
		this.lastUpdateT = timeS;
		if (this.autoRotate) this.orbitT += dt;
		this.frameCamera(this.orbitT);
	}

	dispose(): void {
		this.disposeTree(this.root);
		this.sandMat.dispose();
		this.waterMat.dispose();
		this.surfaceMat.dispose();
		this.frameMat.dispose();
	}

	// ------------------------------------------------------------ internals
	private frameCamera(timeS = 0): void {
		const L = this.tankL;
		const fov = (this.camera.fov * Math.PI) / 180;
		const tanH = Math.tan(fov / 2);
		const fitW = (L * 0.66 + 0.25) / (tanH * this.aspect);
		const fitH = (TANK_H * 0.68 + 0.15) / tanH;
		const dist = Math.max(fitW, fitH) * (this.hero ? 1.05 : 1.0);
		// gentle orbit + bob; smaller on cards
		const orbit = Math.sin(timeS * 0.07) * (this.hero ? 0.22 : 0.12);
		const yaw = 0.42 + this.yaw + orbit;
		const pitch = 0.2 + Math.sin(timeS * 0.11) * (this.hero ? 0.025 : 0.012);
		this.camera.aspect = this.aspect;
		this.camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, TANK_H * 0.5 + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
		this.camera.lookAt(0, TANK_H * 0.47, 0);
		this.camera.updateProjectionMatrix();
	}

	private rebuild(strips: SceneStrip[]): void {
		this.disposeTree(this.root);
		this.root.clear();
		this.fish = [];
		this.blades = [];
		this.strips = [];
		const rand = rng(this.seed);
		const L = this.tankL;
		const D = TANK_D;
		const H = TANK_H;

		// sand bed with gentle dunes
		const sandGeo = new PlaneGeometry(L - 0.02, D - 0.02, Math.round(L * 14), 22);
		sandGeo.rotateX(-Math.PI / 2);
		const sp = sandGeo.getAttribute('position');
		const ph1 = rand() * 6;
		const ph2 = rand() * 6;
		for (let i = 0; i < sp.count; i++) {
			const x = sp.getX(i);
			const z = sp.getZ(i);
			const back = (0.5 - z / D) * 0.12; // sand slopes up toward the back
			sp.setY(i, SAND_Y + back + 0.03 * Math.sin(x * 2.3 + ph1) * Math.cos(z * 3.1 + ph2) + 0.012 * Math.sin(x * 7.0 + z * 5.0));
		}
		sandGeo.computeVertexNormals();
		this.sandMat.uniforms['uSpread'].value = Math.max(0.35, D / Math.max(1, strips.length));
		this.root.add(new Mesh(sandGeo, this.sandMat));

		// rocks
		const rockCount = 3 + Math.floor(rand() * 4);
		for (let r = 0; r < rockCount; r++) {
			const geo = new IcosahedronGeometry(1, 1);
			const p = geo.getAttribute('position');
			for (let i = 0; i < p.count; i++) {
				const j = 0.75 + rand() * 0.4;
				p.setXYZ(i, p.getX(i) * j, p.getY(i) * j, p.getZ(i) * j);
			}
			geo.computeVertexNormals();
			const gray = 0.25 + rand() * 0.25;
			const mat = new MeshLambertMaterial({ color: new ThreeColor(gray * 1.05, gray, gray * 0.9), flatShading: true });
			const m = new Mesh(geo, mat);
			const s = 0.12 + rand() * 0.2;
			m.scale.set(s * (1 + rand() * 0.8), s * (0.6 + rand() * 0.5), s * (0.8 + rand() * 0.5));
			m.position.set((rand() - 0.5) * (L - 0.6), SAND_Y + 0.05, (rand() - 0.65) * (D - 0.5));
			m.rotation.set(rand(), rand() * 6, rand());
			this.root.add(m);
		}

		// plants
		const plantCount = 3 + Math.floor(rand() * 4);
		for (let p = 0; p < plantCount; p++) {
			const px = (rand() - 0.5) * (L - 0.4);
			const pz = -D / 2 + 0.2 + rand() * (D * 0.55);
			const tall = 0.5 + rand() * 0.9;
			const hue = 0.24 + rand() * 0.12;
			const red = rand() < 0.2;
			const blades = 4 + Math.floor(rand() * 6);
			for (let b = 0; b < blades; b++) {
				const h = tall * (0.55 + rand() * 0.45) * H * 0.55;
				const geo = bladeGeometry(h, 0.045 + rand() * 0.04, (rand() - 0.5) * 0.25);
				const col = new ThreeColor().setHSL(red ? 0.98 + rand() * 0.03 : hue, 0.55 + rand() * 0.3, 0.22 + rand() * 0.18);
				const mesh = new Mesh(geo, new MeshLambertMaterial({ color: col, side: DoubleSide }));
				mesh.position.set(px + (rand() - 0.5) * 0.15, SAND_Y + 0.03, pz + (rand() - 0.5) * 0.15);
				mesh.rotation.y = rand() * Math.PI * 2;
				const lean = (rand() - 0.5) * 0.35;
				mesh.rotation.z = lean;
				this.root.add(mesh);
				this.blades.push({ mesh, lean, phase: rand() * 6.28, amp: 0.05 + rand() * 0.07 });
			}
		}

		// fish (shared geometry per tank)
		const bodyGeo = new SphereGeometry(1, 12, 8);
		const tailShape = new Shape();
		tailShape.moveTo(0, 0);
		tailShape.lineTo(-0.09, 0.055);
		tailShape.lineTo(-0.075, 0);
		tailShape.lineTo(-0.09, -0.055);
		tailShape.lineTo(0, 0);
		const tailGeo = new ShapeGeometry(tailShape);
		const palette = [0x2fd2ff, 0xff7a2f, 0xffd23a, 0xf2f6ff, 0xff4f6d, 0x7cff9a, 0xb48cff];
		const fishCount = 4 + Math.floor(rand() * 5);
		for (let f = 0; f < fishCount; f++) {
			const col = new ThreeColor(palette[Math.floor(rand() * palette.length)]);
			const mat = new MeshLambertMaterial({ color: col, emissive: col.clone().multiplyScalar(0.06), side: DoubleSide });
			const size = 0.7 + rand() * 0.6;
			const body = new Mesh(bodyGeo, mat);
			body.scale.set(0.13 * size, 0.055 * size, 0.032 * size);
			const tail = new Mesh(tailGeo, mat);
			tail.position.x = -0.11 * size;
			tail.scale.setScalar(size);
			const group = new Group();
			group.add(body, tail);
			this.root.add(group);
			this.fish.push({
				group,
				tail,
				cx: (rand() - 0.5) * L * 0.2,
				cy: SAND_Y + 0.35 + rand() * (H - 0.8),
				cz: (rand() - 0.5) * D * 0.3,
				ax: L / 2 - 0.35 - rand() * L * 0.15,
				az: D / 2 - 0.3 - rand() * 0.2,
				ay: 0.05 + rand() * 0.12,
				w: (0.12 + rand() * 0.15) * (rand() < 0.5 ? -1 : 1),
				phase: rand() * 6.28,
				phase2: rand() * 6.28,
			});
		}

		// glass + frame
		const glassGeo = new BoxGeometry(L, H, D);
		glassGeo.translate(0, H / 2, 0);
		const glass = new Mesh(
			glassGeo,
			new MeshBasicMaterial({ color: 0x9fe0ff, transparent: true, opacity: 0.045, depthWrite: false, side: DoubleSide }),
		);
		glass.renderOrder = 3;
		const frame = new LineSegments(new EdgesGeometry(glassGeo), this.frameMat);
		this.root.add(frame, glass);

		// water volume + surface
		const wH = H * 0.92;
		const waterGeo = new BoxGeometry(L - 0.02, wH, D - 0.02);
		waterGeo.translate(0, wH / 2, 0);
		const water = new Mesh(waterGeo, this.waterMat);
		water.renderOrder = 1;
		this.waterMat.uniforms['uHeight'].value = wH;
		const surfGeo = new PlaneGeometry(L - 0.02, D - 0.02, 1, 1);
		surfGeo.rotateX(-Math.PI / 2);
		surfGeo.translate(0, wH, 0);
		const surface = new Mesh(surfGeo, this.surfaceMat);
		surface.renderOrder = 2;
		this.root.add(water, surface);

		// lid housing + per-strip bars and light wedges (index 0 = front)
		const lid = new Mesh(new BoxGeometry(L + 0.04, 0.05, D + 0.04), new MeshLambertMaterial({ color: 0x0b1620 }));
		lid.position.y = H + 0.03;
		this.root.add(lid);
		const n = strips.length;
		strips.forEach((s, i) => {
			const z = n <= 1 ? 0 : D * 0.34 - (i * (D * 0.68)) / (n - 1);
			const len = Math.min(L - 0.08, ((s.lengthIn || 48) / 12) * (L / Math.max(1.6, L)));
			const bar = new Mesh(new BoxGeometry(len, 0.03, 0.07), new MeshBasicMaterial({ color: 0x111111, toneMapped: false }));
			bar.position.set(0, H + 0.07, z);
			const ray = new Mesh(
				wedgeGeometry(len * 0.98, 0.06, len * 1.04, Math.min(0.9, D / Math.max(1, n) + 0.35), wH - SAND_Y),
				new ShaderMaterial({
					vertexShader: RAY_VERT,
					fragmentShader: RAY_FRAG,
					transparent: true,
					depthWrite: false,
					blending: AdditiveBlending,
					side: DoubleSide,
					uniforms: { uColor: { value: new Vector3() }, uTime: { value: 0 }, uSeed: { value: i * 1.7 + this.seed } },
				}),
			);
			ray.position.set(0, wH, z);
			ray.renderOrder = 4;
			ray.visible = s.enabled;
			this.root.add(bar, ray);
			// labels line up past the lid's right end, stacked upward front -> back so they never overlap
			if (this.hero && s.label) this.root.add(labelSprite(`${i + 1}. ${s.label}`, L / 2 + 0.06, H + 0.1 + i * 0.09, z));
			this.strips.push({ bar, ray, z });
		});

		this.sun.position.set(0.4, H + 3, 0.6);
		this.sun.target.position.set(0, 0, 0);
	}

	private animateLife(t: number): void {
		for (const b of this.blades) b.mesh.rotation.z = b.lean + Math.sin(t * 0.9 + b.phase) * b.amp;
		for (const f of this.fish) {
			const a = t * f.w + f.phase;
			const x = f.cx + f.ax * Math.sin(a);
			const z = f.cz + f.az * Math.sin(2 * a + f.phase2) * 0.6;
			const y = f.cy + f.ay * Math.sin(a * 1.7 + f.phase2);
			const dx = f.ax * Math.cos(a) * f.w;
			const dz = f.az * 1.2 * Math.cos(2 * a + f.phase2) * f.w;
			const dy = f.ay * 1.7 * Math.cos(a * 1.7 + f.phase2) * f.w;
			f.group.position.set(x, y, z);
			f.group.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, Math.hypot(dx, dz)) * 0.6);
			f.tail.rotation.y = Math.sin(t * 9 + f.phase) * 0.45;
		}
	}

	private disposeTree(o: Object3D): void {
		const shared = new Set<Material>([this.sandMat, this.waterMat, this.surfaceMat, this.frameMat]);
		const geos = new Set<BufferGeometry>();
		const mats = new Set<Material>();
		o.traverse((c) => {
			const m = c as Partial<Mesh>;
			if (m.geometry) geos.add(m.geometry as BufferGeometry);
			if (m.material)
				for (const x of Array.isArray(m.material) ? m.material : [m.material])
					if (!shared.has(x)) {
						mats.add(x);
						(x as SpriteMaterial).map?.dispose();
					}
		});
		geos.forEach((g) => g.dispose());
		mats.forEach((m) => m.dispose());
	}
}

/** Small text label (strip name) as a camera-facing sprite, anchored at its left edge. */
function labelSprite(text: string, x: number, y: number, z: number): Sprite {
	const c = document.createElement('canvas');
	const ctx = c.getContext('2d')!;
	const font = '500 28px Inter, system-ui, sans-serif';
	ctx.font = font;
	const w = Math.ceil(ctx.measureText(text).width) + 20;
	c.width = w;
	c.height = 40;
	ctx.font = font;
	ctx.fillStyle = 'rgba(4, 14, 24, 0.72)';
	ctx.beginPath();
	ctx.roundRect(0, 0, w, 40, 10);
	ctx.fill();
	ctx.fillStyle = '#cfe9f5';
	ctx.textBaseline = 'middle';
	ctx.fillText(text, 10, 21);
	const tex = new CanvasTexture(c);
	const sprite = new Sprite(new SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false }));
	const h = 0.075;
	sprite.scale.set((h * w) / 40, h, 1);
	sprite.center.set(0, 0.5);
	sprite.position.set(x, y, z);
	sprite.renderOrder = 10;
	return sprite;
}
