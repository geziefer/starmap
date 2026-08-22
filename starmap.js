/**
 * Interactive 3D Starmap
 * Renders the night sky as seen from a specific location on Earth
 * Uses the Yale Bright Star Catalog with 9096 real stars
 */

class Starmap {
    constructor() {
        this.container = document.getElementById('canvas-container');
        this.tooltip = document.getElementById('star-tooltip');
        this.labels = [];
        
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
        
        this.init();
        this.setupControls();
        this.detectLocation();
        this.updateTimeDisplay();
        
        // Wait for star catalog to load
        if (catalogLoaded) {
            this.createStars();
            this.createLabels();
            this.animate();
        } else {
            window.addEventListener('starCatalogLoaded', () => {
                this.createStars();
                this.createLabels();
                this.animate();
            });
        }
        
        // Update time every second
        setInterval(() => this.updateTimeDisplay(), 1000);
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
        
        // Raycaster for star hover detection
        this.raycaster = new THREE.Raycaster();
        this.raycaster.params.Points.threshold = 0.8;
        this.mouse = new THREE.Vector2();
    }
    
    createStars() {
        const sphereRadius = 100;
        
        // Create geometry for all stars
        const positions = [];
        const colors = [];
        const sizes = [];
        this.starData = [];
        
        STAR_CATALOG.forEach((star, index) => {
            const pos = raDecToCartesian(star.ra, star.dec, sphereRadius);
            positions.push(pos.x, pos.y, pos.z);
            
            // Use color temperature if available, otherwise estimate from magnitude
            const color = star.tempK ? 
                getStarColorFromTemp(star.tempK) : 
                getStarColorFromTemp(5800 + (2 - star.mag) * 500);
            colors.push(color.r, color.g, color.b);
            
            sizes.push(getStarSize(star.mag));
            
            this.starData.push({
                index,
                ...star,
                position: pos
            });
        });
        
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
        
        // Custom shader material for variable-size stars with glow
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
                    
                    // Soft glow effect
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
        
        // Add horizon reference
        this.addHorizon(sphereRadius);
        
        // Apply location-based rotation
        this.rotateStarsForLocation();
        
        console.log(`Rendered ${STAR_CATALOG.length} stars`);
    }
    
    addHorizon(radius) {
        // Create a subtle horizon plane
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
        
        // Add cardinal direction markers
        this.addCardinalMarkers(radius);
    }
    
    addCardinalMarkers(radius) {
        const directions = [
            { label: 'N', angle: 0 },
            { label: 'E', angle: 90 },
            { label: 'S', angle: 180 },
            { label: 'W', angle: 270 }
        ];
        
        // We'll add these as CSS labels that update with the view
        this.cardinalLabels = directions;
    }
    
    createLabels() {
        // Create CSS labels for well-known stars
        this.labelContainer = document.createElement('div');
        this.labelContainer.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;overflow:hidden;';
        document.body.appendChild(this.labelContainer);
        
        this.starData.forEach(star => {
            if (star.name && LABELED_STARS.includes(star.name)) {
                const label = document.createElement('div');
                label.className = 'star-label';
                label.textContent = star.name;
                label.style.display = 'none';
                this.labelContainer.appendChild(label);
                this.labels.push({ element: label, star });
            }
        });
        
        console.log(`Created ${this.labels.length} star labels`);
    }
    
    updateLabels() {
        if (!this.labels) return;
        
        const width = window.innerWidth;
        const height = window.innerHeight;
        
        this.labels.forEach(({ element, star }) => {
            const pos = new THREE.Vector3(star.position.x, star.position.y, star.position.z);
            
            // Apply the same rotation as the star sphere
            pos.applyMatrix4(this.stars.matrixWorld);
            pos.project(this.camera);
            
            // Check if star is in front of camera
            const isBehind = pos.z > 1;
            
            if (isBehind) {
                element.style.display = 'none';
                return;
            }
            
            const x = (pos.x * 0.5 + 0.5) * width;
            const y = (-pos.y * 0.5 + 0.5) * height;
            
            // Check if on screen with margin
            if (x < -50 || x > width + 50 || y < -50 || y > height + 50) {
                element.style.display = 'none';
                return;
            }
            
            element.style.display = 'block';
            element.style.left = x + 'px';
            element.style.top = y + 'px';
        });
    }
    
