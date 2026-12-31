// The room the 3D figures stand in: one canvas for the whole app, moved to whichever figure is on top.
import {
  DirectionalLight,
  HemisphereLight,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene as Room,
  ShadowMaterial,
  WebGLRenderer,
} from 'three';
import type { Point } from '../body';
import type { Scene } from '../scene';
import { Person, v, type BodyInfo, type Look } from './person';
import { scaleOf, setPose } from './pose';
import { Props } from './props';
import { read } from './read';
import { TUNE } from './tune';

export type Sex = 'male' | 'female';
const LOOKS: Record<Sex, Look> = {
  male: { skin: 0xc98d68, shirt: 0xe9ece6, shorts: 0x25425c, shoe: 0x1d2b31, hair: 0x2a1a14 },
  female: { skin: 0x8d5a3f, shirt: 0xe9ece6, shorts: 0x25425c, shoe: 0x1d2b31, hair: 0x1c1210, bun: true },
};
const LENS = 26;
export const USUAL_VIEW = 55;

const unzip = async (path: string) => {
  const response = await fetch(path);
  if (!response.ok || !response.body) throw new Error(`${path}: ${response.status}`);
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
};

interface Framing {
  middle: Point;
  half: Point;
}

export class Stage {
  readonly canvas = document.createElement('canvas');
  private renderer = new WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
  private room = new Room();
  private camera = new PerspectiveCamera(LENS, 1, 0.1, 30);
  private props = new Props();
  private people: Partial<Record<Sex, Person>> = {};
  private framing = new Map<string, Framing>();
  private size = '';
  /** Lowered on phones that can't keep up. */
  sharpness = 2;

  constructor() {
    const { renderer, room } = this;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    room.add(new HemisphereLight(0xffffff, 0x9db5aa, 1.7));
    const sun = new DirectionalLight(0xffffff, 2);
    sun.position.set(-1.6, 3.4, 2.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -1.7, right: 1.7, top: 2.2, bottom: -1.2, near: 0.5, far: 9 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 5;
    room.add(sun, this.props.group);
    // Only the shadows show, so the floor suits a light or dark screen.
    const floor = new Mesh(new PlaneGeometry(12, 12), new ShadowMaterial({ opacity: 0.2 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    room.add(floor);
  }

  async load(sex: Sex) {
    if (this.people[sex]) return;
    const [info, shape, faces] = await Promise.all([
      fetch(`/body/${sex}.json`).then((r) => r.json() as Promise<BodyInfo>),
      unzip(`/body/${sex}.bin`),
      unzip('/body/faces.bin'),
    ]);
    const person = new Person(info, shape, faces, LOOKS[sex]);
    this.people[sex] = person;
    this.room.add(person.mesh);
  }

  /** How much room an exercise needs, from start to end, so the camera never has to move. */
  private frame(id: string, scene: Scene): Framing {
    const known = this.framing.get(id);
    if (known) return known;
    const points: Point[] = [[MIDDLE_X, FLOOR_Y]];
    const both = scene.phases.some((phase) => phase.to < 0);
    for (const p of both ? [-1, -0.5, 0, 0.5, 1] : [0, 0.5, 1]) {
      const { pose, far, front, parts } = read(scene, p);
      if (pose && far)
        for (const { shoulder, hip, knee, ankle, hand, elbow } of [pose, far]) {
          // The head reaches past the shoulders.
          const [dx, dy] = [(shoulder[0] - hip[0]) / 96, (shoulder[1] - hip[1]) / 96];
          points.push([shoulder[0] + dx * 66, shoulder[1] + dy * 66], hip, knee, ankle, hand, elbow);
        }
      if (front)
        points.push([front.neck[0], front.neck[1] - 66], ...front.hands, ...front.elbows, ...front.ankles);
      for (const part of parts) {
        if (part.kind === 'stack') points.push([part.x + 20, 120], [part.x - 20, 120]);
        if (part.kind === 'shape' && part.paint === 'frame' && part.points.length <= 5)
          points.push(...part.points.filter(([, y]) => y > 20));
        if (part.kind === 'bench') points.push([part.from, part.top], [part.to, part.top]);
      }
    }
    const [xs, ys] = [points.map((q) => q[0]), points.map((q) => q[1])];
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const framing: Framing = {
      middle: [(left + right) / 2, (top + bottom) / 2],
      half: [(right - left) / 2 + 12, (bottom - top) / 2 + 12],
    };
    this.framing.set(id, framing);
    return framing;
  }

  /** Draws one moment. `turn` is how far someone has turned the figure, in degrees. */
  draw(id: string, scene: Scene, sex: Sex, p: number, effort: number, turn: number, tilt = 9) {
    const person = this.people[sex];
    if (!person) return;
    const [width, height] = [this.canvas.clientWidth || 390, this.canvas.clientHeight || 290];
    const aspect = width / height;
    const size = `${width} ${height} ${this.sharpness}`;
    if (size !== this.size) {
      this.size = size;
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.sharpness));
      this.renderer.setSize(width, height, false);
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }
    for (const other of Object.values(this.people)) other.mesh.visible = other === person;
    const tune = TUNE[id] ?? {};
    const reading = read(scene, p);
    setPose(person, this.props, reading, tune, p);
    person.light(scene.muscles, 0.45 + 0.5 * effort);

    const s = scaleOf(person);
    const { middle, half } = this.frame(id, scene);
    const front = !!reading.front;
    const yaw = (((tune.view ?? (front ? 22 : USUAL_VIEW)) + turn) * Math.PI) / 180;
    const lift = (tilt * Math.PI) / 180;
    const [along, side] = front ? [Math.cos(yaw), Math.sin(yaw)] : [Math.sin(yaw), Math.cos(yaw)];
    const across = half[0] * s * Math.max(0.55, Math.abs(along)) + 0.42 * Math.abs(side);
    const lens = Math.tan((LENS * Math.PI) / 360);
    const away = Math.max((half[1] * s) / lens, across / lens / aspect) + 0.45;
    const [mx, my] = middle;
    const center = front
      ? v((mx - MIDDLE_X) * s, (FLOOR_Y - my) * s, 0.1)
      : v(0, (FLOOR_Y - my) * s, (mx - MIDDLE_X) * s);
    this.camera.position
      .set(-Math.sin(yaw) * Math.cos(lift), Math.sin(lift), Math.cos(yaw) * Math.cos(lift))
      .multiplyScalar(away)
      .add(center);
    this.camera.lookAt(center);
    this.renderer.render(this.room, this.camera);
  }
}
const MIDDLE_X = 225;
const FLOOR_Y = 313;
