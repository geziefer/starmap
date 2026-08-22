/**
 * Interactive 3D Starmap
 * Renders the night sky as seen from a specific location on Earth
 * Uses the Yale Bright Star Catalog with 9096 real stars
 * Plus all 8 planets with real-time orbital positions
 */

class Starmap {
    constructor() {
        this.container = document.getElementById('canvas-container');
        this.tooltip = document.getElementById('star-tooltip');
        this.labels = [];
        this.planetMeshes = [];
        this.planetLabels = [];
        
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
        
        this.init();
        this.setupControls();
        this.detectLocation();
        this.updateTimeDisplay();
        
        // Wait for star catalog to load
        if (catalogLoaded) {
            this.createStars();
            this.createPlanets();
            this.createLabels();
            this.animate();
        } else {
            window.addEventListener('starCatalogLoaded', () => {
                this.createStars();
                this.createPlanets();
                this.createLabels();
                this.animate();
            });
        }
        
        // Update time every second
        setInterval(() => this.updateTimeDisplay(), 1000);
        
        // Update planet positions every minute
        setInterval(() => this.updatePlanets(), 60000);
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
        // Create a group to hold all planets (so they rotate with stars)
        this.planetGroup = new THREE.Group();
        this.scene.add(this.planetGroup);
        
        // Create planet sprites
        PLANET_POSITIONS.forEach((planet, index) => {
            const pos = raDecToCartesian(planet.ra, planet.dec, this.sphereRadius);
            
            // Create planet sprite with custom shader for disc appearance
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
                        
                        // Solid disc with slight edge softening
                        float alpha = 1.0 - smoothstep(0.35, 0.45, dist);
                        
                        // Slight shading for 3D effect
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
        
        // Apply same rotation as stars
        this.updatePlanetGroupRotation();
        
        console.log(`Rendered ${PLANET_POSITIONS.length} planets`);
    }
    
    updatePlanets() {
        // Update planet positions (they've been recalculated by planets.js)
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
        
        // Update labels
        this.updatePlanetLabelsData();
    }
    
    updatePlanetGroupRotation() {
        if (!this.planetGroup || !this.stars) return;
        this.planetGroup.rotation.copy(this.stars.rotation);
    }
    
    addHorizon(radius) {
        const geometry = new THREE.RingGeometry(radius * 0.98, radius * 1.02, 128);
        const material = new THREE.MeshBasicMaterial({
            color: 0x1a1a2e,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.3
        });
        const horizon = new THREE.Mesh(geometry, material);
        horizon.rotation.x = Math.PI / 2;
        this.scene.add(horizon);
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
        
        // Planet labels (all planets get labels)
        PLANET_POSITIONS.forEach((planet, index) => {
            const label = document.createElement('div');
            label.className = 'star-label planet-label';
            label.textContent = planet.name;
            label.style.display = 'none';
            label.style.color = '#' + planet.color.toString(16).padStart(6, '0');
            label.style.fontWeight = 'bold';
            this.labelContainer.appendChild(label);
            
            const pos = raDecToCartesian(planet.ra, planet.dec, this.sphereRadius);
            this.planetLabels.push({ 
                element: label, 
                position: pos,
                planetIndex: index
            });
        });
        
        console.log(`Created ${this.labels.length} star labels and ${this.planetLabels.length} planet labels`);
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
            element.style.top = (y - 15) + 'px'; // Offset above planet
        });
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
        
        // Check planets first (they're more interesting)
        let foundPlanet = false;
        for (const mesh of this.planetMeshes) {
            const intersects = this.raycaster.intersectObject(mesh);
            if (intersects.length > 0) {
                const planet = PLANET_POSITIONS[mesh.userData.planetIndex];
                this.showPlanetTooltip(planet, event.clientX, event.clientY);
                foundPlanet = true;
                break;
            }
        }
        
        if (foundPlanet) return;
        
        // Then check stars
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
        this.tooltip.innerHTML = `
            <div class="star-name" style="color: #${planet.color.toString(16).padStart(6, '0')}">${planet.name}</div>
            <div class="star-info">
                Planet<br>
                RA: ${planet.ra.toFixed(3)}h, Dec: ${planet.dec.toFixed(2)}°<br>
                Distance: ${planet.distance.toFixed(2)} AU<br>
                From Sun: ${planet.distanceFromSun.toFixed(2)} AU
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
        const lstRad = (lst / 24) * 2 * Math.PI;
        const latRad = (this.latitude / 180) * Math.PI;
        
        this.stars.rotation.x = (Math.PI / 2) - latRad;
        this.stars.rotation.y = -lstRad;
        
        // Keep planets in sync
        this.updatePlanetGroupRotation();
    }
    
    calculateLST() {
        const now = this.observationTime;
        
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
        
        // Update planet sizes
        this.planetMeshes.forEach(mesh => {
            mesh.material.uniforms.size.value = mesh.userData.size * window.devicePixelRatio * 2;
        });
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        this.updateCamera();
        this.updateLabels();
        this.renderer.render(this.scene, this.camera);
    }
}

// Initialize starmap when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.starmap = new Starmap();
});
