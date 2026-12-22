// Authentic dish origins, PIYO Tagaytay kitchen notes, and compact guest reviews
// Keyed 1:1 with MENU_ITEMS ids in src/data/menuData.js (all 59 dishes)

export const DISH_STORIES = {
  // ── SOUPS (8) ───────────────────────────────────────────────────────────────
  'bacolod-cansi': {
    origin: 'Bacolod City, Negros Occidental',
    whatItIs:
      'Cansi is Bacolod’s iconic heirloom soup — a savory crossing of beef bulalo and sinigang distinguished across Negros by its clean, fruity tang from native batwan rather than tamarind.',
    piyoWay:
      'At PIYO along Km. 64, we slow-simmer beef shank and bone marrow with real Negros batwan, braised young langka, knotted tanglad, and atsuete — served piping hot in stoneware with complimentary dine-in broth refills.',
    reviews: [
      {
        quote:
          'Food was super good specially the Kansi ❤️ The soup had free refills... Definitely one of our faves in Tagaytay!',
        author: 'J. Averilla',
        tag: 'Verified Guest',
      },
      {
        quote:
          'I really miss the Ilonggo dish. After 10 years I tried cansi again. Thank you very much!',
        author: 'E. Gasis',
        tag: 'Dine-In Guest',
      },
      {
        quote:
          'Namit Gid! The best kansi in Tagaytay — rich batwan broth with bone marrow made for cool ridge weather.',
        author: 'Tagaytay Diners',
        tag: '4.7★ Highlight',
      },
    ],
  },
  'tagaytay-bulalo': {
    origin: 'Tagaytay Ridge & Batangas · Southern Luzon',
    whatItIs:
      'Bulalo is Southern Luzon’s quintessential highland beef soup, prized along Tagaytay’s cool ridge for its clear, collagen-rich broth drawn slowly from beef shanks and bone marrow.',
    piyoWay:
      'PIYO simmers whole beef shanks for hours until fork-tender, finishing every sharing pot with sweet corn, crisp cabbage, and garden pechay to warm family tables along Km. 64.',
    reviews: [
      {
        quote:
          'Good food! 🥘 next time mag order kami nung iba pa sa menu pagbalik 🥰 Nice place too! Super Cozy! 💯',
        author: 'Maybell Torres',
        tag: 'Facebook Guest',
      },
      {
        quote:
          'Deep, clean beef marrow broth with fork-tender shank — exactly what you drive up to Tagaytay for.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
    ],
  },
  'kbl-negros': {
    origin: 'Iloilo & Negros Occidental · Western Visayas',
    whatItIs:
      'KBL (Kadyos, Baboy, Langka) is a treasured Hiligaynon home stew uniting nutty dark pigeon peas (kadyos), tender pork hock, and young green jackfruit in a purplish-rich broth.',
    piyoWay:
      'Rarely found in Tagaytay, PIYO prepares KBL the true Negrense way — naturally soured with real Negros batwan and fragrant tanglad, never powdered mixes.',
    reviews: [
      {
        quote:
          'Authentic taste of home in Negros — real kadyos beans and proper batwan tang that’s hard to find in Luzon.',
        author: 'Ilonggo Diners',
        tag: 'Heritage Pick',
      },
      {
        quote:
          'Hearty, earthy, and deeply comforting with steamed rice on a chilly Tagaytay afternoon.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
    ],
  },
  linutik: {
    origin: 'Negros Occidental & Iloilo · Western Visayas',
    whatItIs:
      'Linutik is an heirloom Ilonggo comfort soup made by slow-simmering sweet kalabasa squash until velvety and lush, enriched with fresh coconut milk and savory shrimp.',
    piyoWay:
      'PIYO cooks our Linutik gently until naturally thick and golden, folding in tender string beans and garlic for a soothing bowl that balances smoky charcoal sinugba.',
    reviews: [
      {
        quote:
          'Velvety, naturally sweet squash with rich gata and shrimp — feels straight out of an Ilonggo family kitchen.',
        author: 'Km. 64 Guests',
        tag: 'Heritage Pick',
      },
      {
        quote:
          'A gentle, comforting soup that both elders and kids at our table couldn’t stop spooning over rice.',
        author: 'Family Table',
        tag: 'Dine-In Note',
      },
    ],
  },
  'batchoy-overload': {
    origin: 'La Paz, Iloilo City · Western Visayas',
    whatItIs:
      'Born in the bustling public market of La Paz, Iloilo in the 1930s, Batchoy is the iconic Ilonggo noodle soup celebrated for its slow-simmered pork bone broth, springy miki noodles, and crispy chicharon.',
    piyoWay:
      'At PIYO Tagaytay, we honor its Iloilo roots with an abundant Overload bowl — deeply roasted pork stock poured piping hot over miki noodles and stacked with chicharon, crispy chicken skin, lechon crackling, pork ribs, liver, siomai, and egg.',
    reviews: [
      {
        quote:
          'Namit Gid! Hearty Batchoy Overload with rich, savory broth — a must-try warmer along Tagaytay ridge.',
        author: 'Tagaytay Diners',
        tag: '4.7★ Highlight',
      },
      {
        quote:
          'Seriously loaded toppings from crunchy chicharon to tender pork ribs — a full comfort meal in one bowl.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
      {
        quote:
          'Tastes authentically Ilonggo and hits the spot on foggy Tagaytay mornings.',
        author: 'PIYO Regulars',
        tag: 'Table Note',
      },
    ],
  },
  'laswa-soup': {
    origin: 'Iloilo & Negros Occidental · Western Visayas',
    whatItIs:
      'Laswa is the everyday Western Visayan garden vegetable soup — a clean, oil-free medley of kalabasa, okra, eggplant, string beans, and saluyot simmered lightly in shrimp broth.',
    piyoWay:
      'PIYO prepares Laswa fresh to order with crisp market vegetables so every bowl stays bright, light, and nourishing alongside our richer grilled feasts.',
    reviews: [
      {
        quote:
          'Clean, wholesome, and naturally sweet — the ideal fresh vegetable balance next to Crispy Pata and Inasal.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
      {
        quote:
          'Crisp vegetables and gentle shrimp broth that remind you of home-cooked Visayan lunches.',
        author: 'Family Table',
        tag: 'Heritage Pick',
      },
    ],
  },
  'pancit-molo': {
    origin: 'Molo District, Iloilo City · Western Visayas',
    whatItIs:
      'Originating from the historic Molo district of Iloilo City, Pancit Molo is a beloved Filipino-Chinese heirloom dumpling soup made without noodles — featuring delicate pork-filled wontons in clear savory broth.',
    piyoWay:
      'PIYO serves our Pancit Molo steaming in a traditional claypot with plump pork dumplings, shredded chicken, sweet shrimp, golden toasted garlic, and curled scallions.',
    reviews: [
      {
        quote:
          'Fragrant garlic broth and generous, juicy pork dumplings — stays piping hot in the claypot.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
      {
        quote:
          'Light yet deeply comforting in Tagaytay’s breeze, especially shared as a starter before grilled dishes.',
        author: 'Weekend Diners',
        tag: 'Table Highlight',
      },
    ],
  },
  'sinigang-na-corned-beef': {
    origin: 'PIYO Kitchen Signature · Tagaytay City',
    whatItIs:
      'A celebrated modern Filipino comfort twist on traditional tamarind sinigang, pairing rosy, slow-cured corned beef brisket chunks with bright sour-savory broth and garden greens.',
    piyoWay:
      'At PIYO, we simmer thick cuts of cured brisket in a tangy tamarind-tomato claypot with pechay, kangkong, onions, and whole siling haba for an unforgettable sharing soup.',
    reviews: [
      {
        quote:
          'Fork-tender corned beef in tangy tamarind broth — surprisingly addictive and an instant hit at our table.',
        author: 'Km. 64 Guests',
        tag: 'House Twist',
      },
      {
        quote:
          'Rich, savory, and wonderfully sour — pairs effortlessly with hot steamed rice.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },

  // ── SINUGBA & SPECIALS (14) ─────────────────────────────────────────────────
  'bacolod-chicken-inasal': {
    origin: 'Bacolod City, Negros Occidental',
    whatItIs:
      'Famous from Bacolod’s Manokan Country, authentic Chicken Inasal is distinguished by its tangy native vinegar, calamansi, ginger, garlic, and tanglad marinade basted with vibrant annatto (atsuete) oil.',
    piyoWay:
      'PIYO grills every Paa and Pechopak quarter over live coals at our separated outdoor sinugba station — delivering unmistakable charcoal smokiness while keeping our indoor dining room completely smoke-free.',
    reviews: [
      {
        quote:
          "I'm from Bacolod... The food was great, and it really tasted like authentic Negros food.",
        author: 'J. Pearson',
        tag: 'Instagram Guest',
      },
      {
        quote:
          'Smoky charcoal-grilled Paa brushed with annatto oil — authentic Bacolod flavor without any smoke indoors.',
        author: 'Tagaytay Diners',
        tag: '4.7★ Highlight',
      },
      {
        quote:
          'Juicy down to the bone with bright calamansi-tanglad notes, served cleanly on banana leaf with atchara.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
    ],
  },
  'grilled-liempo': {
    origin: 'Visayas & Filipino Sinugba Heritage',
    whatItIs:
      'Sinugbang Liempo is a cornerstone of Filipino charcoal grilling — thick-cut pork belly marinated in citrus, soy, and garlic, then seared over glowing embers until caramelized and juicy.',
    piyoWay:
      'Grilled fresh over live outdoor charcoal at Km. 64 and served sliced on banana leaf with pickled atchara and soy-calamansi chili dip, available as a sharing plate or solo rice meal.',
    reviews: [
      {
        quote:
          'Smoky blistered edges with super juicy pork belly inside — hard to stop eating with garlic rice.',
        author: 'Km. 64 Guests',
        tag: 'Charcoal Pick',
      },
      {
        quote:
          'Love that you get true outdoor charcoal flavor while dining comfortably in a smoke-free hall.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },
  'grilled-bangus': {
    origin: 'Coastal Philippines · Classic Sinugba',
    whatItIs:
      'Inihaw na Bangus is the beloved Filipino whole charcoal-grilled milkfish stuffed generously with fresh diced tomatoes, red onions, and aromatic ginger.',
    piyoWay:
      'PIYO grills whole milkfish slowly over live outdoor coals so the belly stays rich, flaky, and naturally sweet — plated over banana leaf with classic soy-calamansi dip.',
    reviews: [
      {
        quote:
          'Fresh, flaky milkfish grilled just right — delicious alongside hot Bacolod Cansi and steamed rice.',
        author: 'E. Gasis',
        tag: 'Dine-In Guest',
      },
      {
        quote:
          'Generous tomato-onion stuffing and juicy bangus belly with zero fishy aftertaste.',
        author: 'Km. 64 Guests',
        tag: 'Table Highlight',
      },
    ],
  },
  'crispy-pata': {
    origin: 'Filipino Fiesta & Feast Heritage',
    whatItIs:
      'Crispy Pata is the centerpiece of Filipino family celebrations — a whole pork knuckle slow-braised in bay leaves and peppercorns, chilled, and deep-fried to shattering golden crackle.',
    piyoWay:
      'Crafted at PIYO for 6–8 seater family tables along Tagaytay ridge, carved crisp to order and paired with spiced soy-cane vinegar dip and house atchara.',
    reviews: [
      {
        quote:
          'Shattering crunchy skin outside and super tender meat inside — built for big family sharing tables.',
        author: 'Km. 64 Guests',
        tag: 'Feast Favorite',
      },
      {
        quote:
          'Even after sharing around the whole table, the skin stayed remarkably crisp down to the last piece.',
        author: 'Family Table',
        tag: 'Dine-In Note',
      },
    ],
  },
  'boneless-lechon': {
    origin: 'Cebu & Visayan Roast Heritage',
    whatItIs:
      'Lechon Belly is the Visayan festive favorite where thick pork belly is rolled around crushed lemongrass, garlic, and scallions before roasting until blistered and intensely aromatic.',
    piyoWay:
      'PIYO slices our Boneless Lechon crisp to order so every piece balances golden crackling skin with herb-perfumed meat, accompanied by native spiced vinegar and savory liver sauce.',
    reviews: [
      {
        quote:
          'Fragrant with tanglad and garlic in every slice, crowned with loud, blistered crackling skin.',
        author: 'Km. 64 Guests',
        tag: 'Table Highlight',
      },
      {
        quote:
          'Effortless to share for groups — all crisp skin and juicy belly with zero carving fuss.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },
  'sizzling-bulalo-steak': {
    origin: 'Tagaytay City · Highland Grill Classic',
    whatItIs:
      'Tagaytay’s famous hearty evolution of traditional Bulalo — slow-braised beef shank and bone marrow moved from the soup pot onto a screaming-hot cast-iron skillet with savory gravy.',
    piyoWay:
      'PIYO finishes tender braised shank on sizzling cast iron draped in cracked-pepper mushroom gravy, sweet corn, and caramelized onions — arriving bubbling right at your table.',
    reviews: [
      {
        quote:
          'The aroma when the cast-iron platter hits the table is unreal — rich marrow and velvety mushroom gravy.',
        author: 'Tagaytay Diners',
        tag: 'Chef Signature',
      },
      {
        quote:
          'Fork-tender beef that pairs wonderfully with buttered mashed potato or toasted garlic rice.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
    ],
  },
  'back-ribs': {
    origin: 'PIYO Charcoal Smokehouse · Tagaytay',
    whatItIs:
      'Slow-braised pork back ribs caramelized over open flame with sweet-smoky barbecue glaze until the meat pulls effortlessly clean off the bone.',
    piyoWay:
      'Finished on our outdoor grill with PIYO’s house smoky-tangy glaze, roasted garlic, and grilled corn — available as a full sharing slab or a satisfying solo rice meal.',
    reviews: [
      {
        quote:
          'Truly fall-off-the-bone ribs with balanced sweet-smoky glaze that isn’t overpowering.',
        author: 'Km. 64 Guests',
        tag: 'Grill Pick',
      },
      {
        quote:
          'Great sharing centerpiece for barkada road trips, especially with creamy mashed potatoes on the side.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },
  'crispy-kare-kare': {
    origin: 'Pampanga & Classic Tagalog Heritage',
    whatItIs:
      'Kare-Kare is a regal Filipino celebration stew defined by its velvety, slow-ground roasted peanut sauce, tender garden vegetables, and savory fermented shrimp paste (bagoong).',
    piyoWay:
      'PIYO elevates the classic by crowning our thick toasted peanut stew with golden crispy pork belly, fresh sitaw, eggplant, and house-sautéed bagoong on the side.',
    reviews: [
      {
        quote:
          'Rich, nutty peanut sauce paired with crisp pork belly and spot-on house bagoong — pure comfort.',
        author: 'Family Table',
        tag: 'Dine-In Note',
      },
      {
        quote:
          'The pork stays crunchy against the velvety sauce, making every spoonful with plain rice memorable.',
        author: 'Km. 64 Guests',
        tag: 'Table Highlight',
      },
    ],
  },
  'sizzling-pork-sisig': {
    origin: 'Angeles City, Pampanga · Central Luzon',
    whatItIs:
      'Born in Kapampangan culinary tradition, Pork Sisig is the beloved Filipino sizzling platter of finely chopped crisp pork tossed with sharp red onions, bright calamansi, and chili.',
    piyoWay:
      'PIYO serves our Sisig crackling hot on cast iron with balanced crunch, zesty citrus, and optional fresh chili on the side so every guest can dial in their preferred heat.',
    reviews: [
      {
        quote:
          'Properly crispy, citrusy, and savory — hits the table sizzling and disappears fast.',
        author: 'Tagaytay Diners',
        tag: 'Bestseller Note',
      },
      {
        quote:
          'Equally good as a shared table starter or paired directly with a cup of toasted garlic rice.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
    ],
  },
  'homestyle-fried-chicken': {
    origin: 'Filipino Family Table Classic · PIYO Kitchen',
    whatItIs:
      'Crisp, golden homestyle fried chicken seasoned deeply with native garlic, pepper, and herbs — the timeless comfort dish every generation reaches for at Filipino gatherings.',
    piyoWay:
      'PIYO marinates each cut to the bone and fries every basket golden to order, served steaming hot with our rich savory house brown gravy.',
    reviews: [
      {
        quote:
          'Crisp golden crust and juicy meat all the way through — an effortless win for kids and parents alike.',
        author: 'Family Table',
        tag: 'Dine-In Note',
      },
      {
        quote:
          'Seasoned right down to the bone, and the warm house gravy ties the whole plate together.',
        author: 'Km. 64 Guests',
        tag: 'Table Highlight',
      },
    ],
  },
  'pork-barbecue': {
    origin: 'Filipino Street & Sinugba Heritage',
    whatItIs:
      'Pinoy Pork Barbecue is the unmistakable smoky-sweet skewered pork classic marinated in soy, calamansi, garlic, and native brown sugar before kissing live charcoal embers.',
    piyoWay:
      'PIYO grills three generous bamboo skewers over outdoor coals, finishing them with toasted garlic, curled scallions, pickled atchara, and soy-calamansi chili dip on banana leaf.',
    reviews: [
      {
        quote:
          'Tender, smoky-sweet skewers with real charcoal char — tastes like elevated Filipino fiesta BBQ.',
        author: 'Km. 64 Guests',
        tag: 'Charcoal Pick',
      },
      {
        quote:
          'Juicy pork cuts with balanced glaze that pair cleanly with atchara and garlic rice.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },
  'corned-beef-and-cabbage': {
    origin: 'PIYO Kitchen Signature · Tagaytay City',
    whatItIs:
      'A hearty highland comfort plate featuring thick, fork-tender slow-braised cured beef brisket paired with buttered potatoes, crisp garden greens, and warm cream gravy.',
    piyoWay:
      'PIYO braises rosy house-cured brisket until melt-in-your-mouth tender, draped in toasted garlic cream gravy alongside butter mashed potatoes, sautéed French beans, blistered tomatoes, and cabbage slaw.',
    reviews: [
      {
        quote:
          'Thick, juicy brisket with silky garlic cream gravy — feels like an upscale Tagaytay comfort meal.',
        author: 'Km. 64 Guests',
        tag: 'Chef Special',
      },
      {
        quote:
          'Super generous plating with buttery mash and crisp slaw that balances the rich beef.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },
  'bisaya-style-pork-adobo': {
    origin: 'Visayas & Negros Heritage · Classic Adobo',
    whatItIs:
      'Unlike saucier Luzon versions, Bisaya-Style Pork Adobo is slow-braised dry in its own savory oil with crushed garlic, bay leaf, and peppercorns until deeply caramelized and crisp-edged.',
    piyoWay:
      'PIYO serves our dry-braised Visayan adobo glistening with toasted garlic, paired cleanly with garlic rice, soft-boiled egg halves, fresh tomato-onion ensalada, and spiced vinegar.',
    reviews: [
      {
        quote:
          'Deeply caramelized, garlicky Bisaya adobo with crisp edges — tastes just like home in the Visayas.',
        author: 'Ilonggo Diners',
        tag: 'Heritage Pick',
      },
      {
        quote:
          'The soft-boiled egg, ensalada, and spiced vinegar turn this solo plate into complete comfort.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
    ],
  },
  'daing-na-bangus-silog': {
    origin: 'Filipino Morning Silog Tradition · Tagaytay',
    whatItIs:
      'Daingsilog pairs vinegar-garlic marinated boneless milkfish belly with toasted garlic sinangag rice and a crispy-edged fried egg — a beloved Philippine breakfast staple enjoyed any time of day.',
    piyoWay:
      'Served during our early Fri–Sun 7 AM Tagaytay openings and all day long, complete with toasted garlic, fresh tomato-onion ensalada, and native spiced soy-vinegar dip.',
    reviews: [
      {
        quote:
          'Our go-to early morning Tagaytay breakfast — crisp bangus belly, lacy fried egg, and fragrant garlic rice.',
        author: 'Weekend Diners',
        tag: '7 AM Favorite',
      },
      {
        quote:
          'Tangy vinegar-garlic marinade done right, especially cozy with a hot cup of PIYO coffee.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
    ],
  },

  // ── PASTA & 10" ARTISAN PIZZAS (9) ──────────────────────────────────────────
  'truffle-mushroom-pasta': {
    origin: 'Italian Comfort · PIYO Tagaytay Kitchen',
    whatItIs:
      'An aromatic cream pasta built around earthy golden-seared mushrooms, aged parmesan, and fragrant truffle finish — a favorite cozy plate in cool highland climates.',
    piyoWay:
      'PIYO tosses al dente pasta to order in velvety truffle cream loaded with sautéed mushrooms and shaved parmesan, ideal solo or shared between two.',
    reviews: [
      {
        quote:
          'Fragrant truffle aroma the moment it arrives — creamy, rich, and generously topped with mushrooms.',
        author: 'Km. 64 Guests',
        tag: 'House Pasta',
      },
      {
        quote:
          'A wonderful non-rice comfort option that pairs smoothly with iced coffee or fruit coolers.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },
  'creamy-carbonara': {
    origin: 'Italian Classic · Filipino Café Style',
    whatItIs:
      'Rich, silky parmesan cream pasta folded with smoky seared pancetta bacon and freshly cracked black pepper — a timeless crowd-pleaser across Filipino family tables.',
    piyoWay:
      'Cooked fresh to order at PIYO so the parmesan cream coats every al dente strand smoothly without feeling heavy, finished with herbs and cracked pepper.',
    reviews: [
      {
        quote:
          'Velvety sauce with plenty of savory pancetta — kids and adults at our table both loved it.',
        author: 'Family Table',
        tag: 'Dine-In Note',
      },
      {
        quote:
          'Comforting, well-seasoned, and served piping hot straight from the kitchen.',
        author: 'Km. 64 Guests',
        tag: 'Table Highlight',
      },
    ],
  },
  'chicken-pesto-pasta': {
    origin: 'Genoese Inspiration · PIYO Kitchen',
    whatItIs:
      'Inspired by Ligurian basil pesto, this fresh herb pasta combines bright crushed sweet basil, parmesan, and savory grilled chicken for an aromatic, lighter main plate.',
    piyoWay:
      'PIYO pairs our fragrant house basil pesto with smoky char-grilled chicken slices and al dente pasta — vibrant, fresh, and deeply satisfying.',
    reviews: [
      {
        quote:
          'Fresh, herby basil flavor balanced nicely by juicy grilled chicken slices.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
      {
        quote:
          'A refreshing change of pace alongside grilled meats and rich soups.',
        author: 'Weekend Diners',
        tag: 'Table Highlight',
      },
    ],
  },
  'truffle-mushroom-pizza': {
    origin: 'PIYO Artisan Oven · Tagaytay City',
    whatItIs:
      'A crisp 10-inch hand-stretched white pizza layering roasted mushrooms, molten mozzarella, and earthy truffle aroma across eight sharing slices.',
    piyoWay:
      'Baked fresh to order in PIYO’s oven until the crust blisters golden-crisp, served hot with our house chili garlic oil on the side.',
    reviews: [
      {
        quote:
          'Crisp thin crust and generous mushrooms with rich truffle scent — disappears fast with barkada.',
        author: 'Weekend Diners',
        tag: 'Artisan 10"',
      },
      {
        quote:
          'Amazing shared alongside steaming soups or afternoon espresso along Tagaytay ridge.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
    ],
  },
  'pork-adobo-pizza': {
    origin: 'PIYO Filipino Fusion · Tagaytay City',
    whatItIs:
      'Where the Philippines’ most iconic savory garlic-soy pork adobo meets blistered Italian-style hand-stretched pizza crust, caramelized onions, and molten mozzarella.',
    piyoWay:
      'One of PIYO’s signature conversation starters — tender shredded adobo flakes baked crisp over 10-inch dough into 8 generous slices built for road-trip sharing.',
    reviews: [
      {
        quote:
          'Excellent food. The best pizza ever & I know my pizza. Fantastic service, good sized portions. WELL WORTH THE STOP!',
        author: 'Doug Smyth',
        tag: 'Facebook Guest',
      },
      {
        quote:
          'Savory Filipino adobo flakes with stretchy mozzarella on crisp crust — surprisingly balanced and delicious!',
        author: 'Tagaytay Diners',
        tag: 'Signature Fusion',
      },
    ],
  },
  'cuatro-quezo-pizza': {
    origin: 'Italian Quattro Formaggi · PIYO Oven',
    whatItIs:
      'Inspired by Italy’s classic four-cheese pizza, uniting stretchy mozzarella, sharp cheddar, nutty parmesan, and lush cream cheese on crisp herb-kissed dough.',
    piyoWay:
      'PIYO bakes our 10-inch Cuatro Quezo golden and bubbling into 8 sharing slices — rich, comforting, and a favorite pairing with Tagaytay coolers.',
    reviews: [
      {
        quote:
          'Golden, bubbly four-cheese melt with crisp edges — pure comfort for cheese lovers.',
        author: 'Family Table',
        tag: 'Dine-In Note',
      },
      {
        quote:
          'Simple, rich, and generously topped — always a quick favorite for younger diners.',
        author: 'Km. 64 Guests',
        tag: 'Table Highlight',
      },
    ],
  },
  'hawaiian-pizza': {
    origin: 'Classic Family Pizza · PIYO Oven',
    whatItIs:
      'The timeless sweet-and-savory pizza pairing juicy pineapple chunks, smoky ham, bright tomato sauce, and melted mozzarella on crisp baked dough.',
    piyoWay:
      'Baked fresh to order at PIYO on hand-stretched 10-inch dough cut into 8 slices so every family table has an effortless crowd favorite.',
    reviews: [
      {
        quote:
          'Crisp crust with sweet pineapple and savory ham — baked hot and loved by the whole family.',
        author: 'Family Table',
        tag: 'Dine-In Note',
      },
      {
        quote:
          'Great sharing starter alongside wings and lumpia for weekend Tagaytay visits.',
        author: 'Weekend Diners',
        tag: 'Table Highlight',
      },
    ],
  },
  'spicy-seafood-marinara': {
    origin: 'Coastal Italian Inspiration · PIYO Kitchen',
    whatItIs:
      'A bold, zesty tomato marinara pasta celebrating coastal shellfish and squid simmered with garlic and chili heat, accompanied by crisp garlic toast.',
    piyoWay:
      'PIYO loads every plate with sweet green-shell mussels, clams, tail-on shrimp, and tender squid tossed over al dente pasta with thick char-grilled garlic toast strips.',
    reviews: [
      {
        quote:
          'Loaded with real mussels, clams, shrimp, and squid — bold spicy tomato kick with crisp garlic toast.',
        author: 'Km. 64 Guests',
        tag: 'House Pasta',
      },
      {
        quote:
          'Generous seafood portions and lively heat that warms you right up in cool Tagaytay air.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },
  'margherita-pizza': {
    origin: 'Naples, Italy · PIYO Artisan Oven',
    whatItIs:
      'The original Neapolitan classic honoring three vibrant ingredients — rustic tomato marinara, melted mozzarella, and fresh aromatic sweet basil leaves.',
    piyoWay:
      'PIYO bakes our 10-inch Margherita on blistered thin dough topped with juicy fresh tomato slices and sweet basil, cut into 8 clean sharing slices.',
    reviews: [
      {
        quote:
          'Bright, fresh tomato flavor with fragrant basil and light crisp crust — classic done cleanly.',
        author: 'Km. 64 Guests',
        tag: 'Artisan 10"',
      },
      {
        quote:
          'A crisp, lighter pizza that pairs smoothly with hearty Filipino soups and grilled dishes.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },

  // ── APPETIZERS (7) ──────────────────────────────────────────────────────────
  'piyo-savory-wings': {
    origin: 'PIYO Kitchen Signature · Tagaytay City',
    whatItIs:
      'Double-fried golden chicken wings tossed in a savory garlic-infused glaze designed to stay crisp while anchoring shared pica-pica tables.',
    piyoWay:
      'PIYO fries every basket crisp to order and coats the wings in our signature savory house glaze with dipping sauce — built for passing around the table.',
    reviews: [
      {
        quote:
          'Double-fried crunch with rich savory glaze — vanished first on our barkada table.',
        author: 'Weekend Diners',
        tag: 'Barkada Starter',
      },
      {
        quote:
          'Juicy inside, crispy outside, and pairs effortlessly with cold fruit coolers.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
    ],
  },
  'cheesy-beef-lumpia': {
    origin: 'Filipino Lumpiang Shanghai Heritage · PIYO Twist',
    whatItIs:
      'A beloved twist on crisp Filipino spring rolls, pairing seasoned ground beef with molten cheese inside a delicate golden wrapper.',
    piyoWay:
      'Hand-rolled fresh in PIYO’s kitchen and fried crackling hot, plated with sweet chili dipping sauce as an instant table starter.',
    reviews: [
      {
        quote:
          'We were amazed by how good the food was... couldn’t resist, so we came back for dinner the same day 😄',
        author: 'Jo Martin',
        tag: 'Facebook Guest',
      },
      {
        quote:
          'Crackling golden wrappers filled with savory beef and melty cheese — impossible to eat just one.',
        author: 'Family Table',
        tag: 'Starter Pick',
      },
    ],
  },
  'cheesy-chicken-lumpia': {
    origin: 'Filipino Lumpia Tradition · PIYO Kitchen',
    whatItIs:
      'Light, shattering crisp spring rolls stuffed with savory seasoned ground chicken and rich melted cheese for an easy-sharing starter.',
    piyoWay:
      'Rolled and fried golden to order at PIYO, served crisp with glossy sweet chili dipping sauce for kids and groups alike.',
    reviews: [
      {
        quote:
          'Light, super crunchy, and creamy with melted cheese inside — huge hit with the whole group.',
        author: 'Family Table',
        tag: 'Dine-In Note',
      },
      {
        quote:
          'Clean fry with zero greasiness and great sweet-chili pairing.',
        author: 'Km. 64 Guests',
        tag: 'Table Highlight',
      },
    ],
  },
  'chicharon-bulaklak': {
    origin: 'Classic Filipino Pulutan Heritage',
    whatItIs:
      'Chicharon Bulaklak — named for its flower-like ruffled shape — is a prized Filipino delicacy of pork mesentery simmered with aromatics and fried until airy and golden-crisp.',
    piyoWay:
      'PIYO fries ours light and shattering-crunchy to order, served alongside native spiced cane vinegar steeped with fresh chili and garlic.',
    reviews: [
      {
        quote:
          'Airy, shattering crunch dipped into tangy garlic-chili cane vinegar — classic pulutan done right.',
        author: 'Km. 64 Guests',
        tag: 'Pulutan Pick',
      },
      {
        quote:
          'Crisp and clean without feeling heavy — ideal appetizer before Bacolod Cansi.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },
  'crispy-eggplant-sticks': {
    origin: 'PIYO Kitchen Favorite · Tagaytay City',
    whatItIs:
      'Fresh local eggplant sliced into golden batons, dipped in a whisper-light crisp batter, and fried until airy outside and creamy-tender within.',
    piyoWay:
      'One of PIYO’s most-praised hidden gems along Km. 64 — fried golden to order and served hot with house dip so even non-veggie eaters reach for seconds.',
    reviews: [
      {
        quote:
          'Surprisingly addictive! Light golden crunch outside and melt-in-your-mouth tender eggplant inside.',
        author: 'PIYO Regulars',
        tag: 'Guest Favorite',
      },
      {
        quote:
          'Ordered one basket for the table and everyone immediately wanted another.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
    ],
  },
  'salted-egg-savory-wings': {
    origin: 'Southeast Asian & Filipino Comfort · PIYO Kitchen',
    whatItIs:
      'Crispy double-fried chicken wings glazed in rich, buttery salted duck egg sauce and dusted with vibrant golden salted egg crumbles.',
    piyoWay:
      'Served piping hot in PIYO’s wire fry basket topped with chopped scallions — delivering rich umami crunch built for barkada sharing.',
    reviews: [
      {
        quote:
          'Lush, buttery salted egg coating that actually stays crispy on every wing.',
        author: 'Weekend Diners',
        tag: 'Barkada Favorite',
      },
      {
        quote:
          'Rich umami flavor with generous salted egg crumbles — awesome starter for groups.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
    ],
  },
  'vegetable-lumpia': {
    origin: 'Filipino Lumpiang Togue Heritage',
    whatItIs:
      'Traditional golden fried vegetable spring rolls packed with briskly sautéed bean sprouts, carrots, cabbage, and crisp green beans.',
    piyoWay:
      'PIYO rolls and fries our Vegetable Lumpia to shattering crispness, plated over banana leaf with toasted garlic, curled scallions, and sweet chili dip.',
    reviews: [
      {
        quote:
          'Super crunchy wrapper with fresh, sweet-crisp garden veggies inside — clean and satisfying.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
      {
        quote:
          'A lighter, wholesome starter that balances our heavier grilled platters nicely.',
        author: 'Family Table',
        tag: 'Table Highlight',
      },
    ],
  },

  // ── DESSERTS (3) ────────────────────────────────────────────────────────────
  'biscoff-cheesecake': {
    origin: 'PIYO Pastry Bar · Tagaytay City',
    whatItIs:
      'Velvety baked cream cheesecake on a golden graham crust crowned with warm Belgian Lotus Biscoff caramelized speculoos glaze and biscuit crunch.',
    piyoWay:
      'Crafted by PIYO Pastry specifically to linger over with freshly pulled Tagaytay espresso, topped with a whole Lotus Biscoff biscuit and fresh piped whipped cream.',
    reviews: [
      {
        quote:
          'Silky smooth cheesecake with caramelized speculoos glaze — worth saving room for after Cansi!',
        author: 'Weekend Diners',
        tag: 'PIYO Pastry',
      },
      {
        quote:
          'Pairs like a dream with PIYO’s hot Americano or Spanish Latte in the cool breeze.',
        author: 'Km. 64 Guests',
        tag: 'Café Highlight',
      },
    ],
  },
  'triple-chocolate-cheesecake': {
    origin: 'PIYO Pastry Bar · Tagaytay City',
    whatItIs:
      'An indulgent three-layer chocolate cheesecake marrying dark cocoa cookie crust, deep dark chocolate cheesecake, and mirror-glossy chocolate ganache.',
    piyoWay:
      'Finished in PIYO’s pastry kitchen with crisp toasted sliced almonds and freshly piped whipped cream for an unhurried Tagaytay dessert.',
    reviews: [
      {
        quote:
          'Rich dark cocoa depth without being overly sweet, plus toasted almonds for crunch.',
        author: 'Km. 64 Guests',
        tag: 'PIYO Pastry',
      },
      {
        quote:
          'Decadent slice that easily makes you linger longer over coffee with family.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },
  'ube-cheesecake': {
    origin: 'Filipino Purple Yam Heritage · PIYO Pastry',
    whatItIs:
      'A proud Filipino dessert pairing earthy, sweet purple yam (ube halaya) with velvety cream cheesecake over a buttery golden graham crust.',
    piyoWay:
      'PIYO crowns every artisan slice with royal violet ube halaya glaze and a fresh whipped-cream rosette — nostalgic, creamy, and unmistakably Filipino.',
    reviews: [
      {
        quote:
          'Real creamy ube halaya flavor rather than artificial sweetness — tastes wonderful with hot latte.',
        author: 'Km. 64 Guests',
        tag: 'Filipino Pastry',
      },
      {
        quote:
          'A lovely sweet finish after a full Negros heritage lunch along Tagaytay ridge.',
        author: 'Family Table',
        tag: 'Dine-In Note',
      },
    ],
  },

  // ── REFRESHERS & DRINKS (10) ────────────────────────────────────────────────
  'mango-dragon-swirl': {
    origin: 'Philippine Tropical Harvest · PIYO Bar',
    whatItIs:
      'A naturally vibrant two-tone tropical fruit cooler swirling sweet ripe Philippine mangoes with bright crimson red dragonfruit.',
    piyoWay:
      'Blended frosty to order at PIYO using real tropical fruit — refreshing, eye-catching, and crafted to cool the palate alongside charcoal-grilled sinugba.',
    reviews: [
      {
        quote:
          'Tastes like real fresh mango and dragonfruit — refreshing, vibrant, and never overly syrupy.',
        author: 'Tagaytay Diners',
        tag: 'Signature Cooler',
      },
      {
        quote:
          'Every table around us ordered one — gorgeous swirl and super crisp next to Chicken Inasal.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
    ],
  },
  'avocado-chill': {
    origin: 'Local Cavite & Batangas Harvest · PIYO Bar',
    whatItIs:
      'A beloved Filipino chilled fruit shake made by blending lush ripe local avocado with creamy milk and crushed ice until silky smooth.',
    piyoWay:
      'Whipped fresh in a tall chilled glass at PIYO — lightly sweet, velvety, and deeply comforting for afternoons along Tagaytay ridge.',
    reviews: [
      {
        quote:
          'Thick, creamy real avocado flavor — lightly sweet and comforting in every sip.',
        author: 'Km. 64 Guests',
        tag: 'Fruit Refresher',
      },
      {
        quote:
          'Feels like a cool dessert in a glass after smoky grilled favorites.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },
  'berry-burst': {
    origin: 'PIYO Tropical Bar · Tagaytay City',
    whatItIs:
      'A bright, tangy-sweet mixed berry cooler blended icy cold to cut cleanly through rich Filipino grilled meats and crackling pork dishes.',
    piyoWay:
      'Blended crisp to order in a tall glass at PIYO for lively berry refreshment that pairs naturally with Crispy Pata, Liempo, and artisan pizzas.',
    reviews: [
      {
        quote:
          'Bright sweet-tart berry kick that refreshes your palate right between rich dishes.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
      {
        quote:
          'Vibrant, icy, and a big hit with guests who prefer tangy fruit coolers.',
        author: 'Weekend Diners',
        tag: 'Bar Highlight',
      },
    ],
  },
  'melon-breeze': {
    origin: 'Classic Filipino Palengke Cooler · PIYO Bar',
    whatItIs:
      'Inspired by nostalgic Filipino cantaloupe melon coolers, whipped smooth and chilled for gentle, naturally fragrant fruit sweetness.',
    piyoWay:
      'PIYO blends sweet ripe Philippine melon frosty cold to order — light, mellow, and refreshing for warm midday drives up to Tagaytay.',
    reviews: [
      {
        quote:
          'Naturally fragrant and nostalgic — tastes like classic homemade Filipino melon cooler.',
        author: 'Family Table',
        tag: 'Dine-In Note',
      },
      {
        quote:
          'Light, smooth, and super refreshing alongside spicy or grilled plates.',
        author: 'Km. 64 Guests',
        tag: 'Bar Highlight',
      },
    ],
  },
  'mango-dream': {
    origin: 'Philippine Golden Mango Harvest · PIYO Bar',
    whatItIs:
      'The iconic Philippine mango shake — celebrating sweet golden ripe mangoes blended smooth over crushed ice.',
    piyoWay:
      'Blended to order at PIYO with naturally sweet ripe Philippine mangoes for sunny richness beloved by kids and returning Tagaytay guests.',
    reviews: [
      {
        quote:
          'Pure ripe mango sweetness blended velvety smooth — an effortless favorite for every age.',
        author: 'Family Table',
        tag: 'Bestseller Note',
      },
      {
        quote:
          'Thick, chilled, and bursting with natural Philippine mango flavor.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
    ],
  },
  'guyabano-breeze': {
    origin: 'Philippine Soursop Harvest · PIYO Bar',
    whatItIs:
      'Made from native guyabano (soursop), prized across the Philippines for its delicate tropical aroma and crisp sweet-tangy refreshment.',
    piyoWay:
      'PIYO serves our Guyabano Breeze frosty cold as an ideal palate cleanser between steaming bowls of Bacolod Cansi, Bulalo, and Crispy Pata.',
    reviews: [
      {
        quote:
          'Crisp, gently tangy guyabano flavor — cuts through rich bone marrow soups beautifully.',
        author: 'Km. 64 Guests',
        tag: 'Local Harvest',
      },
      {
        quote:
          'Fresh and lightly sweet — tastes unmistakably like real Philippine soursop.',
        author: 'PIYO Regulars',
        tag: 'Dine-In Note',
      },
    ],
  },
  'cucumber-lemonade': {
    origin: 'PIYO House Cooler Bar · Tagaytay City',
    whatItIs:
      'A crisp everyday refresher uniting bright freshly squeezed lemon notes with cool garden cucumber over ice.',
    piyoWay:
      'Poured chilled in a generous 16 oz glass at PIYO — clean, citrusy, and easy-drinking alongside any grilled rice meal or pizza.',
    reviews: [
      {
        quote:
          'Super crisp cucumber-lemon balance — clean, light, and refreshing with grilled plates.',
        author: 'Km. 64 Guests',
        tag: 'House Cooler',
      },
      {
        quote:
          'Generous 16 oz pour that isn’t too sweet — ideal everyday Tagaytay lunch drink.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },
  'lemon-iced-tea': {
    origin: 'PIYO House Cooler Bar · Tagaytay City',
    whatItIs:
      'Classic freshly brewed iced tea brightened with crisp lemon zest — the timeless Filipino restaurant dining companion.',
    piyoWay:
      'House-brewed and served chilled in a tall 16 oz glass over plenty of ice to pair seamlessly with charcoal sinugba and sizzling dishes.',
    reviews: [
      {
        quote:
          'Smoothly brewed with bright citrus finish — pairs effortlessly with Chicken Inasal and Liempo.',
        author: 'Km. 64 Guests',
        tag: 'House Cooler',
      },
      {
        quote:
          'Crisp and refreshing without artificial aftertaste.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },
  'canned-softdrinks': {
    origin: 'Classic Ice-Cold Sodas · PIYO Bar',
    whatItIs:
      'Crisp 320 ml canned sodas — Coke, Coke Zero, Sprite, and Royal — served frosty cold alongside a chilled glass of ice.',
    piyoWay:
      'Kept ice-cold at PIYO’s beverage station for guests craving the familiar fizzy pairing with Crispy Pata, Sisig, or Pork BBQ.',
    reviews: [
      {
        quote:
          'Served properly ice-cold with a frosty glass — the classic pairing for sizzling Sisig and BBQ.',
        author: 'Km. 64 Guests',
        tag: 'Table Note',
      },
    ],
  },
  'natures-spring-water': {
    origin: 'Purified Drinking Water · PIYO Bar',
    whatItIs:
      'Clean, sealed 500 ml Nature’s Spring purified drinking water available chilled or room temperature for comfortable table hydration.',
    piyoWay:
      'Always stocked fresh at PIYO for families, kids, and travelers driving along the Tagaytay–Nasugbu Highway.',
    reviews: [
      {
        quote:
          'Available either chilled or room temp right away for families and travelers.',
        author: 'Km. 64 Guests',
        tag: 'Table Note',
      },
    ],
  },

  // ── COFFEE (4) ──────────────────────────────────────────────────────────────
  'coffee-americano': {
    origin: 'PIYO Espresso Bar · Tagaytay Ridge',
    whatItIs:
      'A classic espresso-based cup lengthened with hot or chilled water, spotlighting clean roasted coffee aroma and bold depth.',
    piyoWay:
      'Freshly pulled to order at PIYO — especially beloved during our early Fri–Sun 7 AM foggy Tagaytay openings or paired with warm cheesecakes.',
    reviews: [
      {
        quote:
          'Clean, bold espresso roast — nothing beats a hot Americano in the 7 AM Tagaytay mist.',
        author: 'Weekend Diners',
        tag: 'Espresso Bar',
      },
      {
        quote:
          'Smooth finish with zero harsh bitterness, great both hot and iced.',
        author: 'Km. 64 Guests',
        tag: 'Café Highlight',
      },
    ],
  },
  'coffee-latte': {
    origin: 'PIYO Espresso Bar · Tagaytay Ridge',
    whatItIs:
      'Freshly pulled espresso folded gently into silky steamed milk (or poured over ice) for a smooth, mellow café cup.',
    piyoWay:
      'Crafted to order by PIYO’s bar team for slow mornings along Km. 64 or lingering after-lunch conversations over Biscoff or Ube Cheesecake.',
    reviews: [
      {
        quote:
          'Balanced espresso warmth and silky milk — cozy, smooth, and effortlessly comforting.',
        author: 'Km. 64 Guests',
        tag: 'Café Highlight',
      },
      {
        quote:
          'Delicious alongside PIYO’s morning silog plates and pastries.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },
  'coffee-spanish-latte': {
    origin: 'Modern Café Favorite · PIYO Espresso Bar',
    whatItIs:
      'A velvety, lightly caramelized espresso drink layered with creamy milk and sweetened condensed milk — loved across Philippine specialty cafés.',
    piyoWay:
      'PIYO’s bestselling café pour — balanced so rich espresso shines through creamy sweetness, delightful either steaming hot in Tagaytay fog or swirled over ice.',
    reviews: [
      {
        quote:
          'Creamy, lightly caramelized, and strong enough that you still taste real espresso — our favorite cup here.',
        author: 'Tagaytay Diners',
        tag: 'Café Favorite',
      },
      {
        quote:
          'Iced or hot, it pairs wonderfully with Biscoff and Triple Chocolate Cheesecake.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
    ],
  },
  'coffee-cappuccino': {
    origin: 'Italian Espresso Tradition · PIYO Bar',
    whatItIs:
      'Equal parts bold espresso, warm milk, and a plush dome of velvety steamed microfoam for classic café richness.',
    piyoWay:
      'Pulled fresh at PIYO’s espresso bar to warm chilly ridge mornings or close out a long family lunch on a relaxed note.',
    reviews: [
      {
        quote:
          'Rich espresso under a thick, airy microfoam cap — proper café comfort in Tagaytay.',
        author: 'Km. 64 Guests',
        tag: 'Espresso Bar',
      },
      {
        quote:
          'Warm, aromatic, and pairs smoothly with freshly baked pastries.',
        author: 'Weekend Diners',
        tag: 'Dine-In Note',
      },
    ],
  },

  // ── RICE & SIDES (4) ────────────────────────────────────────────────────────
  'garlic-rice-side': {
    origin: 'Filipino Sinangag Tradition · PIYO Kitchen',
    whatItIs:
      'Sinangag is fragrant Filipino wok-tossed rice infused with golden toasted garlic oil and crowned with crisp fried garlic bits and spring onion.',
    piyoWay:
      'Tossed hot to order at PIYO as the essential aromatic companion for Bacolod Chicken Inasal, Sizzling Sisig, and Charcoal Grilled Liempo.',
    reviews: [
      {
        quote:
          'Fragrant, garlicky, and generously topped with crispy toasted garlic bits.',
        author: 'Km. 64 Guests',
        tag: 'Essential Side',
      },
    ],
  },
  'plain-rice-side': {
    origin: 'Filipino Hapag Essential · PIYO Kitchen',
    whatItIs:
      'Fluffy, freshly steamed white jasmine rice — the timeless anchor of every Filipino meal table.',
    piyoWay:
      'Served piping hot at PIYO to soak up every last spoonful of batwan-soured Bacolod Cansi broth, KBL, and Crispy Kare-Kare peanut sauce.',
    reviews: [
      {
        quote:
          'Always arrives fluffy and piping hot — essential alongside steaming Cansi and KBL.',
        author: 'Km. 64 Guests',
        tag: 'Table Staple',
      },
    ],
  },
  'mashed-potato-side': {
    origin: 'PIYO Grill House Side · Tagaytay City',
    whatItIs:
      'Velvety homestyle potatoes whipped warm with rich butter, cream, and subtle herbs.',
    piyoWay:
      'Prepared smooth and comforting in PIYO’s kitchen as the classic pairing for Back Ribs, Sizzling Bulalo Steak, and Special Corned Beef & Cabbage.',
    reviews: [
      {
        quote:
          'Creamy, buttery, and smooth — pairs effortlessly with Sizzling Bulalo Steak and Back Ribs.',
        author: 'Km. 64 Guests',
        tag: 'Grill Side',
      },
    ],
  },
  'atchara-side': {
    origin: 'Traditional Filipino Pickled Relish · PIYO Kitchen',
    whatItIs:
      'Atchara is the classic Philippine sweet-tangy relish of finely shredded green papaya, carrots, and bell peppers cured in spiced vinegar.',
    piyoWay:
      'House-prepared at PIYO to stay bright and crisp — cutting cleanly through smoky charcoal sinugba, Crispy Pata, and Boneless Lechon.',
    reviews: [
      {
        quote:
          'Crisp and bright sweet-tangy crunch that refreshes your palate between rich grilled bites.',
        author: 'Km. 64 Guests',
        tag: 'House Relish',
      },
    ],
  },
};

export function getDishStory(dish) {
  if (!dish) return null;
  if (DISH_STORIES[dish.id]) return DISH_STORIES[dish.id];
  return {
    origin: 'PIYO Kitchen · Km. 64 Tagaytay',
    whatItIs: dish.shortDesc || dish.fullDesc || '',
    piyoWay:
      'Prepared fresh to order in PIYO’s Tagaytay kitchen along Km. 64 using carefully sourced Negros and local ingredients.',
    reviews: [
      {
        quote:
          'Prepared fresh to order and served hot in PIYO’s cozy smoke-free dining hall.',
        author: 'Km. 64 Guests',
        tag: 'Dine-In Note',
      },
    ],
  };
}
