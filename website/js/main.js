// main.js - Chilly Water Experience
// Features: White-to-Black Fade, Blue Ice, Ringed Bubbles, Floating Cans, ES Modules

import * as THREE from 'three';

// --- CONFIGURATION ---
const CONFIG = {
  colors: {
    surface: new THREE.Color("#ffffff"), // CHANGED: White Surface
    deep: new THREE.Color("#000000"),     // Black Depth
    ice: new THREE.Color("#8ecae6"),      // CHANGED: Blue Ice (Visible on White)
  },
  bubbles: { count: 500 },
  heroCan: {
    url: "./media/images/cans.png",
    scale: 3.5
  }
};

let scene, camera, renderer;
let bubbleSystem, heroCanGroup;
let iceCubes = [];

let mouse, targetMouse;
let scrollY = 0;
let scrollPercent = 0;
let clock;
let placeholderEl;

// Cached placeholder position to avoid getBoundingClientRect in loop
let placeholderRect = { top: 0, left: 0, width: 0, height: 0 };

function init() {
  clock = new THREE.Clock();
  mouse = new THREE.Vector2(0, 0);
  targetMouse = new THREE.Vector2(0, 0);

  placeholderEl = document.querySelector('.hero-visual-placeholder');
  const container = document.getElementById("webgl-container");
  if (!container) return;

  // 1. SCENE
  scene = new THREE.Scene();
  scene.background = CONFIG.colors.surface;
  scene.fog = new THREE.FogExp2(CONFIG.colors.surface, 0.035);

  // 2. CAMERA
  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.z = 8;

  // 3. RENDERER
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  container.appendChild(renderer.domElement);

  // 4. LIGHTING
  const dirLight = new THREE.DirectionalLight(0xffffff, 2.5);
  dirLight.position.set(5, 10, 5);
  scene.add(dirLight);

  const backLight = new THREE.DirectionalLight(0x54c3ff, 1.5);
  backLight.position.set(-5, 5, -5);
  scene.add(backLight);

  scene.add(new THREE.AmbientLight(0x404040, 1.2));

  // 5. OBJECTS
  heroCanGroup = new THREE.Group();
  scene.add(heroCanGroup);

  createBubbleSystem(); // Blue Rings
  createRoundedIce();   // Blue Ice
  createFloatingCans();

  // 6. EVENTS
  window.addEventListener("resize", onWindowResize);
  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("scroll", onScroll);

  // Initial Calculation
  updatePlaceholderRect();

  updateIcePositions();
  animate();
  initUI();
}

