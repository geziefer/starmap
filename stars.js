/**
 * Yale Bright Star Catalog (BSC5)
 * Contains all 9096 stars visible to the naked eye (magnitude ≤ 6.5)
 * 
 * Data source: https://brettonw.github.io/YaleBrightStarCatalog/
 * Coordinates are J2000.0 epoch
 * 
 * This file is auto-generated from the Yale BSC5 catalog.
 * Only the brightest stars have common names (N field).
 */

// Stars that should show labels (brightest and most well-known)
const LABELED_STARS = [
    "Sirius", "Canopus", "Arcturus", "Vega", "Capella", "Rigel", "Procyon",
    "Betelgeuse", "Altair", "Aldebaran", "Antares", "Spica", "Pollux",
    "Fomalhaut", "Deneb", "Regulus", "Polaris", "Castor", "Alpheratz",
    "Mirach", "Almach", "Hamal", "Menkar", "Algol", "Mirfak", "Elnath",
    "Mira", "Alnilam", "Alnitak", "Mintaka", "Bellatrix", "Saiph",
    "Adhara", "Wezen", "Mirzam", "Aludra", "Alhena", "Mebsuta", "Tejat",
    "Alphard", "Regulus", "Denebola", "Dubhe", "Merak", "Phecda", "Megrez",
    "Alioth", "Mizar", "Alkaid", "Cor Caroli", "Spica", "Arcturus",
    "Alphecca", "Rasalhague", "Rasalgethi", "Vega", "Sheliak", "Sulafat",
    "Altair", "Tarazed", "Albireo", "Deneb", "Sadr", "Gienah", "Enif",
    "Scheat", "Markab", "Algenib", "Diphda", "Achernar", "Ankaa",
    "Peacock", "Alnair", "Fomalhaut", "Nunki", "Kaus Australis",
    "Shaula", "Sargas", "Antares", "Graffias", "Dschubba", "Acrux",
    "Gacrux", "Mimosa", "Hadar", "Rigil Kentaurus", "Menkent", "Atria"
];

// Constellation abbreviation to full name mapping
const CONSTELLATIONS = {
    "And": "Andromeda", "Ant": "Antlia", "Aps": "Apus", "Aqr": "Aquarius",
    "Aql": "Aquila", "Ara": "Ara", "Ari": "Aries", "Aur": "Auriga",
    "Boo": "Boötes", "Cae": "Caelum", "Cam": "Camelopardalis", "Cnc": "Cancer",
    "CVn": "Canes Venatici", "CMa": "Canis Major", "CMi": "Canis Minor",
    "Cap": "Capricornus", "Car": "Carina", "Cas": "Cassiopeia", "Cen": "Centaurus",
    "Cep": "Cepheus", "Cet": "Cetus", "Cha": "Chamaeleon", "Cir": "Circinus",
    "Col": "Columba", "Com": "Coma Berenices", "CrA": "Corona Australis",
    "CrB": "Corona Borealis", "Crv": "Corvus", "Crt": "Crater", "Cru": "Crux",
    "Cyg": "Cygnus", "Del": "Delphinus", "Dor": "Dorado", "Dra": "Draco",
    "Equ": "Equuleus", "Eri": "Eridanus", "For": "Fornax", "Gem": "Gemini",
    "Gru": "Grus", "Her": "Hercules", "Hor": "Horologium", "Hya": "Hydra",
    "Hyi": "Hydrus", "Ind": "Indus", "Lac": "Lacerta", "Leo": "Leo",
    "LMi": "Leo Minor", "Lep": "Lepus", "Lib": "Libra", "Lup": "Lupus",
    "Lyn": "Lynx", "Lyr": "Lyra", "Men": "Mensa", "Mic": "Microscopium",
    "Mon": "Monoceros", "Mus": "Musca", "Nor": "Norma", "Oct": "Octans",
    "Oph": "Ophiuchus", "Ori": "Orion", "Pav": "Pavo", "Peg": "Pegasus",
    "Per": "Perseus", "Phe": "Phoenix", "Pic": "Pictor", "Psc": "Pisces",
    "PsA": "Piscis Austrinus", "Pup": "Puppis", "Pyx": "Pyxis", "Ret": "Reticulum",
    "Sge": "Sagitta", "Sgr": "Sagittarius", "Sco": "Scorpius", "Scl": "Sculptor",
    "Sct": "Scutum", "Ser": "Serpens", "Sex": "Sextans", "Tau": "Taurus",
    "Tel": "Telescopium", "Tri": "Triangulum", "TrA": "Triangulum Australe",
    "Tuc": "Tucana", "UMa": "Ursa Major", "UMi": "Ursa Minor", "Vel": "Vela",
    "Vir": "Virgo", "Vol": "Volans", "Vul": "Vulpecula"
};

