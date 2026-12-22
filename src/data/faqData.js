// Single source of truth for PIYO Grill & Restaurant AEO/GEO Quick Answers
// Mirrored 1:1 with the FAQPage JSON-LD schema in index.html and public/llms.txt
export const PIYO_FAQ_ITEMS = [
  {
    id: 'location',
    category: 'visit',
    question: 'Where is PIYO Grill & Restaurant located in Tagaytay?',
    answer:
      'PIYO Grill & Restaurant is located at Km. 64, Tagaytay–Nasugbu Highway, Brgy. Bagong Tubig, Tagaytay City, Cavite 4120 (GPS: 14.088086, 120.906166). You can navigate directly using Google Maps or Waze from the footer below.',
  },
  {
    id: 'hours',
    category: 'visit',
    question: 'What are PIYO Grill & Restaurant’s operating hours?',
    answer:
      'We are open daily: Monday to Thursday from 11:00 AM to 8:00 PM, and Friday to Sunday from 7:00 AM to 10:00 PM — including early weekend Tagaytay breakfasts.',
  },
  {
    id: 'bestseller-cansi',
    category: 'food',
    question: 'What is PIYO’s #1 bestseller and does Bacolod Cansi have free soup refills?',
    answer:
      'Our #1 house favorite is Authentic Bacolod Cansi (sharing bowl) — slow-simmered beef shank and bone marrow soured with real Negros batwan fruit, young langka, knotted tanglad, atsuete, and fresh scallions, served hot in a black stoneware pot. Dine-in guests enjoy complimentary hot broth refills.',
  },
  {
    id: 'smoke-free',
    category: 'dining',
    question: 'Is the indoor dining area smoke-free even with charcoal grilling?',
    answer:
      'Yes. All live charcoal sinugba — including Chicken Inasal, Grilled Liempo, Grilled Bangus, and Pork BBQ — is grilled at our dedicated outdoor station so the indoor dining hall stays cool, fresh, and smoke-free for families and groups.',
  },
  {
    id: 'group-tables',
    category: 'groups',
    question: 'Are walk-ins welcome, and how can we inquire for large groups?',
    answer:
      'Walk-in guests are always welcome daily for dine-in and takeout. If you are planning a large family gathering or celebration (6–8+ guests), call our Tagaytay front desk ahead at +639396374163 or email mpprimepalate@gmail.com so our team can prepare your table.',
  },
  {
    id: 'dining-facilities',
    category: 'visit',
    question: 'What dining spaces and parking does PIYO offer at Km. 64?',
    answer:
      'PIYO offers a cozy, smoke-free indoor dining hall, breezy al fresco tables, spacious 6–8 seater family tables, and easy roadside parking right along the Tagaytay–Nasugbu Highway.',
  },
  {
    id: 'negros-specialties',
    category: 'food',
    question: 'What Ilonggo and Negros heritage dishes are on the menu?',
    answer:
      'Alongside Bacolod Cansi, PIYO serves authentic Negros & Ilonggo classics including KBL (Kadyos, Baboy, Langka), Bacolod Chicken Inasal, Laswa, Batchoy, Pancit Molo, Charcoal Grilled Liempo, Crispy Pata, Sizzling Bulalo, artisan 10-inch pizzas, cheesecakes, tropical coolers, and freshly pulled coffee.',
  },
  {
    id: 'family-sunday-lunch',
    category: 'groups',
    question: 'Is PIYO a good family restaurant in Tagaytay for groups and Sunday lunch?',
    answer:
      'Yes. PIYO is a cozy, casual Filipino family restaurant in Tagaytay built for Sunday lunches, barkada food trips, and family gatherings — with spacious 6–8 seater tables, sharing pots of Bacolod Cansi, Bulalo, Crispy Pata, and Boneless Lechon, plus solo meals and walk-in seating daily.',
  },
  {
    id: 'highway-stopover',
    category: 'visit',
    question: 'Is PIYO a convenient stopover restaurant on the way to Nasugbu or Batangas?',
    answer:
      'Yes. Positioned right along Km. 64 Tagaytay–Nasugbu Highway in Brgy. Bagong Tubig (near Alfonso and Mendez), PIYO is an easy highway stopover with roadside parking for travelers heading between Metro Manila, Cavite, Laguna, Tagaytay, Nasugbu, and Batangas.',
  },
  {
    id: 'weekend-hours-breakfast-dinner',
    category: 'visit',
    question: 'Where can I eat early breakfast or late dinner in Tagaytay on weekends?',
    answer:
      'Every Friday through Sunday, PIYO opens early at 7:00 AM and stays open until 10:00 PM — serving Daing na Bangus Silog, freshly pulled coffee, cheesecakes, and steaming hot Bacolod Cansi and Bulalo ideal for cool mornings and rainy Tagaytay evenings.',
  },
];

export const PIYO_FAQ_CATEGORIES = {
  visit: 'Location & Hours',
  food: 'Menu & Cansi',
  dining: 'Dining & Grill',
  groups: 'Walk-Ins & Groups',
};

export const PIYO_FAQ_BY_CATEGORY = {
  visit: [
    PIYO_FAQ_ITEMS[0],
    PIYO_FAQ_ITEMS[1],
    PIYO_FAQ_ITEMS[5],
    PIYO_FAQ_ITEMS[8],
    PIYO_FAQ_ITEMS[9],
  ],
  food: [
    PIYO_FAQ_ITEMS[2],
    PIYO_FAQ_ITEMS[6],
    {
      id: 'breakfast-coffee',
      question: 'Do you serve early Tagaytay breakfasts, coffee, and desserts?',
      answer:
        'Yes. On Fridays through Sundays we open at 7:00 AM with comforting all-day plates like Daing na Bangus Silog, freshly pulled Americano, Latte, Cappuccino, and Spanish Latte, plus house cheesecakes including Biscoff, Triple Chocolate, and Ube.',
    },
  ],
  dining: [
    PIYO_FAQ_ITEMS[3],
    {
      id: 'sharing-portions',
      question: 'Are PIYO dishes suited for family sharing or solo travelers?',
      answer:
        'Both. Families and barkadas love sharing steaming pots of Bacolod Cansi, Bulalo, KBL, Crispy Pata, Boneless Lechon, and 10-inch artisan pizzas, while solo guests can enjoy loaded Batchoy Overload, Inasal or BBQ Rice Meals, pastas, and silog plates.',
    },
  ],
  groups: [
    PIYO_FAQ_ITEMS[4],
    PIYO_FAQ_ITEMS[7],
    {
      id: 'takeout-highway',
      question: 'Can we stop by for takeout along Tagaytay–Nasugbu Highway?',
      answer:
        'Absolutely. We welcome dine-in and takeout daily with easy roadside highway pull-in parking at Km. 64, Brgy. Bagong Tubig. For large takeout feasts, feel free to call +639396374163 ahead.',
    },
  ],
};
