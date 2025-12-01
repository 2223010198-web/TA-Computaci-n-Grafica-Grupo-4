import * as THREE from 'three';

export class TopicManager {
    constructor(scene, camera, controls) {
        this.scene = scene;
        this.camera = camera;
        this.controls = controls;
        this.currentObjects = []; 
        this.animationCallback = null;
        this.defaultCamPos = new THREE.Vector3(0, 10, 25);

        // Variables para la interacción (Mouse y Raycaster)
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        this.plane = new THREE.Plane(); // Plano matemático invisible para arrastrar sobre la pizarra
        this.draggedObject = null;
        
        // Vincular funciones de eventos para poder borrarlas después
        this.onMouseDown = this.onMouseDown.bind(this);
        this.onMouseMove = this.onMouseMove.bind(this);
        this.onMouseUp = this.onMouseUp.bind(this);
        
        // Punteros para actualizar la curva
        this.curveHandles = [];
        this.bezierLine = null;
        this.helperLine = null;
    }

    limpiarEscena() {
        // 1. Eliminar eventos de mouse (Importante para no romper otros temas)
        window.removeEventListener('pointerdown', this.onMouseDown);
        window.removeEventListener('pointermove', this.onMouseMove);
        window.removeEventListener('pointerup', this.onMouseUp);
        this.controls.enabled = true; // Asegurar que la cámara se mueva de nuevo

        // 2. Limpiar objetos 3D
        this.currentObjects.forEach(obj => {
            this.scene.remove(obj);
            if(obj.geometry) obj.geometry.dispose();
            if(obj.material) {
                if(Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
                else obj.material.dispose();
            }
        });
        this.currentObjects = [];
        this.curveHandles = [];
        this.animationCallback = null;
    }

    enfocarPizarra() {
        this.camera.position.set(0, 4, 8);
        this.controls.target.set(0, 4, -8);
    }

    cargarTemaDirecto(tema) {
        this.camera.position.copy(this.defaultCamPos);
        this.controls.target.set(0,0,0);
        if (tema === 'transformaciones') this.temaTransformaciones();
        if (tema === 'curvas') this.temaCurvasInteractivas(); // <--- NUEVA FUNCIÓN
    }

    ejecutarSubTema(id) {
        this.enfocarPizarra();
        const PIZARRA_POS = new THREE.Vector3(0, 4, -6);

        switch(id) {
            case 'nube_ruido':
                this.crearNube(PIZARRA_POS, (pts) => { for(let i=0; i<pts.length; i++) pts[i] = (Math.random() - 0.5) * 5; });
                break;
            case 'nube_toro':
                const geoT = new THREE.TorusKnotGeometry(1.5, 0.5, 100, 16);
                const matT = new THREE.PointsMaterial({ color: 0x00ffff, size: 0.05 });
                const ptsT = new THREE.Points(geoT, matT); ptsT.position.copy(PIZARRA_POS);
                this.scene.add(ptsT); this.currentObjects.push(ptsT);
                this.animationCallback = () => { ptsT.rotation.y += 0.01; };
                break;
            case 'nube_terreno':
                 this.crearNube(PIZARRA_POS, (pts) => {
                    let idx = 0; const count = Math.sqrt(pts.length/3);
                    for(let x=0; x<count; x++) {
                        for(let z=0; z<count; z++) {
                            const u = (x/count - 0.5)*6; const v = (z/count - 0.5)*6;
                            pts[idx++] = u; pts[idx++] = Math.sin(u*2)*Math.cos(v*2); pts[idx++] = v;
                        }
                    }
                });
                break;
            case 'brep_wire':
                const geoW = new THREE.DodecahedronGeometry(2);
                const meshW = new THREE.Mesh(geoW, new THREE.MeshBasicMaterial({ color: 0xffaa00, wireframe: true }));
                meshW.position.copy(PIZARRA_POS); this.scene.add(meshW); this.currentObjects.push(meshW);
                this.animationCallback = () => meshW.rotation.y += 0.01;
                break;
            case 'brep_normal':
                const meshN = new THREE.Mesh(new THREE.BoxGeometry(2,2,2), new THREE.MeshNormalMaterial());
                meshN.position.copy(PIZARRA_POS); this.scene.add(meshN); this.currentObjects.push(meshN);
                this.animationCallback = () => { meshN.rotation.x += 0.01; meshN.rotation.y += 0.01; };
                break;
            case 'brep_smooth':
                const meshS = new THREE.Mesh(new THREE.SphereGeometry(2,8,8), new THREE.MeshStandardMaterial({color:0x00ff00, flatShading:true}));
                meshS.position.copy(PIZARRA_POS); this.scene.add(meshS); this.currentObjects.push(meshS);
                this.animationCallback = () => meshS.rotation.y += 0.01;
                break;
            case 'csg_union':
                const gU = new THREE.Group();
                const m1 = new THREE.Mesh(new THREE.SphereGeometry(1.2), new THREE.MeshStandardMaterial({color:'blue', transparent:true, opacity:0.8}));
                const m2 = new THREE.Mesh(new THREE.BoxGeometry(2,0.5,4), new THREE.MeshStandardMaterial({color:'red', wireframe:true}));
                gU.add(m1, m2); gU.position.copy(PIZARRA_POS); this.scene.add(gU); this.currentObjects.push(gU);
                this.animationCallback = () => gU.rotation.y += 0.01;
                break;
            case 'csg_sub':
                const shape = new THREE.Shape();
                shape.moveTo(-1.5,-1.5); shape.lineTo(1.5,-1.5); shape.lineTo(1.5,1.5); shape.lineTo(-1.5,1.5);
                shape.holes.push(new THREE.Path().absarc(0,0,1,0,Math.PI*2,true));
                const meshSub = new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:1, bevelEnabled:false}), new THREE.MeshStandardMaterial({color:'yellow'}));
                meshSub.position.copy(PIZARRA_POS); this.scene.add(meshSub); this.currentObjects.push(meshSub);
                this.animationCallback = () => meshSub.rotation.x += 0.01;
                break;
            case 'csg_inter':
                const localPlane = new THREE.Plane( new THREE.Vector3( 0, - 1, 0 ), 0 );
                this.scene.renderer.localClippingEnabled = true;
                const meshInt = new THREE.Mesh(new THREE.TorusKnotGeometry(1.5,0.4,100,16), new THREE.MeshStandardMaterial({color:0x80ee10, clippingPlanes:[localPlane], side:THREE.DoubleSide}));
                meshInt.position.copy(PIZARRA_POS); this.scene.add(meshInt); this.currentObjects.push(meshInt);
                this.animationCallback = () => { meshInt.rotation.x += 0.01; meshInt.rotation.y += 0.01; };
                break;
            case 'fractal_sierpinski': this.fractalSierpinski(PIZARRA_POS); break;
            case 'fractal_julia': this.fractalJulia(PIZARRA_POS); break;
            case 'fractal_tree': this.crearArbol(PIZARRA_POS); break;
            case 'tex_uv': this.crearCuboTextura(PIZARRA_POS, 'uv'); break;
            case 'tex_proc': this.crearCuboTextura(PIZARRA_POS, 'ruido'); break;
            case 'tex_alpha': this.crearCuboTextura(PIZARRA_POS, 'alpha'); break;
        }
    }

    // =========================================================
    //  NUEVO: CURVAS BEZIER INTERACTIVAS
    // =========================================================
    temaCurvasInteractivas() {
        this.enfocarPizarra(); // Acercar cámara a la pizarra
        document.getElementById('info-box').innerHTML = "Arrastra los puntos amarillos para modificar la curva.";

        // 1. Crear los 4 puntos de control (Esferas)
        const initPositions = [
            new THREE.Vector3(-4, 4, -7.5), // P0
            new THREE.Vector3(-2, 7, -7.5), // P1
            new THREE.Vector3(2, 2, -7.5),  // P2
            new THREE.Vector3(4, 6, -7.5)   // P3
        ];

        const handleGeo = new THREE.SphereGeometry(0.3, 16, 16);
        const handleMat = new THREE.MeshBasicMaterial({ color: 0xffff00 }); // Amarillo

        initPositions.forEach(pos => {
            const handle = new THREE.Mesh(handleGeo, handleMat);
            handle.position.copy(pos);
            this.scene.add(handle);
            this.currentObjects.push(handle);
            this.curveHandles.push(handle); // Guardar referencia para eventos
        });

        // 2. Línea auxiliar (Conecta los puntos de control)
        const helperMat = new THREE.LineBasicMaterial({ color: 0x555555, transparent: true, opacity: 0.5 });
        const helperGeo = new THREE.BufferGeometry().setFromPoints(this.curveHandles.map(h => h.position));
        this.helperLine = new THREE.Line(helperGeo, helperMat);
        this.scene.add(this.helperLine);
        this.currentObjects.push(this.helperLine);

        // 3. La Curva de Bezier Roja
        const curveMat = new THREE.LineBasicMaterial({ color: 0xff0000, linewidth: 3 });
        // Geometría vacía inicial
        const curveGeo = new THREE.BufferGeometry();
        this.bezierLine = new THREE.Line(curveGeo, curveMat);
        this.scene.add(this.bezierLine);
        this.currentObjects.push(this.bezierLine);

        // Dibujar inicial
        this.actualizarCurvaGeometria();

        // 4. Activar eventos de interacción
        // Definir el plano invisible de la pizarra para raycasting (Normal hacia Z+)
        this.plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -7.5));
        
        window.addEventListener('pointerdown', this.onMouseDown);
        window.addEventListener('pointermove', this.onMouseMove);
        window.addEventListener('pointerup', this.onMouseUp);
    }

    actualizarCurvaGeometria() {
        // Obtener posiciones actuales de los handles
        const p = this.curveHandles.map(h => h.position);
        
        // Calcular Curva
        const curve = new THREE.CubicBezierCurve3(p[0], p[1], p[2], p[3]);
        const points = curve.getPoints(50);
        this.bezierLine.geometry.setFromPoints(points);

        // Actualizar línea auxiliar
        this.helperLine.geometry.setFromPoints(p);
    }

    // --- MANEJADORES DE EVENTOS ---
    onMouseDown(event) {
        // Calcular posición del mouse normalizada (-1 a +1)
        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

        // Raycast
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.curveHandles);

        if (intersects.length > 0) {
            // Seleccionar objeto
            this.draggedObject = intersects[0].object;
            this.controls.enabled = false; // Desactivar rotación de cámara mientras arrastras
            document.body.style.cursor = 'grabbing';
        }
    }

    onMouseMove(event) {
        if (!this.draggedObject) return;

        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);
        
        // Intersectar con el plano infinito de la pizarra
        const targetPoint = new THREE.Vector3();
        this.raycaster.ray.intersectPlane(this.plane, targetPoint);

        if (targetPoint) {
            // Mover el punto, pero limitar límites de pizarra aprox
            this.draggedObject.position.copy(targetPoint);
            this.actualizarCurvaGeometria();
        }
    }

    onMouseUp() {
        this.draggedObject = null;
        this.controls.enabled = true; // Reactivar cámara
        document.body.style.cursor = 'auto';
    }

    // =========================================================
    //  RESTO DE FUNCIONES (IGUAL QUE ANTES)
    // =========================================================

    crearNube(pos, fillFn) {
        const pts = new Float32Array(3000 * 3);
        fillFn(pts);
        const p = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts,3)), new THREE.PointsMaterial({color:0xffffff, size:0.1}));
        p.position.copy(pos); this.scene.add(p); this.currentObjects.push(p);
        this.animationCallback = () => p.rotation.y += 0.002;
    }

    crearCuboTextura(pos, tipo) {
        const cvs = document.createElement('canvas'); cvs.width=256; cvs.height=256;
        const ctx = cvs.getContext('2d');
        if(tipo==='uv'){
             ctx.fillStyle='white'; ctx.fillRect(0,0,256,256); ctx.fillStyle='red'; ctx.fillRect(0,0,128,128); ctx.fillRect(128,128,128,128);
             ctx.fillStyle='black'; ctx.font="30px Arial"; ctx.fillText("UV", 50,128);
        } else if(tipo==='ruido'){
            for(let i=0;i<1000;i++){ ctx.fillStyle=`rgb(${Math.random()*255},${Math.random()*255},${Math.random()*255})`; ctx.fillRect(Math.random()*256,Math.random()*256,10,10); }
        } else {
            ctx.clearRect(0,0,256,256); ctx.strokeStyle='#0f0'; ctx.lineWidth=10; ctx.beginPath(); ctx.arc(128,128,100,0,Math.PI*2); ctx.stroke();
        }
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(3,3,3), new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cvs), transparent:(tipo==='alpha')}));
        mesh.position.copy(pos); this.scene.add(mesh); this.currentObjects.push(mesh);
        this.animationCallback = () => { mesh.rotation.x+=0.01; mesh.rotation.y+=0.01; };
    }

    fractalSierpinski(pos) {
        const group = new THREE.Group();
        const mat = new THREE.MeshNormalMaterial();
        const add = (p, s, l) => {
            if(l===0){ const m=new THREE.Mesh(new THREE.TetrahedronGeometry(s), mat); m.position.copy(p); m.rotation.set(0.7,0.7,0); group.add(m); return; }
            const o=s/1.5, ns=s/2;
            add(new THREE.Vector3(p.x,p.y+o,p.z),ns,l-1); add(new THREE.Vector3(p.x+o,p.y-o/2,p.z+o),ns,l-1);
            add(new THREE.Vector3(p.x-o,p.y-o/2,p.z+o),ns,l-1); add(new THREE.Vector3(p.x,p.y-o/2,p.z-o),ns,l-1);
        }
        add(new THREE.Vector3(0,0,0), 1.5, 3);
        group.position.copy(pos); this.scene.add(group); this.currentObjects.push(group);
        this.animationCallback = () => group.rotation.y += 0.01;
    }

    fractalJulia(pos) {
        const vs = `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
        const fs = `uniform float uTime; varying vec2 vUv; void main(){
            vec2 c = vec2(-0.7, 0.27+sin(uTime*0.5)*0.02); vec2 z = (vUv-0.5)*3.0; float iter=0.0;
            for(float i=0.0; i<100.0; i++){ float x=(z.x*z.x-z.y*z.y)+c.x; float y=(2.0*z.x*z.y)+c.y; if((x*x+y*y)>4.0)break; z.x=x; z.y=y; iter++; }
            gl_FragColor = vec4(0.0, iter/100.0, 0.0, 1.0); }`;
        const u = {uTime:{value:0}};
        const p = new THREE.Mesh(new THREE.PlaneGeometry(12,6), new THREE.ShaderMaterial({vertexShader:vs, fragmentShader:fs, uniforms:u}));
        p.position.set(pos.x, pos.y, pos.z-1); this.scene.add(p); this.currentObjects.push(p);
        this.animationCallback = () => u.uTime.value += 0.02;
    }

    crearArbol(pos) {
        const pts = [];
        const gen = (x,y,z,len,ang,d) => {
            if(d===0)return;
            const x2=x+len*Math.sin(ang), y2=y+len*Math.cos(ang);
            pts.push(new THREE.Vector3(x,y,z), new THREE.Vector3(x2,y2,z));
            gen(x2,y2,z,len*0.7,ang-0.5,d-1); gen(x2,y2,z,len*0.7,ang+0.5,d-1);
        }
        gen(0,-2,0,1.5,0,5);
        const t = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color:0x00ff00}));
        t.position.copy(pos); this.scene.add(t); this.currentObjects.push(t);
    }

    temaTransformaciones() {
        const c = new THREE.Mesh(new THREE.BoxGeometry(2,2,2), new THREE.MeshStandardMaterial({color:0x00ff00}));
        c.position.y=3; this.scene.add(c); this.currentObjects.push(c);
        let t=0; this.animationCallback = () => { t+=0.05; c.rotation.y+=0.02; c.scale.setScalar(1+Math.sin(t)*0.2); c.position.x=Math.sin(t*0.5)*3; };
    }

    update() { if(this.animationCallback) this.animationCallback(); }
}