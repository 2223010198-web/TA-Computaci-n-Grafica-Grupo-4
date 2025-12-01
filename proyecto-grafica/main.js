import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TopicManager } from './TopicManager.js';

// --- ESCENA Y CÁMARA ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x202025);
scene.fog = new THREE.Fog(0x202025, 10, 50);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 10, 25);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2 - 0.1;

// --- LUCES Y SALÓN ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);
const spotLight = new THREE.SpotLight(0xffffff, 100);
spotLight.position.set(0, 15, 0);
spotLight.angle = Math.PI / 4;
spotLight.castShadow = true;
scene.add(spotLight);

function crearSalon() {
    const floorGeo = new THREE.PlaneGeometry(40, 40);
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#444'; ctx.fillRect(0,0,512,512);
    ctx.strokeStyle = '#555'; ctx.lineWidth = 2;
    for(let i=0; i<=512; i+=64) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    }
    const floorTexture = new THREE.CanvasTexture(canvas);
    floorTexture.wrapS = floorTexture.wrapT = THREE.RepeatWrapping;
    floorTexture.repeat.set(4, 4);
    const floor = new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial({ map: floorTexture, roughness: 0.8 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const boardGeo = new THREE.BoxGeometry(16, 8, 0.5);
    const boardMat = new THREE.MeshStandardMaterial({ color: 0x112211, roughness: 0.2 });
    const board = new THREE.Mesh(boardGeo, boardMat);
    board.position.set(0, 4, -8);
    scene.add(board);
}
crearSalon();

// --- CONFIGURACIÓN DE SUB-MENÚS ---
const menuOptions = {
    'nube': [
        { label: 'Aleatoria (Ruido)', id: 'nube_ruido' },
        { label: 'Matemática (Toroide)', id: 'nube_toro' },
        { label: 'Escaneo (Terreno)', id: 'nube_terreno' }
    ],
    'brep': [
        { label: 'Wireframe (Alambre)', id: 'brep_wire' },
        { label: 'Normales (Caras)', id: 'brep_normal' },
        { label: 'Low Poly vs Smooth', id: 'brep_smooth' }
    ],
    'csg': [
        { label: 'Unión (A + B)', id: 'csg_union' },
        { label: 'Sustracción (A - B)', id: 'csg_sub' },
        { label: 'Intersección (Clip)', id: 'csg_inter' }
    ],
    'fractal': [
        { label: 'Sierpinski (3D GEO)', id: 'fractal_sierpinski' },
        { label: 'Julia Set (Shader)', id: 'fractal_julia' },
        { label: 'Árbol Recursivo', id: 'fractal_tree' }
    ],
    'texturas': [
        { label: 'Mapeado UV', id: 'tex_uv' },
        { label: 'Procedural (Ruido)', id: 'tex_proc' },
        { label: 'Transparencia (Alpha)', id: 'tex_alpha' }
    ]
};

const topicManager = new TopicManager(scene, camera, controls);

// --- LÓGICA DE CONTROL ---
window.cambiarTema = (tema) => {
    const submenu = document.getElementById('submenu-ui');
    const content = document.getElementById('submenu-content');
    const title = document.getElementById('submenu-title');
    
    // 1. Limpiar escena previa
    topicManager.limpiarEscena();

    // 2. Manejo de excepciones (Temas directos)
    if (tema === 'transformaciones' || tema === 'curvas' || tema === 'reset') {
        submenu.style.display = 'none';
        topicManager.cargarTemaDirecto(tema);
        document.getElementById('info-box').innerHTML = `Visualizando: <strong>${tema.toUpperCase()}</strong>`;
        return;
    }

    // 3. Temas complejos: Mostrar Sub-menú y enfocar pizarra
    if (menuOptions[tema]) {
        topicManager.enfocarPizarra();
        submenu.style.display = 'block';
        title.innerText = tema.toUpperCase();
        content.innerHTML = ''; // Limpiar botones viejos

        // Crear botones dinámicamente
        menuOptions[tema].forEach(opt => {
            const btn = document.createElement('button');
            btn.innerText = opt.label;
            btn.style.cssText = "display:block; width:100%; margin:5px 0; padding:8px; background:#444; color:white; border:1px solid #555; cursor:pointer;";
            btn.onclick = () => {
                topicManager.limpiarEscena();
                topicManager.ejecutarSubTema(opt.id);
                document.getElementById('info-box').innerHTML = `Ejecutando: <strong>${opt.label}</strong>`;
            };
            content.appendChild(btn);
        });
        
        document.getElementById('info-box').innerHTML = "Selecciona una opción del menú derecho →";
    }
};

function animate() {
    requestAnimationFrame(animate);
    controls.update();
    topicManager.update();
    renderer.render(scene, camera);
}
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
animate();