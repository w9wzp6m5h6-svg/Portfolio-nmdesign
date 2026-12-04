/**
 * AZURÉA YACHTING — données du concept (marque fictive imaginée par NM Design).
 * Flotte, caractéristiques et tarifs sont ceux du brief créatif : rien n'est réservable.
 * Photographies : Pexels (licence Pexels), voir CREDITS.md.
 */
export const YACHTS = [
  {
    id: 'azurea-48',
    name: 'Azuréa 48',
    line: 'The private tender to the Riviera’s hidden coves.',
    guests: 8, cabins: 3, crew: 2, lengthM: 14.6, lengthFt: 48, speed: 24, base: 'Monaco',
    day: 3900,
    image: 'az_yacht48', ratio: [2200, 1650],
    text: 'Agile and discreet, the 48 slips into the coves larger yachts cannot reach. A day on board is unhurried: a swim off Cap-Ferrat, lunch at anchor, and back to Monaco before the evening light.',
    gallery: [
      ['az_cabin', 'Guest cabin with sea views through panoramic windows', [2200, 1466]],
      ['az_deck', 'Teak aft deck with lounge seating, open to the sea', [1400, 2100]],
      ['az_helm', 'The helm station in leather and wood', [1400, 935]],
    ],
  },
  {
    id: 'azurea-62',
    name: 'Azuréa 62',
    line: 'A flybridge cruiser made for long Mediterranean days.',
    guests: 10, cabins: 4, crew: 3, lengthM: 18.9, lengthFt: 62, speed: 28, base: 'Cannes',
    day: 6500,
    image: 'az_yacht62', ratio: [2200, 1237],
    text: 'Generous decks, a sunlit salon and a tender in tow. The 62 is built for groups who want the whole coastline in a day: the Lérins islands at noon, Saint-Tropez by sunset.',
    gallery: [
      ['az_salon', 'The main salon, sofas facing the sea', [2200, 1466]],
      ['az_yacht62b', 'Aerial view under way, deep blue water', [1400, 1894]],
      ['az_foredeck', 'The teak foredeck seen from above', [2200, 1238]],
    ],
  },
  {
    id: 'azurea-85',
    name: 'Azuréa 85',
    line: 'Our flagship. A residence on the water.',
    guests: 12, cabins: 5, crew: 5, lengthM: 25.9, lengthFt: 85, speed: 22, base: 'Monaco',
    day: 12000,
    image: 'az_yacht85', ratio: [2200, 1650],
    text: 'Five cabins, a crew of five and a sundeck that runs the length of the yacht. The 85 is for weeks rather than days: Monaco, Portofino, the Corsican coast, with a chef on board.',
    gallery: [
      ['az_sunsetbow', 'The bow at sunset, the coast in the distance', [1400, 1867]],
      ['az_dusk', 'Monaco at dusk, seen from the heights', [2200, 1466]],
      ['az_monacorock', 'The Rock of Monaco and its turquoise water', [1400, 937]],
    ],
  },
];

export const DURATIONS = [
  { id: 'half', label: 'Half day · 4 hours', days: 0.6, nights: 0 },
  { id: 'day', label: 'Full day · 8 hours', days: 1, nights: 0 },
  { id: '2d', label: '2 days', days: 2, nights: 1 },
  { id: '3d', label: '3 days', days: 3, nights: 2 },
  { id: 'week', label: 'One week · 7 days', days: 6.5, nights: 6 },
];

export const euro = (n) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
