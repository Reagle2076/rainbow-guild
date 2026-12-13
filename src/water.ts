import * as THREE from 'three';

// [z, centre, d(centre)/dz, radius, d(radius)/dz]. Shared by the bank and the water.
const course = [
  [-5.35, 5.00,  0.98, 0.80, 0.080],
  [-3.00, 7.10,  0.50, 1.28, 0.075],
  [-0.60, 7.83,  0.08, 0.92, 0.000],
  [ 0.00, 7.85,  0.00, 0.97, 0.150],
  [ 2.70, 7.15, -0.38, 1.33, 0.000],
  [ 5.85, 6.45,  0.00, 1.09, 0.000],
] as const;

function sampleCourse(z: number, field: 1 | 3): number {
  if (z <= course[0][0]) return course[0][field];
  for (let i = 1; i < course.length; ++i) {
    const b = course[i];
    if (z > b[0]) continue;
    const a = course[i - 1];
    const dz = b[0] - a[0], k = (z - a[0]) / dz, w = 1 - k;
    return a[field] + (b[field] - a[field]) * k * k * (3 - 2 * k)
      + dz * w * k * (w * a[field + 1] - k * b[field + 1]);
  }
  return course[course.length - 1][field];
}

export function streamX(z: number): number { return sampleCourse(z, 1); }
export function streamRadius(z: number): number { return sampleCourse(z, 3); }

const head = course[0][0], lip = 5.85, surface = -0.12;

