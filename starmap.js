/**
 * Interactive 3D Starmap
 * Renders the night sky as seen from a specific location on Earth
 * Uses the Yale Bright Star Catalog with 9096 real stars
 * Plus all 8 planets with real-time orbital positions
 * Plus ISS real-time tracking
 */

class Starmap {
    constructor() {
        this.container = document.getElementById('canvas-container');
        this.tooltip = document.getElementById('star-tooltip');
        this.labels = [];
        this.planetMeshes = [];
        this.planetLabels = [];
        this.issMesh = null;
        this.issLabel = null;
        this.issTrail = null;
        this.issTrailPositions = [];
        
        // Observer location (default: Central Europe)
        this.latitude = 48.0;
        this.longitude = 11.0;
        this.observationTime = new Date();
        
        // View state
        this.azimuth = 180; // Looking south initially
        this.altitude = 45; // Looking up at 45°
        
        // Interaction state
        this.isDragging = false;
        this.previousMousePosition = { x: 0, y: 0 };
        this.touchStartPosition = { x: 0, y: 0 };
        
        this.sphereRadius = 100;
        this.issAnimationTime = 0;
        
        this.init();
        this.setupControls();
        this.detectLocation();
        this.updateTimeDisplay();
        
        // Wait for star catalog to load
        if (catalogLoaded) {
            this.createStars();
            this.createPlanets();
            this.createISS();
            this.createLabels();
            this.animate();
        } else {
            window.addEventListener('starCatalogLoaded', () => {
                this.createStars();
                this.createPlanets();
                this.createISS();
                this.createLabels();
                this.animate();
            });
        }
        
        // Listen for ISS position updates
        window.addEventListener('issPositionUpdated', () => this.updateISS());
        
        // Update time every second
        setInterval(() => this.updateTimeDisplay(), 1000);
        
        // Update planet positions every minute
        setInterval(() => this.updatePlanets(), 60000);
        
        // Update star rotation for sidereal time every 10 seconds
        setInterval(() => this.rotateStarsForLocation(), 10000);
    }
    
    init() {
        // Scene setup
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x000008);
        
        // Camera (inside the celestial sphere looking out)
        this.camera = new THREE.PerspectiveCamera(
            60,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.camera.position.set(0, 0, 0);
        
        // Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.container.appendChild(this.renderer.domElement);
        
        // Handle window resize
        window.addEventListener('resize', () => this.onWindowResize());
        
        // Raycaster for star/planet hover detection
        this.raycaster = new THREE.Raycaster();
        this.raycaster.params.Points.threshold = 0.8;
        this.mouse = new THREE.Vector2();
    }
    
