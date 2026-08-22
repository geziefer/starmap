/**
 * ISS (International Space Station) real-time tracking
 * Uses the Open Notify API for current position
 * 
 * The ISS orbits at ~400km altitude, completing an orbit every ~93 minutes
 * We need to convert its geographic position to celestial coordinates (RA/Dec)
 */

let ISS_POSITION = null;
let issUpdateInterval = null;

/**
 * Fetch current ISS position from Open Notify API
 */
async function fetchISSPosition() {
    try {
        const response = await fetch('http://api.open-notify.org/iss-now.json');
        const data = await response.json();
        
        if (data.message === 'success') {
            const lat = parseFloat(data.iss_position.latitude);
            const lon = parseFloat(data.iss_position.longitude);
            const timestamp = data.timestamp;
            
            // Convert geographic to celestial coordinates
            const celestial = geoToEquatorial(lat, lon, new Date(timestamp * 1000));
            
            ISS_POSITION = {
                name: 'ISS',
                latitude: lat,
                longitude: lon,
                ra: celestial.ra,
                dec: celestial.dec,
                altitude: 408, // Average altitude in km
                velocity: 27600, // Average velocity in km/h
                timestamp: timestamp
            };
            
            console.log(`ISS position updated: ${lat.toFixed(2)}°, ${lon.toFixed(2)}° → RA: ${celestial.ra.toFixed(2)}h, Dec: ${celestial.dec.toFixed(1)}°`);
            
            // Dispatch event for starmap to update
            window.dispatchEvent(new CustomEvent('issPositionUpdated'));
        }
    } catch (error) {
        console.error('Failed to fetch ISS position:', error);
        // Try alternative API
        fetchISSPositionAlternative();
    }
}

/**
 * Alternative ISS position source (wheretheiss.at)
 */
async function fetchISSPositionAlternative() {
    try {
        const response = await fetch('https://api.wheretheiss.at/v1/satellites/25544');
        const data = await response.json();
        
        const lat = data.latitude;
        const lon = data.longitude;
        
        const celestial = geoToEquatorial(lat, lon, new Date());
        
        ISS_POSITION = {
            name: 'ISS',
            latitude: lat,
            longitude: lon,
            ra: celestial.ra,
            dec: celestial.dec,
            altitude: data.altitude,
            velocity: data.velocity,
            timestamp: data.timestamp
        };
        
        console.log(`ISS position (alt API): ${lat.toFixed(2)}°, ${lon.toFixed(2)}°`);
        window.dispatchEvent(new CustomEvent('issPositionUpdated'));
        
    } catch (error) {
        console.error('Failed to fetch ISS position from alternative API:', error);
    }
}

/**
 * Convert geographic coordinates (lat/lon) to equatorial coordinates (RA/Dec)
 * This gives the position in the sky where the ISS appears from Earth's center
 * 
 * For a proper calculation, we'd need the observer's position, but this gives
 * the sub-satellite point projected onto the celestial sphere
 */
function geoToEquatorial(lat, lon, date) {
    // Calculate Greenwich Mean Sidereal Time
    const gmst = calculateGMST(date);
    
    // The ISS's RA is related to its longitude and the current sidereal time
    // RA = GMST + longitude (converted to hours)
    let ra = gmst + lon / 15;
    ra = ((ra % 24) + 24) % 24;
    
    // Dec is approximately equal to latitude for objects at Earth's surface
    // For the ISS at 400km altitude, there's a small parallax effect we ignore
    const dec = lat;
    
    return { ra, dec };
}

/**
 * Calculate Greenwich Mean Sidereal Time in hours
 */
function calculateGMST(date) {
    const jd = dateToJulian(date);
    const T = (jd - 2451545.0) / 36525.0;
    
    let gmst = 280.46061837 + 360.98564736629 * (jd - 2451545.0) +
               0.000387933 * T * T - T * T * T / 38710000;
    
    gmst = ((gmst % 360) + 360) % 360;
    return gmst / 15; // Convert to hours
}

/**
 * Convert Date to Julian Date
 */
function dateToJulian(date) {
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + 1;
    const day = date.getUTCDate();
    const hour = date.getUTCHours() + date.getUTCMinutes() / 60 + 
                 date.getUTCSeconds() / 3600 + date.getUTCMilliseconds() / 3600000;
    
    let y = year;
    let m = month;
    if (m <= 2) {
        y -= 1;
        m += 12;
    }
    
    const A = Math.floor(y / 100);
    const B = 2 - A + Math.floor(A / 4);
    
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + 
           day + hour / 24 + B - 1524.5;
}

/**
 * Start ISS tracking with specified update interval
 */
function startISSTracking(intervalSeconds = 5) {
    // Initial fetch
    fetchISSPosition();
    
    // Set up recurring updates
    if (issUpdateInterval) {
        clearInterval(issUpdateInterval);
    }
    issUpdateInterval = setInterval(fetchISSPosition, intervalSeconds * 1000);
    
    console.log(`ISS tracking started (updating every ${intervalSeconds} seconds)`);
}

/**
 * Stop ISS tracking
 */
function stopISSTracking() {
    if (issUpdateInterval) {
        clearInterval(issUpdateInterval);
        issUpdateInterval = null;
    }
}

// Start tracking immediately with 5-second updates
startISSTracking(5);
