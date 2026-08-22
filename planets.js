/**
 * Planet positions using simplified orbital elements
 * Calculates real-time RA/Dec for all 8 planets
 * 
 * Based on JPL's approximate positions for planets:
 * https://ssd.jpl.nasa.gov/planets/approx_pos.html
 */

const PLANETS = [
    { 
        name: "Mercury", 
        color: 0xB5B5B5,
        size: 2.5,
        // Orbital elements (J2000, rates per century)
        a: [0.38709927, 0.00000037],      // semi-major axis (AU)
        e: [0.20563593, 0.00001906],      // eccentricity
        I: [7.00497902, -0.00594749],     // inclination (deg)
        L: [252.25032350, 149472.67411175], // mean longitude (deg)
        w: [77.45779628, 0.16047689],     // longitude of perihelion (deg)
        O: [48.33076593, -0.12534081]     // longitude of ascending node (deg)
    },
    { 
        name: "Venus", 
        color: 0xE6C87A,
        size: 3.0,
        a: [0.72333566, 0.00000390],
        e: [0.00677672, -0.00004107],
        I: [3.39467605, -0.00078890],
        L: [181.97909950, 58517.81538729],
        w: [131.60246718, 0.00268329],
        O: [76.67984255, -0.27769418]
    },
    { 
        name: "Mars", 
        color: 0xE27B58,
        size: 2.5,
        a: [1.52371034, 0.00001847],
        e: [0.09339410, 0.00007882],
        I: [1.84969142, -0.00813131],
        L: [-4.55343205, 19140.30268499],
        w: [-23.94362959, 0.44441088],
        O: [49.55953891, -0.29257343]
    },
    { 
        name: "Jupiter", 
        color: 0xD4A574,
        size: 4.0,
        a: [5.20288700, -0.00011607],
        e: [0.04838624, -0.00013253],
        I: [1.30439695, -0.00183714],
        L: [34.39644051, 3034.74612775],
        w: [14.72847983, 0.21252668],
        O: [100.47390909, 0.20469106]
    },
    { 
        name: "Saturn", 
        color: 0xE8D5A3,
        size: 3.5,
        a: [9.53667594, -0.00125060],
        e: [0.05386179, -0.00050991],
        I: [2.48599187, 0.00193609],
        L: [49.95424423, 1222.49362201],
        w: [92.59887831, -0.41897216],
        O: [113.66242448, -0.28867794]
    },
    { 
        name: "Uranus", 
        color: 0x9FC4D4,
        size: 3.0,
        a: [19.18916464, -0.00196176],
        e: [0.04725744, -0.00004397],
        I: [0.77263783, -0.00242939],
        L: [313.23810451, 428.48202785],
        w: [170.95427630, 0.40805281],
        O: [74.01692503, 0.04240589]
    },
    { 
        name: "Neptune", 
        color: 0x5B7FDE,
        size: 3.0,
        a: [30.06992276, 0.00026291],
        e: [0.00859048, 0.00005105],
        I: [1.77004347, 0.00035372],
        L: [-55.12002969, 218.45945325],
        w: [44.96476227, -0.32241464],
        O: [131.78422574, -0.00508664]
    }
];

// Earth's orbital elements (needed for heliocentric to geocentric conversion)
const EARTH = {
    a: [1.00000261, 0.00000562],
    e: [0.01671123, -0.00004392],
    I: [-0.00001531, -0.01294668],
    L: [100.46457166, 35999.37244981],
    w: [102.93768193, 0.32327364],
    O: [0.0, 0.0]
};

/**
 * Calculate Julian Date from JavaScript Date
 */
function dateToJD(date) {
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + 1;
    const day = date.getUTCDate();
    const hour = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
    
    let y = year;
    let m = month;
    if (m <= 2) {
        y -= 1;
        m += 12;
    }
    
    const A = Math.floor(y / 100);
    const B = 2 - A + Math.floor(A / 4);
    
    const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + hour / 24 + B - 1524.5;
    return jd;
}

/**
 * Calculate centuries since J2000.0
 */
function julianCenturies(jd) {
    return (jd - 2451545.0) / 36525.0;
}

/**
 * Normalize angle to 0-360 degrees
 */
function normalizeAngle(angle) {
    angle = angle % 360;
    if (angle < 0) angle += 360;
    return angle;
}

/**
 * Convert degrees to radians
 */
function degToRad(deg) {
    return deg * Math.PI / 180;
}

/**
 * Convert radians to degrees
 */
function radToDeg(rad) {
    return rad * 180 / Math.PI;
}

/**
 * Solve Kepler's equation for eccentric anomaly
 */
