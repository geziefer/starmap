/**
 * Constellation line data
 * Each constellation has a name, abbreviation, and lines connecting stars
 * Stars are identified by their common names from the Yale BSC
 * Only using star names that actually exist in the catalog
 */

const CONSTELLATION_LINES = [
    {
        name: "Ursa Major",
        abbr: "UMa",
        lines: [
            ["Dubhe", "Merak"],
            ["Merak", "Phecda"],
            ["Phecda", "Megrez"],
            ["Megrez", "Alioth"],
            ["Alioth", "Mizar"],
            ["Mizar", "Alkaid"],
            ["Megrez", "Dubhe"]
        ]
    },
    {
        name: "Ursa Minor",
        abbr: "UMi",
        lines: [
            ["Polaris", "Yildun"],
            ["Kochab", "Pherkad"]
        ]
    },
    {
        name: "Orion",
        abbr: "Ori",
        lines: [
            ["Betelgeuse", "Bellatrix"],
            ["Bellatrix", "Mintaka"],
            ["Mintaka", "Alnilam"],
            ["Alnilam", "Alnitak"],
            ["Alnitak", "Saiph"],
            ["Saiph", "Rigel"],
            ["Rigel", "Mintaka"],
            ["Betelgeuse", "Alnitak"],
            ["Bellatrix", "Meissa"],
            ["Betelgeuse", "Meissa"]
        ]
    },
    {
        name: "Cassiopeia",
        abbr: "Cas",
        lines: [
            ["Schedar", "Caph"],
            ["Schedar", "Navi"],
            ["Navi", "Ruchbah"],
            ["Ruchbah", "Segin"]
        ]
    },
    {
        name: "Cygnus",
        abbr: "Cyg",
        lines: [
            ["Deneb", "Sadr"],
            ["Sadr", "Albireo"],
            ["Sadr", "Al Fawaris"],
            ["Al Fawaris", "Ruchba"]
        ]
    },
    {
        name: "Lyra",
        abbr: "Lyr",
        lines: [
            ["Vega", "Sheliak"],
            ["Sheliak", "Sulafat"],
            ["Vega", "Sulafat"]
        ]
    },
    {
        name: "Aquila",
        abbr: "Aql",
        lines: [
            ["Altair", "Alshain"],
            ["Altair", "Tarazed"]
        ]
    },
    {
        name: "Scorpius",
        abbr: "Sco",
        lines: [
            ["Antares", "Dschubba"],
            ["Dschubba", "Graffias"],
            ["Graffias", "Acrab"],
            ["Antares", "Al Niyat"],
            ["Shaula", "Lesath"],
            ["Sargas", "Shaula"],
            ["Sargas", "Girtab"]
        ]
    },
    {
        name: "Leo",
        abbr: "Leo",
        lines: [
            ["Regulus", "Algieba"],
            ["Algieba", "Zosma"],
            ["Zosma", "Denebola"],
            ["Algieba", "Adhafera"],
            ["Adhafera", "Rasalas"],
            ["Rasalas", "Ras Elased Australis"]
        ]
    },
    {
        name: "Gemini",
        abbr: "Gem",
        lines: [
            ["Castor", "Pollux"],
            ["Castor", "Mebsuta"],
            ["Mebsuta", "Tejat Posterior"],
            ["Mebsuta", "Propus"],
            ["Pollux", "Wasat"],
            ["Wasat", "Mekbuda"],
            ["Mekbuda", "Alhena"]
        ]
    },
    {
        name: "Taurus",
        abbr: "Tau",
        lines: [
            ["Aldebaran", "Elnath"],
            ["Aldebaran", "Ain"],
            ["Ain", "Hyadum I"],
            ["Hyadum I", "Hyadum II"],
            ["Alcyone", "Electra"],
            ["Alcyone", "Maia"],
            ["Alcyone", "Taygeta"],
            ["Alcyone", "Merope"],
            ["Alcyone", "Atlas"]
        ]
    },
    {
        name: "Canis Major",
        abbr: "CMa",
        lines: [
            ["Sirius", "Mirzam"],
            ["Sirius", "Adhara"],
            ["Adhara", "Wezen"],
            ["Wezen", "Aludra"],
            ["Adhara", "Furud"]
        ]
    },
    {
        name: "Canis Minor",
        abbr: "CMi",
        lines: [
            ["Procyon", "Gomeisa"]
        ]
    },
    {
        name: "Boötes",
        abbr: "Boo",
        lines: [
            ["Arcturus", "Izar"],
            ["Izar", "Nekkar"],
            ["Nekkar", "Seginus"],
            ["Arcturus", "Muphrid"],
            ["Seginus", "Alkalurops"]
        ]
    },
    {
        name: "Virgo",
        abbr: "Vir",
        lines: [
            ["Spica", "Porrima"],
            ["Porrima", "Vindemiatrix"],
            ["Porrima", "Zavijava"],
            ["Spica", "Heze"],
            ["Heze", "Auva"]
        ]
    },
    {
        name: "Pegasus",
        abbr: "Peg",
        lines: [
            ["Markab", "Scheat"],
            ["Scheat", "Matar"],
            ["Scheat", "Alpheratz"],
            ["Alpheratz", "Algenib"],
            ["Algenib", "Markab"],
            ["Markab", "Enif"],
            ["Enif", "Biham"]
        ]
    },
    {
        name: "Andromeda",
        abbr: "And",
        lines: [
            ["Alpheratz", "Mirach"],
            ["Mirach", "Almach"]
        ]
    },
    {
        name: "Perseus",
        abbr: "Per",
        lines: [
            ["Mirfak", "Algol"],
            ["Mirfak", "Menkib"],
            ["Mirfak", "Atik"]
        ]
    },
    {
        name: "Auriga",
        abbr: "Aur",
        lines: [
            ["Capella", "Menkalinan"],
            ["Menkalinan", "Elnath"],
            ["Capella", "Mahasim"],
            ["Mahasim", "Haedus"],
            ["Haedus", "Hoedus II"]
        ]
    },
    {
        name: "Sagittarius",
        abbr: "Sgr",
        lines: [
            ["Kaus Australis", "Kaus Media"],
            ["Kaus Media", "Kaus Borealis"],
            ["Kaus Media", "Nunki"],
            ["Nunki", "Ascella"],
            ["Ascella", "Kaus Australis"],
            ["Kaus Borealis", "Alnasl"],
            ["Nunki", "Albaldah"]
        ]
    },
    {
        name: "Corona Borealis",
        abbr: "CrB",
        lines: [
            ["Alphecca", "Nusakan"]
        ]
    },
    {
        name: "Draco",
        abbr: "Dra",
        lines: [
            ["Eltanin", "Rastaban"],
            ["Rastaban", "Grumium"],
            ["Eltanin", "Edasich"],
            ["Edasich", "Thuban"],
            ["Thuban", "Gianfar"],
            ["Grumium", "Kuma"],
            ["Eltanin", "Altais"]
        ]
    },
    {
        name: "Cepheus",
        abbr: "Cep",
        lines: [
            ["Alderamin", "Alfirk"],
            ["Alfirk", "Errai"],
            ["Errai", "Alderamin"]
        ]
    },
    {
        name: "Hercules",
        abbr: "Her",
        lines: [
            ["Rasalgethi", "Kornephoros"],
            ["Kornephoros", "Sarin"],
            ["Kornephoros", "Marfik"]
        ]
    },
    {
        name: "Libra",
        abbr: "Lib",
        lines: [
            ["Zubenelgenubi", "Zubeneschamali"],
            ["Zubeneschamali", "Brachium"]
        ]
    },
    {
        name: "Capricornus",
        abbr: "Cap",
        lines: [
            ["Algedi", "Dabih"],
            ["Dabih", "Nashira"],
            ["Nashira", "Deneb Algedi"],
            ["Deneb Algedi", "Algedi"]
        ]
    },
    {
        name: "Aquarius",
        abbr: "Aqr",
        lines: [
            ["Sadalsuud", "Sadalmelik"],
            ["Sadalmelik", "Sadachbia"],
            ["Sadachbia", "Skat"],
            ["Sadalsuud", "Albali"]
        ]
    },
    {
        name: "Pisces",
        abbr: "Psc",
        lines: [
            ["Alrescha", "Torcularis Septentrionalis"],
            ["Alrescha", "Fum al Samakah"]
        ]
    },
    {
        name: "Aries",
        abbr: "Ari",
        lines: [
            ["Hamal", "Sheratan"],
            ["Sheratan", "Mesarthim"]
        ]
    },
    {
        name: "Crux",
        abbr: "Cru",
        lines: [
            ["Acrux", "Gacrux"],
            ["Mimosa", "Gacrux"]
        ]
    },
    {
        name: "Centaurus",
        abbr: "Cen",
        lines: [
            ["Rigil Kentaurus", "Hadar"],
            ["Hadar", "Menkent"]
        ]
    },
    {
        name: "Carina",
        abbr: "Car",
        lines: [
            ["Canopus", "Avior"],
            ["Avior", "Aspidiske"],
            ["Miaplacidus", "Avior"]
        ]
    },
    {
        name: "Grus",
        abbr: "Gru",
        lines: [
            ["Alnair", "Aldhanab"]
        ]
    },
    {
        name: "Phoenix",
        abbr: "Phe",
        lines: [
            ["Ankaa", "Ankaa"]  // Only one named star
        ]
    },
    {
        name: "Eridanus",
        abbr: "Eri",
        lines: [
            ["Achernar", "Acamar"],
            ["Acamar", "Zaurak"],
            ["Zaurak", "Rana"],
            ["Rana", "Cursa"]
        ]
    },
    {
        name: "Piscis Austrinus",
        abbr: "PsA",
        lines: [
            ["Fomalhaut", "Fomalhaut"]  // Only one named star
        ]
    },
    {
        name: "Hydra",
        abbr: "Hya",
        lines: [
            ["Alphard", "Minchir"]
        ]
    },
    {
        name: "Corvus",
        abbr: "Crv",
        lines: [
            ["Gienah", "Algorab"],
            ["Algorab", "Minkar"],
            ["Minkar", "Alchiba"],
            ["Alchiba", "Kraz"],
            ["Kraz", "Gienah"]
        ]
    },
    {
        name: "Crater",
        abbr: "Crt",
        lines: [
            ["Alkes", "Alkes"]  // Only one named star
        ]
    },
    {
        name: "Ophiuchus",
        abbr: "Oph",
        lines: [
            ["Rasalhague", "Cebalrai"],
            ["Rasalhague", "Sabik"],
            ["Sabik", "Yed Prior"],
            ["Yed Prior", "Yed Posterior"]
        ]
    },
    {
        name: "Serpens",
        abbr: "Ser",
        lines: [
            ["Unukalhai", "Alya"]
        ]
    },
    {
        name: "Cetus",
        abbr: "Cet",
        lines: [
            ["Menkar", "Kaffaljidhma"],
            ["Kaffaljidhma", "Mira"],
            ["Mira", "Baten Kaitos"],
            ["Baten Kaitos", "Diphda"],
            ["Diphda", "Deneb Kaitos Schemali"]
        ]
    },
    {
        name: "Pavo",
        abbr: "Pav",
        lines: [
            ["Peacock", "Peacock"]  // Only one named star
        ]
    },
    {
        name: "Triangulum Australe",
        abbr: "TrA",
        lines: [
            ["Atria", "Gatria"],
            ["Gatria", "Betria"],
            ["Betria", "Atria"]
        ]
    },
    {
        name: "Lepus",
        abbr: "Lep",
        lines: [
            ["Arneb", "Nihal"]
        ]
    },
    {
        name: "Cancer",
        abbr: "Cnc",
        lines: [
            ["Acubens", "Altarf"],
            ["Altarf", "Asellus Borealis"],
            ["Asellus Borealis", "Asellus Australis"]
        ]
    },
    {
        name: "Delphinus",
        abbr: "Del",
        lines: [
            ["Sualocin", "Rotanev"],
            ["Rotanev", "Deneb Dulfim"]
        ]
    }
];

/**
 * Build a lookup map from star name to RA/Dec
 * Called after STAR_CATALOG is loaded
 */
function buildStarNameMap() {
    const map = {};
    STAR_CATALOG.forEach(star => {
        if (star.name) {
            map[star.name] = { ra: star.ra, dec: star.dec };
        }
    });
    return map;
}