// Each strip is parameterised by lane and distance travelled. The lip vertices
// are shared in world space so the fall follows the last cross section exactly.
function ribbon(falling: boolean) {
  const across = falling ? 40 : 8, along = falling ? 45 : 110;
  const vertices: number[] = [], uv: number[] = [], indices: number[] = [];
  for (let j = 0; j <= along; j++) {
    const t = j / along;
    for (let i = 0; i <= across; i++) {
      const lane = 2 * i / across - 1;
      if (falling) {
        const x = streamX(lip) + lane * (streamRadius(lip) + .12 - .24 * (1 - Math.exp(-7 * t)));
        const y = surface - 10.3 * t * t;
        const z = lip + (1 - Math.exp(-5.3 * t)) * .96 + t * (.45 + .075 * Math.sin(14 * lane) - .18 * lane * lane);
        vertices.push(x, y, z);
        uv.push(lane, t);
      } else {
        const z = THREE.MathUtils.lerp(head - .1, lip, t);
        vertices.push(streamX(z) + lane * (streamRadius(z) + .12), surface, z);
        uv.push(lane, z);
      }
      if (j === along || i === across) continue;
      const a = j * (across + 1) + i, b = a + across + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  return geo;
}

const vertex = /* glsl */ `
  varying vec2 v;
  void main() {
    v = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

const common = /* glsl */ `
  uniform float seconds;
  varying vec2 v;
  const vec3 foam = vec3(.82,1.,.992);
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float n(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
               mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  float line(float d, float width) {
    return 1.-smoothstep(width,width+max(.002,fwidth(d)),abs(d));
  }
`;

const river = common + /* glsl */ `
  float ripple(vec2 p, float t) {
    float k = fract(t);
    return line(length(p) - k*.47, .013) * smoothstep(.0,.16,k) * (1.-k);
  }
  void main() {
    float x = v.x, z = v.y, t = seconds;
    float wave = n(vec2(x*2.35 + t*.15, (z-t*.58)*2.1));
    float current = n(vec2(x*3.3 - t*.11, (z-t*.94)*.85));
    float crest = smoothstep(5.25,5.86,z);
    float edge = abs(x) + .09*(wave-.5);
    vec3 c = mix(vec3(.012,.35,.64),vec3(.018,.63,.79), .12 + .68*wave + .20*current);
    c = mix(c, vec3(.19,.85,.75), .79*smoothstep(.22,.96,edge));
    c = mix(c, vec3(.031,.48,.56), .7*smoothstep(.82,.98,edge));

    // Narrow, offset bands at the bank and scattered ribbons of reflected sky.
    float waterline = line(edge-.852,.01) * smoothstep(.17,.61,current);
    waterline += .42*line(edge-.70+.08*current,.005)*smoothstep(.46,.79,wave);
    vec2 d = vec2(x*2.9 + .32*current, z*8.6-t*2.7+.9*wave);
    float shine = n(d);
    float glint = smoothstep(.77,.87,shine) * (.42+.48*wave);
    c += vec3(.066,.077,.048)*smoothstep(.57,.74,shine);
    c = mix(c, foam, min(1.,.85*waterline+glint));
    c = mix(c, foam, .74 * (ripple(v-vec2(.13,-4.75),t*.82) +
                           ripple(v-vec2(-.26,2.38),t*.51+.1)));
    c *= mix(vec3(1.),vec3(.37,.54,.67),1.-smoothstep(.52,1.14,abs(z+.77-.08*x)));
    c = mix(c, vec3(.195,.791,.86), crest*.82);
    c = mix(c, foam, .55*crest*smoothstep(.32,.68,current));
    gl_FragColor = vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const fall = common + /* glsl */ `
  void main() {
    float t = seconds, s = v.y, x = v.x;
    // Distance fallen is quadratic in s, so a streak accelerates as it descends.
    float flow = s - .57*t;
    float a = n(vec2(x*5.6,flow*3.8));
    float u = x + s*(a-.5)*.11;
    float band = n(vec2(8.7*u, flow*4.3));
    float ribbon = n(vec2(18.*u,flow*6.3));
    vec3 col = mix(vec3(.016,.44,.74),vec3(.168,.815,.914),a);
    col = mix(col, vec3(.58,.98,1.), .64*smoothstep(.28,.64,band));
    float edge = smoothstep(.80,.98,abs(x)+.16*(band-.46));
    float rush = smoothstep(.66,.79,ribbon) + .28*smoothstep(.45,.7,ribbon);
    float top = 1.-smoothstep(0., .09+.091*a,s);
    col = mix(col,foam,min(.95,rush*.74+edge*.87+top*.69));
    col = mix(col,vec3(.81,.951,1.),smoothstep(.42,.98,s)*.87);
    float alpha = (1.-smoothstep(.56,1.,s+.15*(a-.5))) * (1.-smoothstep(.96,1.02,abs(x)));
    gl_FragColor = vec4(col,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Billboarded droplets in a single draw call. Offsets and speeds are stable
// across reloads. Droplets follow arcs out from the lip then stretch as they fall.
function makeSpray(uniforms: { seconds: { value: number } }) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(
    [-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3));
  geometry.setIndex([0,1,2,0,2,3]);
  const seeds: number[] = [];
  let state = 1932;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 75; i++) seeds.push(rand(), 2*rand()-1, rand(), rand());
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seeds),4));
  geometry.instanceCount = seeds.length/4;
  const material = new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float seconds;
      varying vec2 point;
      varying float strength;
      void main(){
        float life = fract(seed.x + seconds*(.8+seed.w*.6));
        float t = life*(.76+seed.z*.56);
        vec3 p = vec3(seed.y * (1.07 + t*.65),
                      -.012 + (.54+seed.z*1.52)*t - 5.5*t*t,
                      .08 + t*(2.25+seed.w*.76));
        float r = .013+.032*seed.w;
        vec4 mv = modelViewMatrix*vec4(p,1.);
        mv.xy += position.xy*r*vec2(1.,1.+.95*life);
        point=position.xy;
        strength=smoothstep(.0,.12,life)*(1.-smoothstep(.35,1.,life));
        gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 point;
      varying float strength;
      void main(){
        gl_FragColor=vec4(.88,1.,1.,(1.-smoothstep(.45,1.,dot(point,point)))*strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const spray = new THREE.Mesh(geometry,material);
  spray.position.set(streamX(lip),surface,lip);
  spray.frustumCulled = false;
  spray.renderOrder = 2;
  return spray;
}

export function buildWater(): { root: THREE.Group; update: (time: number) => void } {
  const root = new THREE.Group();
  root.name = 'Spring and skyfall';
  root.userData.dynamic = true;
  const uniforms = { seconds: { value: 0 } };
  for (const falling of [false, true]) {
    const material = new THREE.ShaderMaterial({
      uniforms, vertexShader: vertex, fragmentShader: falling ? fall : river,
      transparent: falling, depthWrite: !falling, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(ribbon(falling), material);
    mesh.name = falling ? 'Waterfall' : 'Stream';
    root.add(mesh);
  }
  root.add(makeSpray(uniforms));
  return { root, update(time) { uniforms.seconds.value = time; } };
}
