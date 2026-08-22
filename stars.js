/**
 * Star catalog with brightest stars visible to naked eye
 * Data includes: Right Ascension (hours), Declination (degrees), 
 * Apparent Magnitude, and common names
 * 
 * Coordinates are J2000.0 epoch
 */

const STAR_CATALOG = [
    // The brightest stars (magnitude < 1.5)
    { name: "Sirius", ra: 6.752, dec: -16.716, mag: -1.46, constellation: "Canis Major" },
    { name: "Canopus", ra: 6.399, dec: -52.696, mag: -0.72, constellation: "Carina" },
    { name: "Rigil Kentaurus", ra: 14.660, dec: -60.835, mag: -0.27, constellation: "Centaurus" },
    { name: "Arcturus", ra: 14.261, dec: 19.182, mag: -0.05, constellation: "Boötes" },
    { name: "Vega", ra: 18.616, dec: 38.784, mag: 0.03, constellation: "Lyra" },
    { name: "Capella", ra: 5.278, dec: 45.998, mag: 0.08, constellation: "Auriga" },
    { name: "Rigel", ra: 5.242, dec: -8.202, mag: 0.13, constellation: "Orion" },
    { name: "Procyon", ra: 7.655, dec: 5.225, mag: 0.34, constellation: "Canis Minor" },
    { name: "Achernar", ra: 1.629, dec: -57.237, mag: 0.46, constellation: "Eridanus" },
    { name: "Betelgeuse", ra: 5.919, dec: 7.407, mag: 0.50, constellation: "Orion" },
    { name: "Hadar", ra: 14.064, dec: -60.373, mag: 0.61, constellation: "Centaurus" },
    { name: "Altair", ra: 19.846, dec: 8.868, mag: 0.77, constellation: "Aquila" },
    { name: "Acrux", ra: 12.443, dec: -63.099, mag: 0.76, constellation: "Crux" },
    { name: "Aldebaran", ra: 4.599, dec: 16.509, mag: 0.85, constellation: "Taurus" },
    { name: "Antares", ra: 16.490, dec: -26.432, mag: 0.96, constellation: "Scorpius" },
    { name: "Spica", ra: 13.420, dec: -11.161, mag: 1.04, constellation: "Virgo" },
    { name: "Pollux", ra: 7.755, dec: 28.026, mag: 1.14, constellation: "Gemini" },
    { name: "Fomalhaut", ra: 22.960, dec: -29.622, mag: 1.16, constellation: "Piscis Austrinus" },
    { name: "Deneb", ra: 20.690, dec: 45.280, mag: 1.25, constellation: "Cygnus" },
    { name: "Mimosa", ra: 12.795, dec: -59.689, mag: 1.30, constellation: "Crux" },
    { name: "Regulus", ra: 10.139, dec: 11.967, mag: 1.35, constellation: "Leo" },
    
    // Second magnitude stars (1.5 - 2.0)
    { name: "Adhara", ra: 6.977, dec: -28.972, mag: 1.50, constellation: "Canis Major" },
    { name: "Castor", ra: 7.577, dec: 31.888, mag: 1.58, constellation: "Gemini" },
    { name: "Gacrux", ra: 12.519, dec: -57.113, mag: 1.63, constellation: "Crux" },
    { name: "Shaula", ra: 17.560, dec: -37.104, mag: 1.63, constellation: "Scorpius" },
    { name: "Bellatrix", ra: 5.419, dec: 6.350, mag: 1.64, constellation: "Orion" },
    { name: "Elnath", ra: 5.438, dec: 28.608, mag: 1.65, constellation: "Taurus" },
    { name: "Miaplacidus", ra: 9.220, dec: -69.717, mag: 1.68, constellation: "Carina" },
    { name: "Alnilam", ra: 5.603, dec: -1.202, mag: 1.69, constellation: "Orion" },
    { name: "Alnair", ra: 22.137, dec: -46.961, mag: 1.74, constellation: "Grus" },
    { name: "Alnitak", ra: 5.679, dec: -1.943, mag: 1.77, constellation: "Orion" },
    { name: "Alioth", ra: 12.900, dec: 55.960, mag: 1.77, constellation: "Ursa Major" },
    { name: "Dubhe", ra: 11.062, dec: 61.751, mag: 1.79, constellation: "Ursa Major" },
    { name: "Mirfak", ra: 3.405, dec: 49.861, mag: 1.80, constellation: "Perseus" },
    { name: "Wezen", ra: 7.140, dec: -26.393, mag: 1.84, constellation: "Canis Major" },
    { name: "Sargas", ra: 17.622, dec: -42.998, mag: 1.87, constellation: "Scorpius" },
    { name: "Kaus Australis", ra: 18.403, dec: -34.385, mag: 1.85, constellation: "Sagittarius" },
    { name: "Avior", ra: 8.376, dec: -59.510, mag: 1.86, constellation: "Carina" },
    { name: "Alkaid", ra: 13.792, dec: 49.313, mag: 1.86, constellation: "Ursa Major" },
    { name: "Menkalinan", ra: 5.992, dec: 44.948, mag: 1.90, constellation: "Auriga" },
    { name: "Atria", ra: 16.811, dec: -69.028, mag: 1.92, constellation: "Triangulum Australe" },
    { name: "Alhena", ra: 6.629, dec: 16.399, mag: 1.93, constellation: "Gemini" },
    { name: "Peacock", ra: 20.428, dec: -56.735, mag: 1.94, constellation: "Pavo" },
    { name: "Mirzam", ra: 6.378, dec: -17.956, mag: 1.98, constellation: "Canis Major" },
    { name: "Alphard", ra: 9.460, dec: -8.659, mag: 1.98, constellation: "Hydra" },
    { name: "Polaris", ra: 2.530, dec: 89.264, mag: 1.98, constellation: "Ursa Minor" },
    { name: "Hamal", ra: 2.120, dec: 23.463, mag: 2.00, constellation: "Aries" },
    
    // More stars for a fuller sky (2.0 - 3.0)
    { name: "Diphda", ra: 0.727, dec: -17.987, mag: 2.02, constellation: "Cetus" },
    { name: "Mizar", ra: 13.399, dec: 54.925, mag: 2.04, constellation: "Ursa Major" },
    { name: "Nunki", ra: 18.921, dec: -26.297, mag: 2.05, constellation: "Sagittarius" },
    { name: "Menkent", ra: 14.111, dec: -36.370, mag: 2.06, constellation: "Centaurus" },
    { name: "Saiph", ra: 5.796, dec: -9.670, mag: 2.09, constellation: "Orion" },
    { name: "Alpheratz", ra: 0.140, dec: 29.091, mag: 2.06, constellation: "Andromeda" },
    { name: "Mirach", ra: 1.163, dec: 35.621, mag: 2.06, constellation: "Andromeda" },
    { name: "Kochab", ra: 14.845, dec: 74.156, mag: 2.08, constellation: "Ursa Minor" },
    { name: "Rasalhague", ra: 17.582, dec: 12.560, mag: 2.07, constellation: "Ophiuchus" },
    { name: "Algol", ra: 3.136, dec: 40.956, mag: 2.12, constellation: "Perseus" },
    { name: "Denebola", ra: 11.818, dec: 14.572, mag: 2.14, constellation: "Leo" },
    { name: "Naos", ra: 8.059, dec: -40.003, mag: 2.25, constellation: "Puppis" },
    { name: "Tiaki", ra: 22.711, dec: -46.885, mag: 2.39, constellation: "Grus" },
    { name: "Aspidiske", ra: 9.285, dec: -59.275, mag: 2.25, constellation: "Carina" },
    { name: "Suhail", ra: 9.133, dec: -43.433, mag: 2.21, constellation: "Vela" },
    { name: "Alphecca", ra: 15.578, dec: 26.715, mag: 2.23, constellation: "Corona Borealis" },
    { name: "Mintaka", ra: 5.533, dec: -0.299, mag: 2.23, constellation: "Orion" },
    { name: "Sadr", ra: 20.370, dec: 40.257, mag: 2.20, constellation: "Cygnus" },
    { name: "Eltanin", ra: 17.944, dec: 51.489, mag: 2.23, constellation: "Draco" },
    { name: "Schedar", ra: 0.675, dec: 56.537, mag: 2.24, constellation: "Cassiopeia" },
    { name: "Caph", ra: 0.153, dec: 59.150, mag: 2.28, constellation: "Cassiopeia" },
    { name: "Dschubba", ra: 16.006, dec: -22.622, mag: 2.32, constellation: "Scorpius" },
    { name: "Larawag", ra: 17.202, dec: -43.239, mag: 2.29, constellation: "Scorpius" },
    { name: "Merak", ra: 11.031, dec: 56.382, mag: 2.37, constellation: "Ursa Major" },
    { name: "Ankaa", ra: 0.438, dec: -42.306, mag: 2.39, constellation: "Phoenix" },
    { name: "Enif", ra: 21.736, dec: 9.875, mag: 2.39, constellation: "Pegasus" },
    { name: "Scheat", ra: 23.063, dec: 28.083, mag: 2.42, constellation: "Pegasus" },
    { name: "Sabik", ra: 17.173, dec: -15.725, mag: 2.43, constellation: "Ophiuchus" },
    { name: "Phecda", ra: 11.897, dec: 53.695, mag: 2.44, constellation: "Ursa Major" },
    { name: "Aludra", ra: 7.402, dec: -29.303, mag: 2.45, constellation: "Canis Major" },
    { name: "Markeb", ra: 9.368, dec: -55.011, mag: 2.50, constellation: "Vela" },
    { name: "Navi", ra: 0.945, dec: 60.717, mag: 2.47, constellation: "Cassiopeia" },
    { name: "Markab", ra: 23.079, dec: 15.205, mag: 2.49, constellation: "Pegasus" },
    { name: "Aljanah", ra: 20.770, dec: 33.970, mag: 2.48, constellation: "Cygnus" },
    { name: "Acrab", ra: 16.091, dec: -19.806, mag: 2.62, constellation: "Scorpius" },
    
    // Additional dimmer stars for sky coverage (3.0 - 4.0)
    { name: "Thuban", ra: 14.073, dec: 64.376, mag: 3.65, constellation: "Draco" },
    { name: "Alderamin", ra: 21.310, dec: 62.585, mag: 2.51, constellation: "Cepheus" },
    { name: "Algedi", ra: 20.294, dec: -12.508, mag: 3.57, constellation: "Capricornus" },
    { name: "Deneb Algedi", ra: 21.784, dec: -16.127, mag: 2.87, constellation: "Capricornus" },
    { name: "Zubenelgenubi", ra: 14.848, dec: -16.042, mag: 2.75, constellation: "Libra" },
    { name: "Zubeneschamali", ra: 15.283, dec: -9.383, mag: 2.61, constellation: "Libra" },
    { name: "Unukalhai", ra: 15.737, dec: 6.426, mag: 2.65, constellation: "Serpens" },
    { name: "Kornephoros", ra: 16.503, dec: 21.490, mag: 2.77, constellation: "Hercules" },
    { name: "Albireo", ra: 19.512, dec: 27.960, mag: 3.08, constellation: "Cygnus" },
    { name: "Sheliak", ra: 18.835, dec: 33.363, mag: 3.45, constellation: "Lyra" },
    { name: "Sulafat", ra: 18.982, dec: 32.690, mag: 3.24, constellation: "Lyra" },
    { name: "Alcyone", ra: 3.791, dec: 24.105, mag: 2.87, constellation: "Taurus" },
    { name: "Alcor", ra: 13.420, dec: 54.988, mag: 3.99, constellation: "Ursa Major" },
    { name: "Megrez", ra: 12.257, dec: 57.032, mag: 3.31, constellation: "Ursa Major" },
    { name: "Pherkad", ra: 15.346, dec: 71.834, mag: 3.05, constellation: "Ursa Minor" },
    { name: "Segin", ra: 1.907, dec: 63.670, mag: 3.37, constellation: "Cassiopeia" },
    { name: "Ruchbah", ra: 1.430, dec: 60.235, mag: 2.68, constellation: "Cassiopeia" },
    { name: "Algenib", ra: 0.220, dec: 15.183, mag: 2.83, constellation: "Pegasus" },
    { name: "Matar", ra: 22.717, dec: 30.221, mag: 2.94, constellation: "Pegasus" },
    { name: "Almach", ra: 2.065, dec: 42.330, mag: 2.26, constellation: "Andromeda" },
];