    setupControls() {
        const canvas = this.renderer.domElement;
        
        // Mouse controls
        canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
        canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
        canvas.addEventListener('mouseup', () => this.onMouseUp());
        canvas.addEventListener('mouseleave', () => this.onMouseUp());
        canvas.addEventListener('wheel', (e) => this.onWheel(e));
        canvas.addEventListener('dblclick', () => this.resetView());
        
        // Touch controls
        canvas.addEventListener('touchstart', (e) => this.onTouchStart(e), { passive: false });
        canvas.addEventListener('touchmove', (e) => this.onTouchMove(e), { passive: false });
        canvas.addEventListener('touchend', () => this.onTouchEnd());
        
        // Set initial cursor
        canvas.style.cursor = 'grab';
    }
    
    onMouseDown(event) {
        this.isDragging = true;
        this.previousMousePosition = {
            x: event.clientX,
            y: event.clientY
        };
        this.renderer.domElement.style.cursor = 'grabbing';
    }
    
    onMouseMove(event) {
        if (this.isDragging) {
            const deltaX = event.clientX - this.previousMousePosition.x;
            const deltaY = event.clientY - this.previousMousePosition.y;
            
            // Adjust azimuth and altitude based on drag
            this.azimuth -= deltaX * 0.3;
            this.altitude += deltaY * 0.3;
            
            // Clamp altitude to prevent flipping
            this.altitude = Math.max(-89, Math.min(89, this.altitude));
            
            // Normalize azimuth
            this.azimuth = ((this.azimuth % 360) + 360) % 360;
            
            this.previousMousePosition = {
                x: event.clientX,
                y: event.clientY
            };
            
            this.updateViewInfo();
        } else {
            // Check for star hover
            this.checkStarHover(event);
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
        // Zoom by changing FOV
        const fov = this.camera.fov + event.deltaY * 0.05;
        this.camera.fov = Math.max(20, Math.min(90, fov));
        this.camera.updateProjectionMatrix();
        event.preventDefault();
    }
    
    resetView() {
        this.azimuth = 180; // South
        this.altitude = 45;
        this.camera.fov = 60;
        this.camera.updateProjectionMatrix();
        this.updateViewInfo();
    }
    
    checkStarHover(event) {
        if (!this.stars) return;
        
        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
        
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObject(this.stars);
        
        if (intersects.length > 0) {
            const index = intersects[0].index;
            if (index < this.starData.length) {
                const star = this.starData[index];
                this.showTooltip(star, event.clientX, event.clientY);
                return;
            }
        }
        this.hideTooltip();
    }
    
    showTooltip(star, x, y) {
        // Build star designation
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
        // Try GPS first
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    this.latitude = position.coords.latitude;
                    this.longitude = position.coords.longitude;
                    this.updateLocationDisplay();
                    if (this.stars) this.rotateStarsForLocation();
                },
                (error) => {
                    console.log('GPS not available, using IP geolocation...');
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
        
        // Calculate Local Sidereal Time
        const lst = this.calculateLST();
        
        // Rotate for sidereal time (around Y axis)
        const lstRad = (lst / 24) * 2 * Math.PI;
        
        // Rotate for latitude - tilt the celestial sphere
        // At equator (lat=0), celestial equator is overhead
        // At poles (lat=90), celestial pole is overhead
        const latRad = (this.latitude / 180) * Math.PI;
        
        // Apply rotations
        this.stars.rotation.x = (Math.PI / 2) - latRad;
        this.stars.rotation.y = -lstRad;
    }
    
    calculateLST() {
        const now = this.observationTime;
        
        // Julian Date calculation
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
        
        // Greenwich Mean Sidereal Time
        const T = (jd - 2451545.0) / 36525.0;
        let gmst = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 
                   0.000387933 * T * T - T * T * T / 38710000;
        gmst = ((gmst % 360) + 360) % 360;
        
        // Local Sidereal Time = GMST + longitude
        let lst = gmst / 15 + this.longitude / 15;
        lst = ((lst % 24) + 24) % 24;
        
        return lst;
    }
    
    updateCamera() {
        // Convert azimuth and altitude to camera look direction
        const azRad = (this.azimuth / 180) * Math.PI;
        const altRad = (this.altitude / 180) * Math.PI;
        
        // Calculate look direction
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