    createStars() {
        const positions = [];
        const colors = [];
        const sizes = [];
        this.starData = [];
        
        STAR_CATALOG.forEach((star, index) => {
            const pos = raDecToCartesian(star.ra, star.dec, this.sphereRadius);
            positions.push(pos.x, pos.y, pos.z);
            
            const color = star.tempK ? 
                getStarColorFromTemp(star.tempK) : 
                getStarColorFromTemp(5800 + (2 - star.mag) * 500);
            colors.push(color.r, color.g, color.b);
            
            sizes.push(getStarSize(star.mag));
            
            this.starData.push({
                index,
                type: 'star',
                ...star,
                position: pos
            });
        });
        
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
        
        const material = new THREE.ShaderMaterial({
            uniforms: {
                pixelRatio: { value: window.devicePixelRatio }
            },
            vertexShader: `
                attribute float size;
                attribute vec3 color;
                varying vec3 vColor;
                uniform float pixelRatio;
                
                void main() {
                    vColor = color;
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = size * pixelRatio * (300.0 / -mvPosition.z);
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                varying vec3 vColor;
                
                void main() {
                    float dist = length(gl_PointCoord - vec2(0.5));
                    if (dist > 0.5) discard;
                    
                    float alpha = 1.0 - smoothstep(0.0, 0.5, dist);
                    float glow = exp(-dist * 4.0);
                    
                    vec3 finalColor = vColor * (alpha + glow * 0.5);
                    gl_FragColor = vec4(finalColor, alpha);
                }
            `,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        
        this.stars = new THREE.Points(geometry, material);
        this.scene.add(this.stars);
        
        this.addHorizon(this.sphereRadius);
        this.rotateStarsForLocation();
        
        console.log(`Rendered ${STAR_CATALOG.length} stars`);
    }
    
    createPlanets() {
        this.planetGroup = new THREE.Group();
        this.scene.add(this.planetGroup);
        
        PLANET_POSITIONS.forEach((planet, index) => {
            const pos = raDecToCartesian(planet.ra, planet.dec, this.sphereRadius);
            
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.Float32BufferAttribute([pos.x, pos.y, pos.z], 3));
            
            const color = new THREE.Color(planet.color);
            
            const material = new THREE.ShaderMaterial({
                uniforms: {
                    color: { value: color },
                    size: { value: planet.size * window.devicePixelRatio * 2 }
                },
                vertexShader: `
                    uniform float size;
                    void main() {
                        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                        gl_PointSize = size * (300.0 / -mvPosition.z);
                        gl_Position = projectionMatrix * mvPosition;
                    }
                `,
                fragmentShader: `
                    uniform vec3 color;
                    void main() {
                        float dist = length(gl_PointCoord - vec2(0.5));
                        if (dist > 0.45) discard;
                        
                        float alpha = 1.0 - smoothstep(0.35, 0.45, dist);
                        vec2 offset = gl_PointCoord - vec2(0.5);
                        float shade = 1.0 - length(offset + vec2(0.1, 0.1)) * 0.5;
                        
                        gl_FragColor = vec4(color * shade, alpha);
                    }
                `,
                transparent: true,
                depthWrite: false
            });
            
            const points = new THREE.Points(geometry, material);
            points.userData = { 
                type: 'planet',
                planetIndex: index,
                name: planet.name,
                color: planet.color,
                size: planet.size
            };
            
            this.planetGroup.add(points);
            this.planetMeshes.push(points);
        });
        
        this.updatePlanetGroupRotation();
        console.log(`Rendered ${PLANET_POSITIONS.length} planets`);
    }
    
    createISS() {
        // Create ISS group
        this.issGroup = new THREE.Group();
        this.scene.add(this.issGroup);
        
        // ISS marker - animated pulsing cross/satellite shape
        const issGeometry = new THREE.BufferGeometry();
        issGeometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
        
        // Bright green color for ISS
        const issColor = new THREE.Color(0x00ff88);
        
        this.issMaterial = new THREE.ShaderMaterial({
            uniforms: {
                color: { value: issColor },
                size: { value: 8.0 * window.devicePixelRatio },
                time: { value: 0.0 }
            },
            vertexShader: `
                uniform float size;
                void main() {
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = size * (300.0 / -mvPosition.z);
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                uniform vec3 color;
                uniform float time;
                
                void main() {
                    vec2 uv = gl_PointCoord - vec2(0.5);
                    float dist = length(uv);
                    
                    // Pulsing effect
                    float pulse = 0.8 + 0.2 * sin(time * 3.0);
                    
                    // Create a cross/satellite shape
                    float cross = min(abs(uv.x), abs(uv.y));
                    float shape = smoothstep(0.15, 0.05, cross) + smoothstep(0.5, 0.2, dist);
                    shape = min(shape, 1.0);
                    
                    // Outer glow
                    float glow = exp(-dist * 3.0) * 0.5;
                    
                    if (shape < 0.1 && glow < 0.1) discard;
                    
                    vec3 finalColor = color * pulse;
                    float alpha = max(shape, glow);
                    
                    gl_FragColor = vec4(finalColor, alpha);
                }
            `,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        
        this.issMesh = new THREE.Points(issGeometry, this.issMaterial);
        this.issMesh.userData = { type: 'iss' };
        this.issMesh.visible = false; // Hidden until we get position
        this.issGroup.add(this.issMesh);
        
        // Create trail effect
        this.createISSTrail();
        
        // Apply same rotation as stars
        this.updateISSGroupRotation();
    }
    
    createISSTrail() {
        // Trail showing recent ISS path
        const trailGeometry = new THREE.BufferGeometry();
        const maxTrailPoints = 30;
        
        // Initialize with empty positions
        const positions = new Float32Array(maxTrailPoints * 3);
        const colors = new Float32Array(maxTrailPoints * 3);
        
        trailGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        trailGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        
        const trailMaterial = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.6,
            blending: THREE.AdditiveBlending
        });
        
        this.issTrail = new THREE.Line(trailGeometry, trailMaterial);
        this.issTrail.visible = false;
        this.issGroup.add(this.issTrail);
        
        this.maxTrailPoints = maxTrailPoints;
    }
    
    updateISS() {
        if (!ISS_POSITION || !this.issMesh) return;
        
        const pos = raDecToCartesian(ISS_POSITION.ra, ISS_POSITION.dec, this.sphereRadius);
        
        // Update ISS position
        const positions = this.issMesh.geometry.attributes.position;
        positions.array[0] = pos.x;
        positions.array[1] = pos.y;
        positions.array[2] = pos.z;
        positions.needsUpdate = true;
        
        this.issMesh.visible = true;
        
        // Add to trail
        this.issTrailPositions.unshift({ x: pos.x, y: pos.y, z: pos.z });
        if (this.issTrailPositions.length > this.maxTrailPoints) {
            this.issTrailPositions.pop();
        }
        
        // Update trail geometry
        this.updateISSTrail();
        
        // Update label position
        if (this.issLabel) {
            this.issLabel.position = pos;
        }
        
        // Keep rotation in sync
        this.updateISSGroupRotation();
    }
    
    updateISSTrail() {
        if (!this.issTrail || this.issTrailPositions.length < 2) return;
        
        const positions = this.issTrail.geometry.attributes.position;
        const colors = this.issTrail.geometry.attributes.color;
        
        for (let i = 0; i < this.maxTrailPoints; i++) {
            if (i < this.issTrailPositions.length) {
                const p = this.issTrailPositions[i];
                positions.array[i * 3] = p.x;
                positions.array[i * 3 + 1] = p.y;
                positions.array[i * 3 + 2] = p.z;
                
                // Fade color from bright to dim
                const fade = 1 - (i / this.issTrailPositions.length);
                colors.array[i * 3] = 0 * fade;
                colors.array[i * 3 + 1] = 1 * fade;
                colors.array[i * 3 + 2] = 0.53 * fade;
            } else {
                positions.array[i * 3] = 0;
                positions.array[i * 3 + 1] = 0;
                positions.array[i * 3 + 2] = 0;
                colors.array[i * 3] = 0;
                colors.array[i * 3 + 1] = 0;
                colors.array[i * 3 + 2] = 0;
            }
        }
        
        positions.needsUpdate = true;
        colors.needsUpdate = true;
        
        this.issTrail.geometry.setDrawRange(0, this.issTrailPositions.length);
        this.issTrail.visible = this.issTrailPositions.length >= 2;
    }
    
    updateISSGroupRotation() {
        if (!this.issGroup || !this.stars) return;
        this.issGroup.rotation.copy(this.stars.rotation);
    }
    
    updatePlanets() {
        updatePlanetPositions();
        
        PLANET_POSITIONS.forEach((planet, index) => {
            if (this.planetMeshes[index]) {
                const pos = raDecToCartesian(planet.ra, planet.dec, this.sphereRadius);
                const positions = this.planetMeshes[index].geometry.attributes.position;
                positions.array[0] = pos.x;
                positions.array[1] = pos.y;
                positions.array[2] = pos.z;
                positions.needsUpdate = true;
            }
        });
        
        this.updatePlanetLabelsData();
    }
    
    updatePlanetGroupRotation() {
        if (!this.planetGroup || !this.stars) return;
        this.planetGroup.rotation.copy(this.stars.rotation);
    }
    
    addHorizon(radius) {
        // Visible horizon line - bright and thick
        const ringGeometry = new THREE.TorusGeometry(radius, 0.5, 8, 128);
        const ringMaterial = new THREE.MeshBasicMaterial({
            color: 0x66aacc,
            transparent: true,
            opacity: 0.8,
            depthWrite: false
        });
        const horizonRing = new THREE.Mesh(ringGeometry, ringMaterial);
        horizonRing.rotation.x = Math.PI / 2;
        horizonRing.renderOrder = 1;
        this.scene.add(horizonRing);
        
        // Below-horizon shading - rendered behind stars
        const domeGeometry = new THREE.CircleGeometry(radius * 1.1, 64);
        const domeMaterial = new THREE.MeshBasicMaterial({
            color: 0x333344,
            transparent: true,
            opacity: 0.5,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const dome = new THREE.Mesh(domeGeometry, domeMaterial);
        dome.rotation.x = -Math.PI / 2;
        dome.position.y = -0.5;
        dome.renderOrder = -1;
        this.scene.add(dome);
        
        // Add coordinate grid
        this.addCoordinateGrid(radius);
        
        // Compass direction markers
        this.addCompassDirections(radius);
    }
    
    addCoordinateGrid(radius) {
        const gridMaterial = new THREE.LineBasicMaterial({
            color: 0x446688,
            transparent: true,
            opacity: 0.4
        });
        
        // Altitude circles (every 10°: 10°, 20°, 30°, 40°, 50°, 60°, 70°, 80°)
        // Also add -10°, -20°, etc. below horizon
        for (let alt = -80; alt <= 80; alt += 10) {
            if (alt === 0) continue; // Skip horizon, we already have it
            
            const altRad = (alt / 180) * Math.PI;
            const circleRadius = radius * Math.cos(altRad);
            const y = radius * Math.sin(altRad);
            
            const segments = 64;
            const points = [];
            for (let i = 0; i <= segments; i++) {
                const theta = (i / segments) * Math.PI * 2;
                points.push(new THREE.Vector3(
                    circleRadius * Math.sin(theta),
                    y,
                    circleRadius * Math.cos(theta)
                ));
            }
            
            const geometry = new THREE.BufferGeometry().setFromPoints(points);
            const circle = new THREE.Line(geometry, gridMaterial);
            this.scene.add(circle);
        }
        
        // Azimuth lines (every 10°: vertical lines from horizon to zenith and nadir)
        for (let az = 0; az < 360; az += 10) {
            const azRad = (az / 180) * Math.PI;
            
            const points = [];
            // Draw from -90° (nadir) to +90° (zenith)
            for (let alt = -90; alt <= 90; alt += 5) {
                const altRad = (alt / 180) * Math.PI;
                const r = radius * Math.cos(altRad);
                const y = radius * Math.sin(altRad);
                points.push(new THREE.Vector3(
                    r * Math.sin(azRad),
                    y,
                    r * Math.cos(azRad)
                ));
            }
            
            const geometry = new THREE.BufferGeometry().setFromPoints(points);
            const line = new THREE.Line(geometry, gridMaterial);
            this.scene.add(line);
        }
        
        // Mark Zenith (top) and Nadir (bottom)
        const zenithGeom = new THREE.SphereGeometry(1.5, 16, 16);
        const zenithMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });
        const zenith = new THREE.Mesh(zenithGeom, zenithMat);
        zenith.position.set(0, radius, 0);
        this.scene.add(zenith);
        
        const nadirGeom = new THREE.SphereGeometry(1.5, 16, 16);
        const nadirMat = new THREE.MeshBasicMaterial({ color: 0xff00ff });
        const nadir = new THREE.Mesh(nadirGeom, nadirMat);
        nadir.position.set(0, -radius, 0);
        this.scene.add(nadir);
    }
    
    addCompassDirections(radius) {
        const directions = [
            { label: 'N', angle: 0, color: 0xff4444 },
            { label: 'NE', angle: 45, color: 0x888888 },
            { label: 'E', angle: 90, color: 0xffff44 },
            { label: 'SE', angle: 135, color: 0x888888 },
            { label: 'S', angle: 180, color: 0x44ff44 },
            { label: 'SW', angle: 225, color: 0x888888 },
            { label: 'W', angle: 270, color: 0x44ffff },
            { label: 'NW', angle: 315, color: 0x888888 }
        ];
        
        this.compassLabels = [];
        
        directions.forEach(dir => {
            const angleRad = (dir.angle / 180) * Math.PI;
            const x = Math.sin(angleRad) * radius * 0.95;
            const z = -Math.cos(angleRad) * radius * 0.95;
            
            // Vertical line marker
            const lineGeom = new THREE.BufferGeometry();
            const lineHeight = dir.label.length === 1 ? 8 : 4;
            lineGeom.setAttribute('position', new THREE.Float32BufferAttribute([
                x, 0, z,
                x, lineHeight, z
            ], 3));
            const lineMat = new THREE.LineBasicMaterial({ 
                color: dir.color, 
                transparent: true, 
                opacity: 0.9 
            });
            const line = new THREE.Line(lineGeom, lineMat);
            this.scene.add(line);
            
            // Store for CSS label
            this.compassLabels.push({
                label: dir.label,
                color: dir.color,
                position: { x: x, y: lineHeight + 3, z: z }
            });
        });
    }
    
    createLabels() {
        this.labelContainer = document.createElement('div');
        this.labelContainer.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;overflow:hidden;';
        document.body.appendChild(this.labelContainer);
        
        // Star labels
        this.starData.forEach(star => {
            if (star.name && LABELED_STARS.includes(star.name)) {
                const label = document.createElement('div');
                label.className = 'star-label';
                label.textContent = star.name;
                label.style.display = 'none';
                this.labelContainer.appendChild(label);
                this.labels.push({ element: label, star, type: 'star' });
            }
        });
        
        // Planet labels
        PLANET_POSITIONS.forEach((planet, index) => {
            const label = document.createElement('div');
            label.className = 'star-label planet-label';
            label.textContent = planet.name;
            label.style.display = 'none';
            label.style.color = '#' + planet.color.toString(16).padStart(6, '0');
            this.labelContainer.appendChild(label);
            
            const pos = raDecToCartesian(planet.ra, planet.dec, this.sphereRadius);
            this.planetLabels.push({ 
                element: label, 
                position: pos,
                planetIndex: index
            });
        });
        
        // ISS label
        const issLabelEl = document.createElement('div');
        issLabelEl.className = 'star-label iss-label';
        issLabelEl.innerHTML = '🛰️ ISS';
        issLabelEl.style.display = 'none';
        this.labelContainer.appendChild(issLabelEl);
        this.issLabel = {
            element: issLabelEl,
            position: { x: 0, y: 0, z: 0 }
        };
        
        // Compass direction labels
        if (this.compassLabels) {
            this.compassLabelElements = [];
            this.compassLabels.forEach(dir => {
                const label = document.createElement('div');
                label.className = 'compass-label';
                label.textContent = dir.label;
                label.style.color = '#' + dir.color.toString(16).padStart(6, '0');
                label.style.display = 'none';
                this.labelContainer.appendChild(label);
                this.compassLabelElements.push({
                    element: label,
                    position: dir.position
                });
            });
        }
        
        console.log(`Created ${this.labels.length} star labels, ${this.planetLabels.length} planet labels, and ISS label`);
    }
    
    updatePlanetLabelsData() {
        PLANET_POSITIONS.forEach((planet, index) => {
            if (this.planetLabels[index]) {
                const pos = raDecToCartesian(planet.ra, planet.dec, this.sphereRadius);
                this.planetLabels[index].position = pos;
            }
        });
    }
    
    updateLabels() {
        if (!this.labels || !this.stars) return;
        
        const width = window.innerWidth;
        const height = window.innerHeight;
        
        // Update star labels
        this.labels.forEach(({ element, star }) => {
            const pos = new THREE.Vector3(star.position.x, star.position.y, star.position.z);
            pos.applyMatrix4(this.stars.matrixWorld);
            pos.project(this.camera);
            
            if (pos.z > 1) {
                element.style.display = 'none';
                return;
            }
            
            const x = (pos.x * 0.5 + 0.5) * width;
            const y = (-pos.y * 0.5 + 0.5) * height;
            
            if (x < -50 || x > width + 50 || y < -50 || y > height + 50) {
                element.style.display = 'none';
                return;
            }
            
            element.style.display = 'block';
            element.style.left = x + 'px';
            element.style.top = y + 'px';
        });
        
        // Update planet labels
        this.planetLabels.forEach(({ element, position }) => {
            const pos = new THREE.Vector3(position.x, position.y, position.z);
            pos.applyMatrix4(this.planetGroup.matrixWorld);
            pos.project(this.camera);
            
            if (pos.z > 1) {
                element.style.display = 'none';
                return;
            }
            
            const x = (pos.x * 0.5 + 0.5) * width;
            const y = (-pos.y * 0.5 + 0.5) * height;
            
            if (x < -50 || x > width + 50 || y < -50 || y > height + 50) {
                element.style.display = 'none';
                return;
            }
            
            element.style.display = 'block';
            element.style.left = x + 'px';
            element.style.top = (y - 15) + 'px';
        });
        
        // Update ISS label
        if (this.issLabel && ISS_POSITION) {
            const pos = new THREE.Vector3(
                this.issLabel.position.x, 
                this.issLabel.position.y, 
                this.issLabel.position.z
            );
            pos.applyMatrix4(this.issGroup.matrixWorld);
            pos.project(this.camera);
            
            if (pos.z > 1) {
                this.issLabel.element.style.display = 'none';
            } else {
                const x = (pos.x * 0.5 + 0.5) * width;
                const y = (-pos.y * 0.5 + 0.5) * height;
                
                if (x < -50 || x > width + 50 || y < -50 || y > height + 50) {
                    this.issLabel.element.style.display = 'none';
                } else {
                    this.issLabel.element.style.display = 'block';
                    this.issLabel.element.style.left = x + 'px';
                    this.issLabel.element.style.top = (y - 20) + 'px';
                }
            }
        }
        
        // Update compass labels (fixed, don't rotate with stars)
        if (this.compassLabelElements) {
            this.compassLabelElements.forEach(({ element, position }) => {
                const pos = new THREE.Vector3(position.x, position.y, position.z);
                pos.project(this.camera);
                
                if (pos.z > 1) {
                    element.style.display = 'none';
                    return;
                }
                
                const x = (pos.x * 0.5 + 0.5) * width;
                const y = (-pos.y * 0.5 + 0.5) * height;
                
                if (x < -50 || x > width + 50 || y < -50 || y > height + 50) {
                    element.style.display = 'none';
                    return;
                }
                
                element.style.display = 'block';
                element.style.left = x + 'px';
                element.style.top = y + 'px';
            });
        }
    }
    
    setupControls() {
        const canvas = this.renderer.domElement;
        
        canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
        canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
        canvas.addEventListener('mouseup', () => this.onMouseUp());
        canvas.addEventListener('mouseleave', () => this.onMouseUp());
        canvas.addEventListener('wheel', (e) => this.onWheel(e));
        canvas.addEventListener('dblclick', () => this.resetView());
        
        canvas.addEventListener('touchstart', (e) => this.onTouchStart(e), { passive: false });
        canvas.addEventListener('touchmove', (e) => this.onTouchMove(e), { passive: false });
        canvas.addEventListener('touchend', () => this.onTouchEnd());
        
        canvas.style.cursor = 'grab';
    }
    
    onMouseDown(event) {
        this.isDragging = true;
        this.previousMousePosition = { x: event.clientX, y: event.clientY };
        this.renderer.domElement.style.cursor = 'grabbing';
    }
    
    onMouseMove(event) {
        if (this.isDragging) {
            const deltaX = event.clientX - this.previousMousePosition.x;
            const deltaY = event.clientY - this.previousMousePosition.y;
            
            this.azimuth -= deltaX * 0.3;
            this.altitude += deltaY * 0.3;
            this.altitude = Math.max(-89, Math.min(89, this.altitude));
            this.azimuth = ((this.azimuth % 360) + 360) % 360;
            
            this.previousMousePosition = { x: event.clientX, y: event.clientY };
            this.updateViewInfo();
        } else {
            this.checkHover(event);
        }
    }
    
    onMouseUp() {
        this.isDragging = false;
        this.renderer.domElement.style.cursor = 'grab';
    }
    
    onTouchStart(event) {
        if (event.touches.length === 1) {
            this.isDragging = true;
            this.touchStartPosition = {
                x: event.touches[0].clientX,
                y: event.touches[0].clientY
            };
        }
        event.preventDefault();
    }
    
    onTouchMove(event) {
        if (this.isDragging && event.touches.length === 1) {
            const deltaX = event.touches[0].clientX - this.touchStartPosition.x;
            const deltaY = event.touches[0].clientY - this.touchStartPosition.y;
            
            this.azimuth -= deltaX * 0.3;
            this.altitude += deltaY * 0.3;
            this.altitude = Math.max(-89, Math.min(89, this.altitude));
            this.azimuth = ((this.azimuth % 360) + 360) % 360;
            
            this.touchStartPosition = {
                x: event.touches[0].clientX,
                y: event.touches[0].clientY
            };
            
            this.updateViewInfo();
        }
        event.preventDefault();
    }
    
    onTouchEnd() {
        this.isDragging = false;
    }
    
    onWheel(event) {
        const fov = this.camera.fov + event.deltaY * 0.05;
        this.camera.fov = Math.max(20, Math.min(90, fov));
        this.camera.updateProjectionMatrix();
        event.preventDefault();
    }
    
    resetView() {
        this.azimuth = 180;
        this.altitude = 45;
        this.camera.fov = 60;
        this.camera.updateProjectionMatrix();
        this.updateViewInfo();
    }
    
    checkHover(event) {
        if (!this.stars) return;
        
        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
        
        this.raycaster.setFromCamera(this.mouse, this.camera);
        
        // Check ISS first
        if (this.issMesh && this.issMesh.visible) {
            const issIntersects = this.raycaster.intersectObject(this.issMesh);
            if (issIntersects.length > 0) {
                this.showISSTooltip(event.clientX, event.clientY);
                return;
            }
        }
        
        // Check planets
        for (const mesh of this.planetMeshes) {
            const intersects = this.raycaster.intersectObject(mesh);
            if (intersects.length > 0) {
                const planet = PLANET_POSITIONS[mesh.userData.planetIndex];
                this.showPlanetTooltip(planet, event.clientX, event.clientY);
                return;
            }
        }
        
        // Check stars
        const intersects = this.raycaster.intersectObject(this.stars);
        
        if (intersects.length > 0) {
            const index = intersects[0].index;
            if (index < this.starData.length) {
                const star = this.starData[index];
                this.showStarTooltip(star, event.clientX, event.clientY);
                return;
            }
        }
        this.hideTooltip();
    }
    
    showStarTooltip(star, x, y) {
        let designation = '';
        if (star.bayer && star.constellation) {
            designation = `${star.bayer} ${star.constellation}`;
        } else if (star.flamsteed && star.constellation) {
            designation = `${star.flamsteed} ${star.constellation}`;
        } else if (star.constellation) {
            designation = star.constellation;
        }
        
        const nameDisplay = star.name ? `<div class="star-name">${star.name}</div>` : '';
        
        this.tooltip.innerHTML = `
            ${nameDisplay}
            <div class="star-info">
                ${designation ? designation + '<br>' : ''}
                Magnitude: ${star.mag.toFixed(2)}<br>
                RA: ${star.ra.toFixed(3)}h, Dec: ${star.dec.toFixed(2)}°
                ${star.tempK ? '<br>Color temp: ' + star.tempK + 'K' : ''}
            </div>
        `;
        this.tooltip.style.left = (x + 15) + 'px';
        this.tooltip.style.top = (y + 15) + 'px';
        this.tooltip.classList.add('visible');
    }
    
    showPlanetTooltip(planet, x, y) {
        let typeLabel = 'Planet';
        let extraInfo = `Distance: ${planet.distance.toFixed(2)} AU<br>From Sun: ${planet.distanceFromSun ? planet.distanceFromSun.toFixed(2) : '0'} AU`;
        
        if (planet.isSun) {
            typeLabel = 'Star';
            extraInfo = 'Distance: 1.00 AU';
        } else if (planet.isMoon) {
            typeLabel = 'Moon';
            const distKm = Math.round(planet.distance * 149597870.7);
            extraInfo = `Distance: ${distKm.toLocaleString()} km<br>Phase: ${planet.phaseName} (${Math.round(planet.phase * 100)}%)`;
        }
        
        this.tooltip.innerHTML = `
            <div class="star-name" style="color: #${planet.color.toString(16).padStart(6, '0')}">${planet.name}</div>
            <div class="star-info">
                ${typeLabel}<br>
                RA: ${planet.ra.toFixed(3)}h, Dec: ${planet.dec.toFixed(2)}°<br>
                ${extraInfo}
            </div>
        `;
        this.tooltip.style.left = (x + 15) + 'px';
        this.tooltip.style.top = (y + 15) + 'px';
        this.tooltip.classList.add('visible');
    }
    
    showISSTooltip(x, y) {
        if (!ISS_POSITION) return;
        
        this.tooltip.innerHTML = `
            <div class="star-name" style="color: #00ff88">🛰️ International Space Station</div>
            <div class="star-info">
                Latitude: ${ISS_POSITION.latitude.toFixed(4)}°<br>
                Longitude: ${ISS_POSITION.longitude.toFixed(4)}°<br>
                Altitude: ${ISS_POSITION.altitude.toFixed(0)} km<br>
                Velocity: ${ISS_POSITION.velocity.toFixed(0)} km/h<br>
                <span style="color: #888; font-size: 0.7em;">Updates every 5 seconds</span>
            </div>
        `;
        this.tooltip.style.left = (x + 15) + 'px';
        this.tooltip.style.top = (y + 15) + 'px';
        this.tooltip.classList.add('visible');
    }
    
    hideTooltip() {
        this.tooltip.classList.remove('visible');
    }
    
    updateViewInfo() {
        document.getElementById('azimuth').textContent = Math.round(this.azimuth) + '°';
        document.getElementById('altitude').textContent = Math.round(this.altitude) + '°';
    }
    
    updateTimeDisplay() {
        const now = new Date();
        const timeStr = now.toLocaleTimeString() + ' ' + now.toLocaleDateString();
        document.getElementById('time-text').textContent = timeStr;
    }
    
    detectLocation() {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    this.latitude = position.coords.latitude;
                    this.longitude = position.coords.longitude;
                    this.updateLocationDisplay();
                    if (this.stars) this.rotateStarsForLocation();
                },
                () => {
                    this.detectLocationByIP();
                }
            );
        } else {
            this.detectLocationByIP();
        }
    }
    
    detectLocationByIP() {
        fetch('https://ipapi.co/json/')
            .then(response => response.json())
            .then(data => {
                this.latitude = data.latitude || 48.0;
                this.longitude = data.longitude || 11.0;
                this.city = data.city;
                this.updateLocationDisplay();
                if (this.stars) this.rotateStarsForLocation();
            })
            .catch(() => {
                this.updateLocationDisplay();
                if (this.stars) this.rotateStarsForLocation();
            });
    }
    
    updateLocationDisplay() {
        const lat = this.latitude.toFixed(2);
        const lon = this.longitude.toFixed(2);
        const latDir = this.latitude >= 0 ? 'N' : 'S';
        const lonDir = this.longitude >= 0 ? 'E' : 'W';
        const cityText = this.city ? `${this.city} - ` : '';
        document.getElementById('location-text').textContent = 
            `${cityText}${Math.abs(lat)}°${latDir}, ${Math.abs(lon)}°${lonDir}`;
    }
    
    rotateStarsForLocation() {
        if (!this.stars) return;
        
        const lst = this.calculateLST();
        
        // Latitude tilt: rotate around X so celestial pole is at correct altitude
        // At 50°N, pole should be 50° above North horizon (tilt by 40°)
        const latTilt = (90 - this.latitude) * Math.PI / 180;
        
        // Sidereal rotation: rotate around Y so RA=LST is on south meridian
        // Added 180° to correct N/S flip
        const lstRot = -(lst * 15 + 90 + 180) * Math.PI / 180;
        
        this.stars.rotation.order = 'XYZ';
        this.stars.rotation.x = latTilt;
        this.stars.rotation.y = lstRot;
        this.stars.rotation.z = 0;
        
        // Keep planets and ISS in sync
        this.updatePlanetGroupRotation();
        this.updateISSGroupRotation();
    }
    
    calculateLST() {
        const now = new Date(); // Always use current time
        
        const year = now.getUTCFullYear();
        const month = now.getUTCMonth() + 1;
        const day = now.getUTCDate();
        const hour = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
        
        let jd;
        if (month <= 2) {
            jd = Math.floor(365.25 * (year - 1)) + Math.floor(30.6001 * (month + 13)) + day + 1720995;
        } else {
            jd = Math.floor(365.25 * year) + Math.floor(30.6001 * (month + 1)) + day + 1720995;
        }
        jd += hour / 24 - 0.5;
        
        const T = (jd - 2451545.0) / 36525.0;
        let gmst = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 
                   0.000387933 * T * T - T * T * T / 38710000;
        gmst = ((gmst % 360) + 360) % 360;
        
        let lst = gmst / 15 + this.longitude / 15;
        lst = ((lst % 24) + 24) % 24;
        
        return lst;
    }
    
    updateCamera() {
        const azRad = (this.azimuth / 180) * Math.PI;
        const altRad = (this.altitude / 180) * Math.PI;
        
        const x = Math.cos(altRad) * Math.sin(azRad);
        const y = Math.sin(altRad);
        const z = -Math.cos(altRad) * Math.cos(azRad);
        
        this.camera.lookAt(x, y, z);
    }
    
    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        
        if (this.stars) {
            this.stars.material.uniforms.pixelRatio.value = window.devicePixelRatio;
        }
        
        this.planetMeshes.forEach(mesh => {
            mesh.material.uniforms.size.value = mesh.userData.size * window.devicePixelRatio * 2;
        });
        
        if (this.issMaterial) {
            this.issMaterial.uniforms.size.value = 8.0 * window.devicePixelRatio;
        }
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        // Update ISS animation
        this.issAnimationTime += 0.016; // ~60fps
        if (this.issMaterial) {
            this.issMaterial.uniforms.time.value = this.issAnimationTime;
        }
        
        this.updateCamera();
        this.updateLabels();
        this.renderer.render(this.scene, this.camera);
    }
}

// Initialize starmap when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.starmap = new Starmap();
});