function solveKepler(M, e, tolerance = 1e-6) {
    M = degToRad(M);
    let E = M + e * Math.sin(M); // Initial guess
    
    for (let i = 0; i < 100; i++) {
        const dE = (M - E + e * Math.sin(E)) / (1 - e * Math.cos(E));
        E += dE;
        if (Math.abs(dE) < tolerance) break;
    }
    
    return E;
}

/**
 * Calculate heliocentric coordinates for a planet
 */
function getHeliocentricCoords(planet, T) {
    // Get orbital elements at time T
    const a = planet.a[0] + planet.a[1] * T;
    const e = planet.e[0] + planet.e[1] * T;
    const I = planet.I[0] + planet.I[1] * T;
    const L = normalizeAngle(planet.L[0] + planet.L[1] * T);
    const w = normalizeAngle(planet.w[0] + planet.w[1] * T);
    const O = normalizeAngle(planet.O[0] + planet.O[1] * T);
    
    // Mean anomaly
    const M = normalizeAngle(L - w);
    
    // Solve Kepler's equation
    const E = solveKepler(M, e);
    
    // True anomaly
    const v = 2 * Math.atan2(
        Math.sqrt(1 + e) * Math.sin(E / 2),
        Math.sqrt(1 - e) * Math.cos(E / 2)
    );
    
    // Distance from Sun
    const r = a * (1 - e * Math.cos(E));
    
    // Heliocentric coordinates in orbital plane
    const xOrb = r * Math.cos(v);
    const yOrb = r * Math.sin(v);
    
    // Convert to ecliptic coordinates
    const wRad = degToRad(w - O);
    const ORad = degToRad(O);
    const IRad = degToRad(I);
    
    const cosO = Math.cos(ORad);
    const sinO = Math.sin(ORad);
    const cosI = Math.cos(IRad);
    const sinI = Math.sin(IRad);
    const cosW = Math.cos(wRad);
    const sinW = Math.sin(wRad);
    
    const x = (cosO * cosW - sinO * sinW * cosI) * xOrb + (-cosO * sinW - sinO * cosW * cosI) * yOrb;
    const y = (sinO * cosW + cosO * sinW * cosI) * xOrb + (-sinO * sinW + cosO * cosW * cosI) * yOrb;
    const z = (sinW * sinI) * xOrb + (cosW * sinI) * yOrb;
    
    return { x, y, z, r };
}

/**
 * Convert heliocentric ecliptic to geocentric equatorial coordinates (RA/Dec)
 */
function helioToGeoEquatorial(helio, earthHelio) {
    // Geocentric ecliptic coordinates
    const xGeo = helio.x - earthHelio.x;
    const yGeo = helio.y - earthHelio.y;
    const zGeo = helio.z - earthHelio.z;
    
    // Obliquity of ecliptic (J2000)
    const eps = degToRad(23.43928);
    
    // Convert to equatorial coordinates
    const xEq = xGeo;
    const yEq = yGeo * Math.cos(eps) - zGeo * Math.sin(eps);
    const zEq = yGeo * Math.sin(eps) + zGeo * Math.cos(eps);
    
    // Calculate RA and Dec
    const ra = radToDeg(Math.atan2(yEq, xEq)) / 15; // Convert to hours
    const dec = radToDeg(Math.asin(zEq / Math.sqrt(xEq * xEq + yEq * yEq + zEq * zEq)));
    
    // Distance from Earth (AU)
    const dist = Math.sqrt(xGeo * xGeo + yGeo * yGeo + zGeo * zGeo);
    
    return {
        ra: ((ra % 24) + 24) % 24,
        dec: dec,
        distance: dist
    };
}

/**
 * Calculate current positions for all planets
 */
function calculatePlanetPositions(date = new Date()) {
    const jd = dateToJD(date);
    const T = julianCenturies(jd);
    
    // Get Earth's position
    const earthHelio = getHeliocentricCoords(EARTH, T);
    
    // Calculate each planet's position
    return PLANETS.map(planet => {
        const helio = getHeliocentricCoords(planet, T);
        const geo = helioToGeoEquatorial(helio, earthHelio);
        
        return {
            name: planet.name,
            color: planet.color,
            size: planet.size,
            ra: geo.ra,
            dec: geo.dec,
            distance: geo.distance,
            distanceFromSun: helio.r
        };
    });
}

// Export for use in starmap
let PLANET_POSITIONS = [];

function updatePlanetPositions() {
    PLANET_POSITIONS = calculatePlanetPositions();
    console.log('Planet positions updated:', PLANET_POSITIONS.map(p => 
        `${p.name}: RA=${p.ra.toFixed(2)}h, Dec=${p.dec.toFixed(1)}°`
    ).join(', '));
}

// Calculate initial positions
updatePlanetPositions();

// Update every minute (planets move slowly)
setInterval(updatePlanetPositions, 60000);