/**
 * Parse RA string "00h 05m 09.9s" to decimal hours
 */
function parseRA(raStr) {
    const match = raStr.match(/(\d+)h\s*(\d+)m\s*([\d.]+)s/);
    if (!match) return 0;
    const hours = parseInt(match[1]);
    const minutes = parseInt(match[2]);
    const seconds = parseFloat(match[3]);
    return hours + minutes / 60 + seconds / 3600;
}

/**
 * Parse Dec string "+45° 13′ 45″" to decimal degrees
 */
function parseDec(decStr) {
    const match = decStr.match(/([+-]?)(\d+)°\s*(\d+)[′']\s*(\d+)[″"]/);
    if (!match) return 0;
    const sign = match[1] === '-' ? -1 : 1;
    const degrees = parseInt(match[2]);
    const minutes = parseInt(match[3]);
    const seconds = parseInt(match[4]);
    return sign * (degrees + minutes / 60 + seconds / 3600);
}

/**
 * Convert Right Ascension (hours) and Declination (degrees) to 3D Cartesian coordinates
 * Returns position on unit sphere
 */
function raDecToCartesian(ra, dec, radius = 1) {
    const raRad = (ra / 24) * 2 * Math.PI;
    const decRad = (dec / 180) * Math.PI;
    
    const x = radius * Math.cos(decRad) * Math.cos(raRad);
    const y = radius * Math.sin(decRad);
    const z = -radius * Math.cos(decRad) * Math.sin(raRad);
    
    return { x, y, z };
}

/**
 * Calculate star color based on color temperature (K)
 * Uses blackbody radiation approximation
 */
function getStarColorFromTemp(tempK) {
    // Convert temperature to RGB using blackbody approximation
    const temp = tempK / 100;
    let r, g, b;
    
    // Red
    if (temp <= 66) {
        r = 255;
    } else {
        r = temp - 60;
        r = 329.698727446 * Math.pow(r, -0.1332047592);
        r = Math.max(0, Math.min(255, r));
    }
    
    // Green
    if (temp <= 66) {
        g = temp;
        g = 99.4708025861 * Math.log(g) - 161.1195681661;
    } else {
        g = temp - 60;
        g = 288.1221695283 * Math.pow(g, -0.0755148492);
    }
    g = Math.max(0, Math.min(255, g));
    
    // Blue
    if (temp >= 66) {
        b = 255;
    } else if (temp <= 19) {
        b = 0;
    } else {
        b = temp - 10;
        b = 138.5177312231 * Math.log(b) - 305.0447927307;
        b = Math.max(0, Math.min(255, b));
    }
    
    return { r: r / 255, g: g / 255, b: b / 255 };
}

/**
 * Calculate star size based on apparent magnitude
 */
function getStarSize(magnitude) {
    // Inverse relationship: brighter (lower mag) = larger
    // Scale from ~4 for brightest to ~0.5 for dimmest
    const minMag = -1.5;  // Sirius
    const maxMag = 6.5;   // Dimmest visible
    const minSize = 0.5;
    const maxSize = 4.0;
    
    const normalized = (maxMag - magnitude) / (maxMag - minMag);
    return minSize + normalized * (maxSize - minSize);
}

// The Yale Bright Star Catalog will be loaded asynchronously
let STAR_CATALOG = [];
let catalogLoaded = false;

/**
 * Load the star catalog from the embedded data or fetch from CDN
 */
async function loadStarCatalog() {
    try {
        // Try to fetch from the Yale BSC GitHub Pages
        const response = await fetch('https://brettonw.github.io/YaleBrightStarCatalog/bsc5-short.json');
        const data = await response.json();
        
        // Convert to our internal format
        STAR_CATALOG = data.map(star => ({
            hr: star.HR,
            name: star.N || null,
            constellation: star.C ? CONSTELLATIONS[star.C] || star.C : null,
            ra: parseRA(star.RA),
            dec: parseDec(star.Dec),
            mag: parseFloat(star.V),
            tempK: star.K ? parseInt(star.K) : 5800, // Default to sun-like if missing
            bayer: star.B || null,
            flamsteed: star.F || null
        })).filter(star => !isNaN(star.ra) && !isNaN(star.dec) && !isNaN(star.mag));
        
        catalogLoaded = true;
        console.log(`Loaded ${STAR_CATALOG.length} stars from Yale Bright Star Catalog`);
        
        // Trigger event to notify starmap that catalog is ready
        window.dispatchEvent(new CustomEvent('starCatalogLoaded'));
        
    } catch (error) {
        console.error('Failed to load star catalog:', error);
        // Fall back to a minimal built-in catalog
        loadFallbackCatalog();
    }
}

/**
 * Fallback catalog with just the brightest stars if fetch fails
 */
function loadFallbackCatalog() {
    STAR_CATALOG = [
        { name: "Sirius", ra: 6.752, dec: -16.716, mag: -1.46, tempK: 9940, constellation: "Canis Major" },
        { name: "Canopus", ra: 6.399, dec: -52.696, mag: -0.72, tempK: 7350, constellation: "Carina" },
        { name: "Arcturus", ra: 14.261, dec: 19.182, mag: -0.05, tempK: 4286, constellation: "Boötes" },
        { name: "Vega", ra: 18.616, dec: 38.784, mag: 0.03, tempK: 9602, constellation: "Lyra" },
        { name: "Capella", ra: 5.278, dec: 45.998, mag: 0.08, tempK: 5700, constellation: "Auriga" },
        { name: "Rigel", ra: 5.242, dec: -8.202, mag: 0.13, tempK: 12100, constellation: "Orion" },
        { name: "Procyon", ra: 7.655, dec: 5.225, mag: 0.34, tempK: 6530, constellation: "Canis Minor" },
        { name: "Betelgeuse", ra: 5.919, dec: 7.407, mag: 0.50, tempK: 3500, constellation: "Orion" },
        { name: "Altair", ra: 19.846, dec: 8.868, mag: 0.77, tempK: 7550, constellation: "Aquila" },
        { name: "Aldebaran", ra: 4.599, dec: 16.509, mag: 0.85, tempK: 3910, constellation: "Taurus" },
        { name: "Antares", ra: 16.490, dec: -26.432, mag: 0.96, tempK: 3500, constellation: "Scorpius" },
        { name: "Spica", ra: 13.420, dec: -11.161, mag: 1.04, tempK: 22400, constellation: "Virgo" },
        { name: "Pollux", ra: 7.755, dec: 28.026, mag: 1.14, tempK: 4666, constellation: "Gemini" },
        { name: "Fomalhaut", ra: 22.960, dec: -29.622, mag: 1.16, tempK: 8590, constellation: "Piscis Austrinus" },
        { name: "Deneb", ra: 20.690, dec: 45.280, mag: 1.25, tempK: 8525, constellation: "Cygnus" },
        { name: "Regulus", ra: 10.139, dec: 11.967, mag: 1.35, tempK: 12460, constellation: "Leo" },
        { name: "Polaris", ra: 2.530, dec: 89.264, mag: 1.98, tempK: 6015, constellation: "Ursa Minor" },
        { name: "Castor", ra: 7.577, dec: 31.888, mag: 1.58, tempK: 10300, constellation: "Gemini" },
    ];
    catalogLoaded = true;
    console.log('Using fallback star catalog with', STAR_CATALOG.length, 'stars');
    window.dispatchEvent(new CustomEvent('starCatalogLoaded'));
}

// Start loading the catalog immediately
loadStarCatalog();