// --- FLOATING CANS ---
function createFloatingCans() {
  const loader = new THREE.TextureLoader();

  loader.load(
    CONFIG.heroCan.url,
    (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      const imgW = texture.image.width || 1;
      const imgH = texture.image.height || 1;
      const aspect = imgW / imgH;

      const geometry = new THREE.PlaneGeometry(CONFIG.heroCan.scale * aspect, CONFIG.heroCan.scale, 20, 20);

      const material = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uTexture: { value: texture },
          uTilt: { value: 0 }
        },
        vertexShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uTilt;
        void main() {
          vUv = uv;
          vec3 pos = position;
          pos.y += sin(uTime * 1.2) * 0.1;
          pos.z += pos.x * uTilt * -0.2;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
        `,
        fragmentShader: `
        uniform sampler2D uTexture;
        varying vec2 vUv;
        void main() {
          vec4 color = texture2D(uTexture, vUv);
          if (color.a < 0.1) discard;
          gl_FragColor = color;
        }
        `,
        transparent: true,
        side: THREE.DoubleSide
      });

      const mesh = new THREE.Mesh(geometry, material);
      heroCanGroup.add(mesh);
    }
  );
}

// --- ROUNDED ICE GENERATOR ---
function createRoundedBox(width, height, depth, radius, smoothness) {
  // Optimized: Reduced smoothness default
  const geometry = new THREE.BoxGeometry(width, height, depth, smoothness, smoothness, smoothness);
  const position = geometry.attributes.position;
  const vector = new THREE.Vector3();

  for (let i = 0; i < position.count; i++) {
    vector.fromBufferAttribute(position, i);
    const direction = vector.clone().normalize();
    const cubeLimit = new THREE.Vector3(
      width / 2 - radius,
      height / 2 - radius,
      depth / 2 - radius
    );
    const inner = vector.clone().clamp(cubeLimit.clone().negate(), cubeLimit);
    const diff = vector.sub(inner);
    if (diff.length() > 0) {
      diff.normalize().multiplyScalar(radius);
    }
    const result = inner.add(diff);
    position.setXYZ(i, result.x, result.y, result.z);
  }

  geometry.computeVertexNormals();
  return geometry;
}

// --- CREATE ICE CUBES (BLUE) ---
function createRoundedIce() {
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: CONFIG.colors.ice, // Now Blue
    metalness: 0.1,
    roughness: 0.1,
    transmission: 0.8,
    thickness: 1.5,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.9,
    flatShading: false
  });

  // Increased count slightly to ensure we get variety
  const numCubes = 14;

  for(let i=0; i<numCubes; i++) {

    // LOGIC: 15% chance to be HUGE, otherwise random variance of small/medium
    const isHuge = Math.random() < 0.15;

    let size, zDepth;

    if (isHuge) {
      // HUGE: Size 2.5 to 3.5
      size = 2.5 + Math.random() * 1.0;
      // Push huge ones further back (Z = -6 to -12) so they loom in background
      zDepth = -6 - (Math.random() * 6);
    } else {
      // NORMAL MIX: Size 0.4 to 1.2 (Small to Large)
      size = 0.4 + Math.random() * 0.8;
      // Standard depth (Z = -1 to -6)
      zDepth = -1 - (Math.random() * 5);
    }

    // Create rounded geometry
    // OPTIMIZED: smoothness reduced from 8 to 3
    const geometry = createRoundedBox(size, size, size, size * 0.25, 3);

    const cube = new THREE.Mesh(geometry, iceMat);

    cube.rotation.set(Math.random()*Math.PI, Math.random()*Math.PI, Math.random()*Math.PI);

    cube.userData = {
      relX: Math.random(),
      baseYOffset: Math.random() * 2.0,
      // Huge cubes bob slower to feel heavier
      speed: isHuge ? 0.15 : (0.3 + Math.random() * 0.4),
      offset: Math.random() * 10,
      zDepth: zDepth
    };

    iceCubes.push(cube);
    scene.add(cube);
  }
}

// --- RESPONSIVE ICE POSITIONING ---
function updateIcePositions() {
  if(iceCubes.length === 0) return;

  const dist = 11;
  const vFOV = THREE.MathUtils.degToRad(camera.fov);
  const visibleHeight = 2 * Math.tan(vFOV / 2) * dist;
  const visibleWidth = visibleHeight * camera.aspect;

  let topY = (visibleHeight / 2) - 1.0;

  if(window.innerWidth < 960) {
    topY += 1.7;
  }

  iceCubes.forEach(cube => {
    const x = (cube.userData.relX - 0.5) * visibleWidth * 1.1;
    cube.userData.currentBaseY = topY + cube.userData.baseYOffset;
    cube.position.x = x;
    cube.position.z = cube.userData.zDepth;
  });
}

// --- BUBBLES (BLUE FILL + DARK RING) ---
function createBubbleSystem() {
  const geometry = new THREE.BufferGeometry();
  const positions = [], speeds = [], sizes = [];
  for(let i=0; i<CONFIG.bubbles.count; i++) {
    positions.push(
      (Math.random()-0.5)*40,
                   (Math.random()-0.5)*60 - 5,
                   (Math.random()-0.5)*20 - 5
    );
    speeds.push(Math.random()*0.05 + 0.01);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('speed', new THREE.Float32BufferAttribute(speeds, 1));

  // Canvas Texture: Light Blue with Dark Ring
  const canvas = document.createElement('canvas');
  canvas.width=64; canvas.height=64;
  const ctx = canvas.getContext('2d');

  // Dark Ring
  ctx.beginPath();
  ctx.arc(32, 32, 26, 0, Math.PI * 2);
  ctx.strokeStyle = "#001e4d";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Light Blue Fill
  ctx.fillStyle = "rgba(182, 224, 255, 0.5)";
  ctx.fill();

  // Highlight
  ctx.beginPath();
  ctx.arc(20, 20, 6, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.PointsMaterial({
    color: 0xffffff,
    map: tex,
    size: 0.25, // Bigger size to see rings
    transparent: true,
    opacity: 0.8,
    depthWrite:false,
    blending:THREE.NormalBlending // Important for seeing dark colors on white
  });

  bubbleSystem = new THREE.Points(geometry, mat);
  scene.add(bubbleSystem);
}

// --- SYNC 3D TO HTML ---

function updatePlaceholderRect() {
  if (!placeholderEl) return;
  const rect = placeholderEl.getBoundingClientRect();
  // We need to store the absolute position relative to document top, BUT
  // getBoundingClientRect returns position relative to viewport.
  // So we add scrollY to top to get absolute top.
  // However, we actually want viewport coords in updateHeroPositionFromDOM.

  // Strategy: Store the absolute top/left relative to document.
  // Then in updateHeroPositionFromDOM, subtract scrollY.

  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  const scrollLeft = window.scrollX || document.documentElement.scrollLeft;

  placeholderRect = {
    top: rect.top + scrollTop,
    left: rect.left + scrollLeft,
    width: rect.width,
    height: rect.height
  };
}

function updateHeroPositionFromDOM() {
  if (!heroCanGroup || !placeholderEl) return;

  // Use cached rect and current scroll position to calculate viewport rect
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  const scrollLeft = window.scrollX || document.documentElement.scrollLeft;

  const rectTop = placeholderRect.top - scrollTop;
  const rectLeft = placeholderRect.left - scrollLeft;

  const px = rectLeft + placeholderRect.width / 2;
  const py = rectTop + placeholderRect.height / 2;

  const ndcX = (px / window.innerWidth) * 2 - 1;
  const ndcY = -(py / window.innerHeight) * 2 + 1;

  const vector = new THREE.Vector3(ndcX, ndcY, 0.5);
  vector.unproject(camera);
  const dir = vector.sub(camera.position).normalize();
  const distance = -camera.position.z / dir.z;
  const pos = camera.position.clone().add(dir.multiplyScalar(distance));

  heroCanGroup.position.copy(pos);

  if (window.innerWidth < 960) {
    heroCanGroup.scale.set(0.8, 0.8, 0.8);
  } else {
    heroCanGroup.scale.set(1, 1, 1);
  }
}

function onScroll() {
  scrollY = window.scrollY || document.documentElement.scrollTop;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  scrollPercent = Math.max(0, Math.min(1, scrollY / max));
}

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  updateHeroPositionFromDOM();

  mouse.x += (targetMouse.x - mouse.x) * 0.05;
  mouse.y += (targetMouse.y - mouse.y) * 0.05;

  const curColor = CONFIG.colors.surface.clone().lerp(CONFIG.colors.deep, scrollPercent * 1.5);
  scene.background = curColor;
  scene.fog.color = curColor;

  // Can Animation
  heroCanGroup.children.forEach(child => {
    if (child.material && child.material.uniforms) {
      child.material.uniforms.uTime.value = t;
      child.material.uniforms.uTilt.value = mouse.x;
    }
  });

  // Ice Animation
  iceCubes.forEach(cube => {
    if(cube.userData.currentBaseY) {
      cube.position.y = cube.userData.currentBaseY + Math.sin(t * cube.userData.speed + cube.userData.offset) * 0.15;
    }
  });

  if (bubbleSystem) {
    const pos = bubbleSystem.geometry.attributes.position.array;
    const spd = bubbleSystem.geometry.attributes.speed.array;
    for(let i=0; i<CONFIG.bubbles.count; i++) {
      const idx = i*3 + 1;
      pos[idx] += spd[i] * (1 + scrollPercent * 3);
      if(pos[idx] > 10) pos[idx] = -15;
    }
    bubbleSystem.geometry.attributes.position.needsUpdate = true;
  }

  renderer.render(scene, camera);
}

function onMouseMove(e) {
  targetMouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  targetMouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
}
function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateIcePositions();
  updatePlaceholderRect(); // Recalculate placeholder position on resize
}

function initUI() {
  // --- Header Scroll Logic ---
  const header = document.querySelector(".site-header");
  const hero = document.getElementById("hero");

  window.addEventListener("scroll", () => {
    const cy = window.scrollY;
    const hh = hero ? hero.offsetHeight : 500;
    if(cy > hh - 100) header.classList.add("nav-solid");
    else header.classList.remove("nav-solid");
  });

    // --- Mobile Menu Logic (Refactored to Vanilla JS) ---
    const toggle = document.querySelector(".mobile-toggle");
    const body = document.body;
    const mobileLinks = document.querySelectorAll(".mobile-links a");

    // Toggle Menu
    if (toggle) {
      toggle.addEventListener("click", function() {
        body.classList.toggle("menu-open");
      });
    }

    // Close menu when a link is clicked
    mobileLinks.forEach(link => {
      link.addEventListener("click", function() {
        body.classList.remove("menu-open");
      });
    });

    // --- Reveal Logic ---
    const obs = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if(e.isIntersecting) {
          e.target.classList.add('in-view');
          obs.unobserve(e.target);
        }
      });
    }, { threshold: 0.1 });
    document.querySelectorAll('.reveal-on-scroll').forEach(el => obs.observe(el));
}

// Initialize on DOMContentLoaded
document.addEventListener('DOMContentLoaded', init);
