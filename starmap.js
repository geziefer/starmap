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
            this.createConstellations();
            this.createLabels();
            this.setupSearch();
            this.setupConstellationToggle();
            this.animate();
        } else {
            window.addEventListener('starCatalogLoaded', () => {
                this.createStars();
                this.createPlanets();
                this.createISS();
                this.createConstellations();
                this.createLabels();
                this.setupSearch();
                this.setupConstellationToggle();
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
        setInterval(() => this.rotateHorizonForLocation(), 10000);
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
        // Stars stay fixed in celestial coordinates
        // Horizon rotation is set in addHorizon
        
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
        
        // Planets stay fixed in celestial coordinates - no rotation needed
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
        
        // ISS stays fixed in celestial coordinates - no rotation needed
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
        // ISS stays fixed in celestial coordinates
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
    
    // Stars, planets, and ISS are now fixed in celestial coordinates
    // No rotation sync needed - only the horizon rotates
    
    createConstellations() {
        // Build star name to position map
        this.starNameMap = buildStarNameMap();
        
        // Create a group for all constellation lines and labels
        this.constellationGroup = new THREE.Group();
        this.constellationGroup.visible = false;  // Default off
        this.scene.add(this.constellationGroup);
        
        // Store constellation label data
        this.constellationLabels = [];
        
        const lineMaterial = new THREE.LineBasicMaterial({
            color: 0xccaa44,
            transparent: true,
            opacity: 0.6
        });
        
        CONSTELLATION_LINES.forEach(constellation => {
            const starPositions = [];
            let foundLines = 0;
            let missingStars = [];
            
            constellation.lines.forEach(([star1Name, star2Name]) => {
                const star1 = this.starNameMap[star1Name];
                const star2 = this.starNameMap[star2Name];
                
                if (!star1) missingStars.push(star1Name);
                if (!star2) missingStars.push(star2Name);
                
                if (star1 && star2) {
                    foundLines++;
                    const pos1 = raDecToCartesian(star1.ra, star1.dec, this.sphereRadius * 0.99);
                    const pos2 = raDecToCartesian(star2.ra, star2.dec, this.sphereRadius * 0.99);
                    
                    const geometry = new THREE.BufferGeometry().setFromPoints([
                        new THREE.Vector3(pos1.x, pos1.y, pos1.z),
                        new THREE.Vector3(pos2.x, pos2.y, pos2.z)
                    ]);
                    
                    const line = new THREE.Line(geometry, lineMaterial);
                    this.constellationGroup.add(line);
                    
                    starPositions.push(pos1, pos2);
                }
            });
            
            if (missingStars.length > 0) {
                console.log(`${constellation.name}: ${foundLines}/${constellation.lines.length} lines, missing: ${[...new Set(missingStars)].join(', ')}`);
            }
            
            // Calculate center position for label
            if (starPositions.length > 0) {
                const center = { x: 0, y: 0, z: 0 };
                starPositions.forEach(pos => {
                    center.x += pos.x;
                    center.y += pos.y;
                    center.z += pos.z;
                });
                center.x /= starPositions.length;
                center.y /= starPositions.length;
                center.z /= starPositions.length;
                
                // Normalize to sphere surface
                const len = Math.sqrt(center.x * center.x + center.y * center.y + center.z * center.z);
                center.x = center.x / len * this.sphereRadius;
                center.y = center.y / len * this.sphereRadius;
                center.z = center.z / len * this.sphereRadius;
                
                this.constellationLabels.push({
                    name: constellation.name,
                    abbr: constellation.abbr,
                    position: center
                });
            }
        });
        
        console.log(`Created ${CONSTELLATION_LINES.length} constellations`);
    }
    
    setupConstellationToggle() {
        const toggle = document.getElementById('constellations-toggle');
        
        toggle.addEventListener('change', () => {
            const visible = toggle.checked;
            
            if (this.constellationGroup) {
                this.constellationGroup.visible = visible;
            }
            
            // Toggle constellation labels
            if (this.constellationLabelElements) {
                this.constellationLabelElements.forEach(({ element }) => {
                    element.style.display = visible ? '' : 'none';
                });
            }
        });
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
    
    addHorizon(radius) {
        // Create a group for all horizon-related objects
        // This group will be rotated to match observer's location
        this.horizonGroup = new THREE.Group();
        this.scene.add(this.horizonGroup);
        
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
        this.horizonGroup.add(horizonRing);
        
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
        this.horizonGroup.add(dome);
        
        // Add celestial coordinate grid (fixed to stars)
        this.addCelestialGrid(radius);
        
        // Compass direction markers (part of horizon group)
        this.addCompassDirections(radius);
        
        // Apply initial horizon rotation for location
        this.rotateHorizonForLocation();
    }
    
    addCelestialGrid(radius) {
        // Celestial coordinate grid - FIXED with the stars, not rotating
        const gridMaterial = new THREE.LineBasicMaterial({
            color: 0x5588aa,
            transparent: true,
            opacity: 0.5,
            linewidth: 2  // Note: linewidth may not work on all systems
        });
        
        const eqMaterial = new THREE.LineBasicMaterial({
            color: 0x66aacc,
            transparent: true,
            opacity: 0.7,
            linewidth: 3
        });
        
        // Store grid label positions
        this.gridLabels = [];
        
        // Declination circles (every 10°: -80° to +80°)
        for (let dec = -80; dec <= 80; dec += 10) {
            const material = (dec === 0) ? eqMaterial : gridMaterial;
            this.addDeclinationCircle(radius, dec, material);
            
            // Add Dec labels at 4 positions (near RA = 0h, 6h, 12h, 18h)
            if (dec !== 0) {  // Skip equator, we'll label RA there
                [0, 6, 12, 18].forEach(ra => {
                    const pos = this.raDecToPosition(ra, dec, radius);
                    this.gridLabels.push({
                        text: `${dec > 0 ? '+' : ''}${dec}°`,
                        position: pos,
                        type: 'dec'
                    });
                });
            }
        }
        
        // Right Ascension lines (every 2 hours = every 30°)
        for (let ra = 0; ra < 24; ra += 2) {
            this.addRALine(radius, ra, gridMaterial);
            
            // Add RA labels on the celestial equator (Dec = 0)
            const pos = this.raDecToPosition(ra, 0, radius);
            this.gridLabels.push({
                text: `${ra}h`,
                position: pos,
                type: 'ra'
            });
        }
        
        // Mark North Celestial Pole (NCP) - should be where Polaris is
        const ncpGeom = new THREE.SphereGeometry(2, 16, 16);
        const ncpMat = new THREE.MeshBasicMaterial({ color: 0xff4444 });
        const ncp = new THREE.Mesh(ncpGeom, ncpMat);
        ncp.position.set(0, radius, 0);  // Dec = +90°
        this.scene.add(ncp);
        
        // Mark South Celestial Pole (SCP)
        const scpGeom = new THREE.SphereGeometry(2, 16, 16);
        const scpMat = new THREE.MeshBasicMaterial({ color: 0x44ff44 });
        const scp = new THREE.Mesh(scpGeom, scpMat);
        scp.position.set(0, -radius, 0);  // Dec = -90°
        this.scene.add(scp);
        
        // Store for labels
        this.celestialPoles = {
            ncp: { x: 0, y: radius, z: 0 },
            scp: { x: 0, y: -radius, z: 0 }
        };
        
        // Add ecliptic line (path of the Sun through the year)
        this.addEcliptic(radius);
    }
    
    addEcliptic(radius) {
        // The ecliptic is tilted 23.44° from the celestial equator
        const obliquity = 23.44 * Math.PI / 180;
        
        const eclipticMaterial = new THREE.LineBasicMaterial({
            color: 0xff6644,  // Orange-red for the Sun's path
            transparent: true,
            opacity: 0.6
        });
        
        const points = [];
        const segments = 128;
        
        for (let i = 0; i <= segments; i++) {
            // Ecliptic longitude (0 to 360°)
            const eclLon = (i / segments) * 2 * Math.PI;
            
            // Convert ecliptic to equatorial coordinates
            // RA and Dec from ecliptic longitude (assuming ecliptic latitude = 0 for the ecliptic line itself)
            const ra = Math.atan2(Math.sin(eclLon) * Math.cos(obliquity), Math.cos(eclLon));
            const dec = Math.asin(Math.sin(eclLon) * Math.sin(obliquity));
            
            // Convert to 3D position
            const x = radius * Math.cos(dec) * Math.cos(ra);
            const y = radius * Math.sin(dec);
            const z = -radius * Math.cos(dec) * Math.sin(ra);
            
            points.push(new THREE.Vector3(x, y, z));
        }
        
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const ecliptic = new THREE.Line(geometry, eclipticMaterial);
        this.scene.add(ecliptic);
    }
    
    raDecToPosition(ra, dec, radius) {
        const raRad = (ra / 24) * 2 * Math.PI;
        const decRad = (dec / 180) * Math.PI;
        return {
            x: radius * Math.cos(decRad) * Math.cos(raRad),
            y: radius * Math.sin(decRad),
            z: -radius * Math.cos(decRad) * Math.sin(raRad)
        };
    }
    
    addDeclinationCircle(radius, dec, material) {
        const decRad = (dec / 180) * Math.PI;
        const circleRadius = radius * Math.cos(decRad);
        const y = radius * Math.sin(decRad);
        
        const segments = 64;
        const points = [];
        for (let i = 0; i <= segments; i++) {
            const raRad = (i / segments) * Math.PI * 2;
            points.push(new THREE.Vector3(
                circleRadius * Math.cos(raRad),
                y,
                -circleRadius * Math.sin(raRad)
            ));
        }
        
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const circle = new THREE.Line(geometry, material);
        this.scene.add(circle);  // Fixed with stars, not in horizonGroup
    }
    
    addRALine(radius, ra, material) {
        // RA line from SCP to NCP
        const raRad = (ra / 24) * 2 * Math.PI;
        
        const points = [];
        for (let dec = -90; dec <= 90; dec += 5) {
            const decRad = (dec / 180) * Math.PI;
            const r = radius * Math.cos(decRad);
            const y = radius * Math.sin(decRad);
            points.push(new THREE.Vector3(
                r * Math.cos(raRad),
                y,
                -r * Math.sin(raRad)
            ));
        }
        
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const line = new THREE.Line(geometry, material);
        this.scene.add(line);  // Fixed with stars, not in horizonGroup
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
            this.horizonGroup.add(line);  // Part of horizon group
            
            // Store for CSS label (will be transformed with horizonGroup)
            this.compassLabels.push({
                label: dir.label,
                color: dir.color,
                localPosition: { x: x, y: lineHeight + 3, z: z }  // Position relative to group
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
                    localPosition: dir.localPosition  // Position relative to horizonGroup
                });
            });
        }
        
        // Celestial pole labels (fixed in celestial coords)
        if (this.celestialPoles) {
            this.poleLabelElements = [];
            
            // NCP label
            const ncpLabel = document.createElement('div');
            ncpLabel.className = 'star-label';
            ncpLabel.textContent = 'NCP';
            ncpLabel.style.color = '#ff4444';
            ncpLabel.style.display = 'none';
            this.labelContainer.appendChild(ncpLabel);
            this.poleLabelElements.push({
                element: ncpLabel,
                position: this.celestialPoles.ncp
            });
            
            // SCP label
            const scpLabel = document.createElement('div');
            scpLabel.className = 'star-label';
            scpLabel.textContent = 'SCP';
            scpLabel.style.color = '#44ff44';
            scpLabel.style.display = 'none';
            this.labelContainer.appendChild(scpLabel);
            this.poleLabelElements.push({
                element: scpLabel,
                position: this.celestialPoles.scp
            });
        }
        
        // Grid coordinate labels (RA and Dec)
        if (this.gridLabels) {
            this.gridLabelElements = [];
            this.gridLabels.forEach(gridLabel => {
                const label = document.createElement('div');
                label.className = 'grid-label';
                label.textContent = gridLabel.text;
                label.style.color = gridLabel.type === 'ra' ? '#66aacc' : '#5588aa';
                label.style.fontSize = '10px';
                label.style.display = 'none';
                this.labelContainer.appendChild(label);
                this.gridLabelElements.push({
                    element: label,
                    position: gridLabel.position
                });
            });
        }
        
        // Constellation labels (hidden by default)
        if (this.constellationLabels) {
            this.constellationLabelElements = [];
            this.constellationLabels.forEach(constellation => {
                const label = document.createElement('div');
                label.className = 'constellation-label';
                label.textContent = constellation.name;
                label.style.display = 'none';  // Hidden until toggle is on
                this.labelContainer.appendChild(label);
                this.constellationLabelElements.push({
                    element: label,
                    position: constellation.position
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
        
        // Update star labels (fixed in celestial coords - no rotation)
        this.labels.forEach(({ element, star }) => {
            const pos = new THREE.Vector3(star.position.x, star.position.y, star.position.z);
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
        
        // Update planet labels (fixed in celestial coords - no rotation)
        this.planetLabels.forEach(({ element, position }) => {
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
            element.style.top = (y - 15) + 'px';
        });
        
        // Update ISS label (fixed in celestial coords)
        if (this.issLabel && ISS_POSITION) {
            const pos = new THREE.Vector3(
                this.issLabel.position.x, 
                this.issLabel.position.y, 
                this.issLabel.position.z
            );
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
        
        // Update compass labels (rotate with horizonGroup)
        if (this.compassLabelElements && this.horizonGroup) {
            this.compassLabelElements.forEach(({ element, localPosition }) => {
                const pos = new THREE.Vector3(localPosition.x, localPosition.y, localPosition.z);
                pos.applyMatrix4(this.horizonGroup.matrixWorld);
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
        
        // Update celestial pole labels (fixed in celestial coords)
        if (this.poleLabelElements) {
            this.poleLabelElements.forEach(({ element, position }) => {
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
        
        // Update grid coordinate labels (RA and Dec)
        if (this.gridLabelElements) {
            this.gridLabelElements.forEach(({ element, position }) => {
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
        
        // Update constellation labels (only if visible)
        if (this.constellationLabelElements && this.constellationGroup && this.constellationGroup.visible) {
            this.constellationLabelElements.forEach(({ element, position }) => {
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
    
    setupSearch() {
        const searchInput = document.getElementById('search-input');
        const searchResults = document.getElementById('search-results');
        
        // Build searchable objects list
        this.searchableObjects = [];
        
        // Add stars with names
        STAR_CATALOG.forEach(star => {
            if (star.name) {
                this.searchableObjects.push({
                    name: star.name,
                    type: 'Star',
                    ra: star.ra,
                    dec: star.dec,
                    constellation: star.con
                });
            }
        });
        
        // Add planets
        PLANET_POSITIONS.forEach(planet => {
            this.searchableObjects.push({
                name: planet.name,
                type: planet.name === 'Sun' ? 'Star' : (planet.name === 'Moon' ? 'Moon' : 'Planet'),
                ra: planet.ra,
                dec: planet.dec
            });
        });
        
        searchInput.addEventListener('input', () => {
            const query = searchInput.value.trim().toLowerCase();
            
            if (query.length < 3) {
                searchResults.classList.remove('visible');
                return;
            }
            
            // Find matches
            const matches = this.searchableObjects.filter(obj => 
                obj.name.toLowerCase().includes(query)
            ).slice(0, 10);  // Limit to 10 results
            
            if (matches.length === 0) {
                searchResults.classList.remove('visible');
                return;
            }
            
            // Display results
            searchResults.innerHTML = matches.map(obj => `
                <div class="search-result-item" data-ra="${obj.ra}" data-dec="${obj.dec}">
                    <span class="object-name">${obj.name}</span>
                    <span class="object-type">${obj.type}${obj.constellation ? ' • ' + obj.constellation : ''}</span>
                </div>
            `).join('');
            
            searchResults.classList.add('visible');
            
            // Add click handlers
            searchResults.querySelectorAll('.search-result-item').forEach(item => {
                item.addEventListener('click', () => {
                    const ra = parseFloat(item.dataset.ra);
                    const dec = parseFloat(item.dataset.dec);
                    this.goToObject(ra, dec);
                    searchInput.value = '';
                    searchResults.classList.remove('visible');
                });
            });
        });
        
        // Hide results when clicking outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('#search-container')) {
                searchResults.classList.remove('visible');
            }
        });
        
        // Handle keyboard navigation
        this.selectedSearchIndex = -1;
        
        searchInput.addEventListener('keydown', (e) => {
            const items = searchResults.querySelectorAll('.search-result-item');
            
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                this.selectedSearchIndex = Math.min(this.selectedSearchIndex + 1, items.length - 1);
                this.updateSearchSelection(items);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                this.selectedSearchIndex = Math.max(this.selectedSearchIndex - 1, 0);
                this.updateSearchSelection(items);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (this.selectedSearchIndex >= 0 && items[this.selectedSearchIndex]) {
                    items[this.selectedSearchIndex].click();
                } else if (items.length > 0) {
                    items[0].click();
                }
            } else if (e.key === 'Escape') {
                searchResults.classList.remove('visible');
                this.selectedSearchIndex = -1;
            }
        });
        
        // Reset selection when input changes
        searchInput.addEventListener('input', () => {
            this.selectedSearchIndex = -1;
        });
    }
    
    updateSearchSelection(items) {
        items.forEach((item, index) => {
            if (index === this.selectedSearchIndex) {
                item.classList.add('selected');
            } else {
                item.classList.remove('selected');
            }
        });
    }
    
    goToObject(ra, dec) {
        // Convert RA/Dec to altitude/azimuth for current location and time
        const lst = this.calculateLST();
        
        // Hour angle = LST - RA
        const ha = (lst - ra) * 15;  // Convert to degrees
        const haRad = ha * Math.PI / 180;
        const decRad = dec * Math.PI / 180;
        const latRad = this.latitude * Math.PI / 180;
        
        // Calculate altitude
        const sinAlt = Math.sin(latRad) * Math.sin(decRad) + 
                       Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
        const altitude = Math.asin(sinAlt) * 180 / Math.PI;
        
        // Calculate azimuth
        const cosAz = (Math.sin(decRad) - Math.sin(latRad) * sinAlt) / 
                      (Math.cos(latRad) * Math.cos(altitude * Math.PI / 180));
        let azimuth = Math.acos(Math.max(-1, Math.min(1, cosAz))) * 180 / Math.PI;
        
        // Adjust azimuth based on hour angle
        if (Math.sin(haRad) > 0) {
            azimuth = 360 - azimuth;
        }
        
        // Set camera to look at the object
        this.azimuth = azimuth;
        this.altitude = Math.max(-89, Math.min(89, altitude));
        this.updateViewInfo();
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
                    if (this.horizonGroup) this.rotateHorizonForLocation();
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
                if (this.horizonGroup) this.rotateHorizonForLocation();
            })
            .catch(() => {
                this.updateLocationDisplay();
                if (this.horizonGroup) this.rotateHorizonForLocation();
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
    
    rotateHorizonForLocation() {
        // In celestial coordinate mode, stars are FIXED
        // The horizon rotates to show observer's view
        if (!this.horizonGroup) return;
        
        const lst = this.calculateLST();
        
        // The horizon plane needs to be positioned so that:
        // 1. The NCP appears at altitude = latitude above the North point
        // 2. Objects with RA = LST are on the meridian (south at highest point)
        
        // In our celestial coords: NCP is at Y=+radius (up)
        // raDecToCartesian: RA=0,Dec=0 -> +X; RA=6h,Dec=0 -> -Z; Dec=90 -> +Y
        
        // For an observer at latitude φ:
        // - The horizon is tilted (90-φ) degrees from the equatorial plane
        // - The tilt axis depends on LST (which RA is on the meridian)
        
        // At LST=0: RA=0 is on meridian. North horizon points toward RA=12h (the hidden pole direction)
        // Actually: North horizon points toward the NCP projection on horizon
        
        // Let's think differently:
        // - Start with horizon flat (equatorial observer)
        // - Rotate around the axis pointing to RA=LST+6h (East point) by (90-lat) degrees
        
        const latTilt = (90 - this.latitude) * Math.PI / 180;
        
        // LST in degrees: this tells us which RA is on the south meridian
        const lstDeg = lst * 15;
        
        // The East point on the horizon corresponds to RA = LST + 6h
        // We need to tilt around that axis
        // In celestial coords, RA is measured from +X axis
        // RA=0 -> +X, RA=6h -> -Z, RA=12h -> -X, RA=18h -> +Z
        
        // For the tilt: we rotate so the NCP (at +Y) appears at angle = latitude from zenith
        // The tilt axis is perpendicular to the meridian, i.e., along E-W direction
        // E-W direction in celestial coords rotates with LST
        
        // Rotation order: first rotate around Y by LST to align meridian, then tilt around X
        // But we need the OPPOSITE rotation since we're rotating the horizon, not the sky
        
        // Actually, let's use a cleaner approach with a rotation matrix
        // The horizon normal (zenith) in celestial coords is:
        // Start at NCP (0,1,0), rotate by (90-lat) toward the meridian direction
        
        // Meridian points toward RA=LST, Dec=0 on the celestial equator
        // That direction is: (cos(lstRad), 0, -sin(lstRad)) using our coord system
        
        const lstRad = lstDeg * Math.PI / 180;
        
        // Set rotation: 
        // Y rotation: LST aligns the meridian
        // X rotation: latitude tilt
        this.horizonGroup.rotation.order = 'YXZ';
        this.horizonGroup.rotation.y = lstRad + Math.PI / 2;  // Adjust by 90°
        this.horizonGroup.rotation.x = latTilt;
        this.horizonGroup.rotation.z = 0;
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
        // Camera looks in horizon coordinates (azimuth/altitude)
        // But the scene is in celestial coordinates, so we need to transform
        
        // First, calculate look direction in local horizon coords
        // (where horizon is flat, zenith is up)
        const azRad = (this.azimuth / 180) * Math.PI;
        const altRad = (this.altitude / 180) * Math.PI;
        
        // Direction in horizon frame: N=-Z, E=+X, Up=+Y
        let lookX = Math.cos(altRad) * Math.sin(azRad);
        let lookY = Math.sin(altRad);
        let lookZ = -Math.cos(altRad) * Math.cos(azRad);
        
        // Up vector in horizon frame is always (0, 1, 0)
        let upX = 0, upY = 1, upZ = 0;
        
        // Now transform both vectors through the horizon group's rotation
        // to get them in celestial coordinates
        if (this.horizonGroup) {
            const lookVec = new THREE.Vector3(lookX, lookY, lookZ);
            const upVec = new THREE.Vector3(upX, upY, upZ);
            
            // Apply the same rotation as the horizon group
            lookVec.applyEuler(this.horizonGroup.rotation);
            upVec.applyEuler(this.horizonGroup.rotation);
            
            this.camera.up.copy(upVec);
            this.camera.lookAt(lookVec);
        } else {
            // Fallback before horizon is created
            this.camera.lookAt(lookX, lookY, lookZ);
        }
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