// Stars with labels shown (brightest ones)
const LABELED_STARS = [
    "Sirius", "Canopus", "Arcturus", "Vega", "Capella", "Rigel", "Procyon",
    "Betelgeuse", "Altair", "Aldebaran", "Antares", "Spica", "Pollux",
    "Fomalhaut", "Deneb", "Regulus", "Polaris", "Castor"
];

/**
 * Convert Right Ascension (hours) and Declination (degrees) to 3D Cartesian coordinates
 * Returns position on unit sphere
 */
function raDecToCartesian(ra, dec, radius = 1) {
    // Convert RA from hours to radians (24h = 2π)
    const raRad = (ra / 24) * 2 * Math.PI;
    // Convert Dec from degrees to radians
    const decRad = (dec / 180) * Math.PI;
    
    // Spherical to Cartesian conversion
    // Note: In astronomy, Dec=90° is north pole
    const x = radius * Math.cos(decRad) * Math.cos(raRad);
    const y = radius * Math.sin(decRad);
    const z = -radius * Math.cos(decRad) * Math.sin(raRad);
    
    return { x, y, z };
}

/**
 * Calculate star color based on apparent magnitude
 * Brighter stars appear whiter, dimmer stars more blue-ish
 */
function getStarColor(magnitude) {
    // Normalize magnitude to 0-1 range (brightest = 1)
    const brightness = Math.max(0, Math.min(1, (5 - magnitude) / 6));
    
    // Bright stars are white-yellow, dim stars are more blue
    if (magnitude < 0.5) {
        return { r: 1.0, g: 1.0, b: 1.0 }; // Pure white for brightest
    } else if (magnitude < 1.5) {
        return { r: 1.0, g: 0.98, b: 0.95 }; // Slightly warm white
    } else if (magnitude < 2.5) {
        return { r: 0.95, g: 0.95, b: 1.0 }; // Slight blue tint
    } else {
        return { r: 0.9, g: 0.92, b: 1.0 }; // More blue for dim stars
    }
}

/**
 * Calculate star size based on apparent magnitude
 */
function getStarSize(magnitude) {
    // Inverse relationship: brighter (lower mag) = larger
    const baseSize = 3;
    const scale = Math.max(0.5, (5 - magnitude) / 3);
    return baseSize * scale;
}
