/*!
 * MyBonsai (www.mybonsai.co.uk) – nustatymai / settings
 * Failas gyvena GitHub repo „mybonsai“. Po pakeitimų: Commit → naujas Release (pvz. 1.0.1)
 * → Ecwid body kode pakeiskite versijos numerį abiejose eilutėse.
 * Kategorijų ID nereikia: kodas jas randa pagal adresą (slug), pvz. 'juniper-bonsai'.
 */
window.MB_CONFIG = {
  debug: false, // true = rašo pranešimus naršyklės konsolėje (testavimui)

  /* ---------- 1. Ecwid ---------- */
  storeId: 145670517,
  publicToken: 'public_68m7KT1fAP9ifqYCzfUTBd1aeEDBfevb', // viešas raktas: tik skaito tai, kas matosi parduotuvėje
  siteUrl: 'https://www.mybonsai.co.uk',
  storeBase: '/products',
  currency: '£',

  /* ---------- 2. Moduliai: false = išjungta ---------- */
  modules: {
    consent: true,       // slapukų juosta ir nustatymai
    tracking: true,      // GA4 ecommerce dataLayer: view_item, add_to_cart, remove_from_cart, view_cart, begin_checkout, purchase
    megaMenu: true,      // išskleidžiamas meniu su stulpeliais (kompiuteryje)
    search: true,        // paieškos pasiūlymai rašant
    searchPage: true,    // straipsnių juosta, „nieko nerasta“, testo rezultatų antraštė
    articles: true,      // straipsniai (Care guides) be kainos ir mygtuko
    product: true,       // pristatymo data, Ask about this tree, „Found its home“ unikaliems medžiams
    sticky: true,        // lipnus „Add to basket“ telefone
    recent: false,       // neseniai žiūrėti medžiai (drobėje jų nėra, todėl išjungta)
    cartCheck: true,     // „medis parduotas, kol buvo krepšelyje“
    follow: true,        // „Follow“ mygtukai ir /follow puslapis (Omnisend formos)
    finder: true,        // medžio parinkimo testas (homepage)
    category: true,      // rūšių mygtukai, SEO tekstas po prekėmis
    account: true,       // „Report a problem“ nuoroda paskyroje
    footer: true,        // dizaino footeris (false = paliekamas Ecwid footeris)
    articleLayout: true, // 1.0.11: straipsnio maketas kaip drobėje (nuotrauka, šoninė juosta, DUK, susiję straipsniai)
    signinPage: true,    // 1.0.11: prisijungimo puslapis kaip drobėje
    gridHead: true,      // 1.0.11: „Showing N trees“ ir „Show more trees“
    cartDrawer: true     // 1.0.11: krepšelio langas dešinėje įdėjus prekę
  },

  /* ---------- 1.0.11: straipsnių temos (antraštė virš H1), skaitymo laikas, „For this guide“ prekių ID ---------- */
  guides: {
    'how-to-water-a-bonsai': ['Watering', 4, [881638761, 881775046, 881603948]],
    'how-to-repot-a-bonsai': ['Repotting', 3, [881828480, 881856762, 881855859]],
    'how-to-prune-a-bonsai': ['Pruning', 3, [881855859, 881610925]],
    'bonsai-soil-explained': ['Soil', 3, [881828480, 881856762, 881855297]],
    'indoor-bonsai-light': ['Indoor bonsai', 3, [881775046, 881610948, 881602992]],
    'outdoor-bonsai-winter-uk': ['Outdoor bonsai', 3, [881855387, 881638779, 881828444]],
    'first-bonsai-first-four-weeks': ['Beginners', 3, [881610925, 881775046]],
    'bonsai-delivery-day-one': ['Beginners', 3, [881603948, 881855859]],
    'chinese-elm-bonsai-care': ['Tree guide', 3, [881638761, 881603946, 881610925]],
    'ficus-bonsai-care': ['Tree guide', 3, [881775046, 881603948]],
    'japanese-maple-bonsai-care': ['Tree guide', 3, [881855387, 881855859]],
    'juniper-bonsai-care': ['Tree guide', 3, [881638779, 881828480, 881856762]],
    'carmona-bonsai-care': ['Tree guide', 3, [881610948, 881638785, 881603948]],
    'zanthoxylum-bonsai-care': ['Tree guide', 3, [881603930, 881826217, 881603948]],
    'what-makes-a-specimen-bonsai': ['Choosing a tree', 3, [881855322]],
    'reading-bonsai-roots-nebari': ['Choosing a tree', 3, [881855322, 881775046]],
    'bonsai-size-guide': ['Choosing a tree', 3, [881638761, 881603937]],
    'where-to-put-a-bonsai-at-home': ['Styling', 3, [881775046, 881638761, 881855821]],
    'bonsai-as-a-gift': ['Gifts', 3, [881610925, 881775046, 881603937]],
    'hanko-seal-meaning': ['Culture', 3, []]
  },
  assets: {
    seal: 'https://cdn.jsdelivr.net/gh/DarkMoinar/mybonsai@1.0.12/img/seal-square.png',
    signin: 'https://cdn.jsdelivr.net/gh/DarkMoinar/mybonsai@1.0.12/img/signin-window.jpg',
    orderImage: 'https://cdn.jsdelivr.net/gh/DarkMoinar/mybonsai@1.0.14/img/order-box.jpg'   // padėkos puslapis (1.0.14)
  },

  /* ---------- 1.0.13: ne medžių prekės (gruntas, trąšos, rinkiniai) – tas pats prekės puslapio dizainas kaip medžiams.
     Tik faktai iš prekių aprašymų. Raktas – Ecwid prekės ID. chips: [ikona, tekstas]; rows: [antraštė, reikšmė]; fit: [kada, kodėl]; use: [pavadinimas, tekstas]; box: ką gaunate. ---------- */
  goods: {
    881828480: { badge: 'BONSAI SOIL', meta: 'Japanese akadama clay · 14 L bag', kind: 'soil',
      chips: [['leaf', 'Super hard grade'], ['box', '14 L bag'], ['pot', 'For bonsai potting mixes']],
      rows: [['TYPE', 'Japanese clay substrate for bonsai'], ['GRADE', 'Super hard, heat-treated above 300°C'], ['PACK', '14 L bag'], ['WHAT IT DOES', 'Holds moisture, lets excess water drain and air reach the roots'], ['HOW TO USE', 'On its own, or mixed with pumice and lava rock']],
      fit: [['You are repotting a bonsai', 'A firm, porous soil for the new pot'], ['You want soil that keeps its structure', 'The super hard grade keeps its granules for longer'], ['You mix your own soil', 'Combine it with pumice and lava rock']],
      useTitle: 'How to use it', use: [['On its own', 'Use it as the whole potting mix for your tree.'], ['In a mix', 'Mix it with pumice and lava rock to adjust drainage and moisture retention for your tree.']],
      box: ['One 14 L bag of Ryusen Super Hard Akadama'], guides: ['bonsai-soil-explained', 'how-to-repot-a-bonsai'] },
    881856762: { badge: 'BONSAI SOIL', meta: 'Small-grain Japanese pumice · 16 L bag', kind: 'soil',
      chips: [['leaf', 'Small grain'], ['box', '16 L bag'], ['pot', 'For shallow pots']],
      rows: [['TYPE', 'Japanese pumice, a lightweight volcanic substrate'], ['GRAIN', 'Small'], ['PACK', '16 L bag'], ['WHAT IT DOES', 'Keeps potting mixes open so air reaches the roots and excess water drains; the grains hold some moisture'], ['BEST FOR', 'Shallow bonsai pots and trees with fine roots']],
      fit: [['You are repotting a bonsai', 'Mix it with akadama and lava rock'], ['Your bonsai pot is shallow', 'The small granules suit shallow pots'], ['Your tree has fine roots', 'Small grains work well around them']],
      useTitle: 'How to use it', use: [['When repotting', 'Mix it with akadama and lava rock to adjust drainage and moisture retention for your tree.'], ['Shallow pots, fine roots', 'The small granules are particularly useful in shallow bonsai pots and for trees with fine roots.']],
      box: ['One 16 L bag of small-grain Japanese pumice'], guides: ['bonsai-soil-explained', 'how-to-repot-a-bonsai'] },
    881855297: { badge: 'BONSAI SOIL', meta: 'Japanese kanuma · naturally acidic', kind: 'soil',
      chips: [['leaf', 'Naturally acidic'], ['pot', 'For Satsuki azaleas'], ['drop', 'Holds moisture, drains well']],
      rows: [['TYPE', 'Lightweight Japanese growing medium, naturally acidic'], ['BEST FOR', 'Satsuki azalea bonsai, other azaleas and rhododendrons'], ['WHAT IT DOES', 'Holds moisture, lets excess water drain and air reach the roots'], ['ALSO GOOD FOR', 'Shallow bonsai pots and plants with fine roots']],
      fit: [['You grow Satsuki azaleas', 'Use it on its own when repotting'], ['Your plant likes acidic soil', 'Blend it into a mix for acid-loving plants'], ['Your bonsai pot is shallow', 'Good for shallow pots and fine roots']],
      useTitle: 'How to use it', use: [['Satsuki azaleas', 'Use Kanuma on its own when repotting Satsuki azaleas.'], ['Other acid-loving plants', 'Blend it into a suitable growing mix.'], ['Before and after', 'Sift out any loose dust before use. After repotting, water thoroughly and let the excess drain.']],
      box: ['Japanese kanuma bonsai soil'], guides: ['bonsai-soil-explained', 'how-to-repot-a-bonsai'] },
    881603948: { badge: 'BONSAI FEED', meta: 'Plant-based liquid fertiliser · 250 ml', kind: 'feed',
      chips: [['feed', 'Liquid feed'], ['box', '250 ml bottle'], ['leaf', 'Plant-based']],
      rows: [['TYPE', 'Concentrated, plant-based liquid fertiliser'], ['FOR', 'Bonsai grown in soil'], ['PACK', '250 ml bottle'], ['DOSE', '½ capful in 1 litre of water, following the dosage on the bottle'], ['HOW', 'Add it to your watering can']],
      fit: [['You feed your bonsai as part of its routine', 'Add it to your watering can'], ['Your bonsai grows in soil', 'Made for bonsai grown in soil'], ['You want a plant-based feed', 'A plant-based liquid fertiliser']],
      useTitle: 'How to use it', steps: true, use: [['Shake', 'Shake the bottle well before use.'], ['Mix', 'Mix ½ capful of fertiliser with 1 litre of water, following the dosage on the bottle.'], ['Water', 'Water the soil with the diluted feed, using the amount of water your bonsai normally needs.'], ['Rinse', 'Follow the feeding schedule on the bottle and rinse the cap and watering can after use.']],
      box: ['One 250 ml bottle of Pokon Bio Bonsai Plant Food'], guides: ['how-to-water-a-bonsai', 'first-bonsai-first-four-weeks'] },
    881855859: { badge: 'CARE KIT', meta: 'Feed, pruning scissors and precision snips', kind: 'kit',
      chips: [['box', '3 pieces'], ['scissors', 'Feed and 2 tools'], ['leaf', 'Good for beginners']],
      rows: [['IN THE KIT', 'Pokon Bio liquid bonsai fertiliser (250 ml), black-handled pruning scissors, blue precision snips'], ['FOR', 'Routine bonsai care'], ['GOOD FOR', 'Beginners, and as a gift for someone who already owns a bonsai']],
      fit: [['It is your first bonsai', 'A practical set for routine care'], ['You need a gift for a bonsai owner', 'A thoughtful gift for someone who already owns a bonsai'], ['You want to keep your tree in shape', 'Scissors and snips for trimming']],
      useTitle: 'What each piece does', use: [['Pokon Bio fertiliser', 'Dilute the plant-based liquid feed in water according to the bottle’s instructions and apply it to the soil.'], ['Pruning scissors', 'Trim longer shoots and small twigs to maintain the tree’s shape.'], ['Precision snips', 'Make fine cuts in tight spaces and tidy individual leaves or soft shoots.']],
      box: ['Pokon Bio Bonsai Fertiliser, 250 ml', 'Bonsai pruning scissors', 'Precision snips'], note: 'Wipe both tools clean and dry after use. The plant and pots in the photos are display props, not part of the kit.', guides: ['how-to-prune-a-bonsai', 'first-bonsai-first-four-weeks'] }
  },

  /* ---------- 3. Kategorijos: adresai (slug), ID kodas suranda pats ---------- */
  categories: {
    bonsaiTrees: 'bonsai-trees',
    indoor: 'indoor-bonsai',
    outdoor: 'outdoor-bonsai',
    beginners: 'bonsai-for-beginners',
    specimen: 'specimen-bonsai',
    gifts: 'bonsai-gifts',
    giftsUnder50: 'bonsai-gifts-under-50',
    giftCards: 'bonsai-gift-cards',
    flowering: 'flowering-bonsai',
    potsTools: 'bonsai-pots-tools',
    pots: 'bonsai-pots',         // kol kas išjungta (prekių nėra)
    tools: 'bonsai-tools',
    soilFeed: 'bonsai-soil-feed',
    careGuides: 'care-guides'
  },

  /* ---------- 4. Atributų pavadinimai (tiksliai kaip Ecwid'e) ---------- */
  attributes: {
    species: 'Species',
    where: 'Where it lives',
    care: 'Care level',
    treeType: 'Tree type',
    latin: 'Latin name',
    age: 'Approx. age',
    height: 'Height',
    oneOfAKind: 'One of a kind' // „Tree type“ reikšmė unikaliems medžiams
  },

  /* ---------- 5. Rūšys: value = „Species“ reikšmė Ecwid'e, category = rūšies kategorijos adresas, inText = kaip rašoma sakinyje.
     Jei rūšies kategorija Ecwid'e išjungta, nuorodos į ją (meniu, mygtukai) automatiškai nerodomos. Įjungus – atsiranda pačios. ---------- */
  species: [
    { slug: 'chinese-elm', inText: 'Chinese elm', value: 'Chinese elm', name: 'Chinese elm', latin: 'Ulmus parvifolia', category: 'chinese-elm-bonsai', url: '/products/chinese-elm-bonsai', where: 'both', synonyms: ['elm', 'ulmus', 'zelkova'] },
    { slug: 'ficus', inText: 'ficus', value: 'Ficus', name: 'Ficus', latin: 'Ficus microcarpa', category: 'ficus-bonsai', url: '/products/ficus-bonsai', where: 'indoor', synonyms: ['fig', 'ginseng', 'ficus ginseng', 'retusa'] },
    { slug: 'carmona', inText: 'Carmona', value: 'Carmona', name: 'Carmona', menuName: 'Carmona (Fukien tea)', latin: 'Carmona retusa', category: 'carmona-bonsai', url: '/products/carmona-bonsai', where: 'indoor', synonyms: ['fukien tea', 'fukien', 'tea tree'] },
    { slug: 'zanthoxylum', inText: 'Zanthoxylum', value: 'Zanthoxylum', name: 'Zanthoxylum', latin: 'Zanthoxylum piperitum', category: 'zanthoxylum-bonsai', url: '/products/zanthoxylum-bonsai', where: 'indoor', synonyms: ['pepper', 'pepper tree', 'japanese pepper', 'sichuan pepper'] },
    { slug: 'araucaria', inText: 'Araucaria', value: 'Araucaria', name: 'Araucaria', latin: 'Araucaria heterophylla', category: 'araucaria-bonsai', url: '/products/araucaria-bonsai', where: 'indoor', synonyms: ['norfolk island pine', 'norfolk pine'] },
    { slug: 'ligustrum', inText: 'Ligustrum', value: 'Ligustrum', name: 'Ligustrum', latin: 'Ligustrum sinense', category: 'ligustrum-bonsai', url: '/products/ligustrum-bonsai', where: 'both', synonyms: ['privet', 'chinese privet'] },
    { slug: 'japanese-maple', inText: 'Japanese maple', value: 'Japanese maple', name: 'Japanese maple', latin: 'Acer palmatum', category: 'japanese-maple-bonsai', url: '/products/japanese-maple-bonsai', where: 'outdoor', synonyms: ['maple', 'acer', 'deshojo'] },
    { slug: 'juniper', inText: 'juniper', value: 'Juniper', name: 'Juniper', latin: 'Juniperus', category: 'juniper-bonsai', url: '/products/juniper-bonsai', where: 'outdoor', synonyms: ['juniperus', 'cascade', 'itoigawa', 'shimpaku'] },
    { slug: 'pine', inText: 'pine', value: 'Pine', name: 'Pine', latin: 'Pinus', category: 'pine-bonsai', url: '/products/pine-bonsai', where: 'outdoor', synonyms: ['pinus', 'black pine', 'japanese black pine', 'kotobuki', 'thunbergii'] },
    { slug: 'ginkgo', inText: 'ginkgo', value: 'Ginkgo', name: 'Ginkgo', latin: 'Ginkgo biloba', category: 'ginkgo-bonsai', url: '/products/ginkgo-bonsai', where: 'outdoor', synonyms: ['ginko', 'maidenhair tree', 'biloba'] },
    { slug: 'buxus', inText: 'buxus', value: 'Buxus', name: 'Buxus', latin: 'Buxus', category: 'buxus-bonsai', url: '/products/buxus-bonsai', where: 'outdoor', synonyms: ['box', 'boxwood'] }
  ],

  /* ---------- 6. Adresai ---------- */
  /* Medžių tipų pavadinimai ženkliukuose (Ecwid atributas „Tree type“: „One of a kind“ arba „Picked for you“) */
  labels: { oneOfAKind: 'ONE OF A KIND', pickedForYou: 'PICKED FOR YOU' },

  /* Prekės puslapio „This month“ patarimas: keičiasi pats pagal mėnesį; indoor / outdoor / both = atributas „Where it lives“ */
  seasonNotes: {
    winter: {
      indoor: 'Short days and dry, heated air. Keep it in your brightest spot, away from radiators, and check the soil a little more often.',
      outdoor: 'Keep it outdoors through winter and shelter the pot from prolonged hard frost to protect the roots.',
      both: 'It can live indoors, or outside with frost protection. In a heated home, keep it away from radiators and check the soil a little more often.'
    },
    spring: {
      indoor: 'New growth is starting. This is when feeding begins: use a bonsai fertiliser and follow the label.',
      outdoor: 'New growth is starting. Keep an eye on late frosts, and begin feeding with a bonsai fertiliser.',
      both: 'New growth is starting. Begin feeding with a bonsai fertiliser, and wait until the frosts are over before moving it outside.'
    },
    summer: {
      indoor: 'Warm days dry the soil faster. Check it more often, and keep the tree out of strong midday sun behind glass.',
      outdoor: 'Warm, windy days dry the soil quickly. Check it daily and water thoroughly when the surface begins to dry.',
      both: 'Summer outside suits it well. Warm, windy days dry the soil quickly, so check it daily.'
    },
    autumn: {
      indoor: 'Days are getting shorter. Move it closer to the window if the light drops, and water a little less as growth slows.',
      outdoor: 'Growth slows as the nights cool, so it needs less water than in summer. Leave it outside: the cold helps it rest.',
      both: 'Growth slows as the nights cool. Bring it in before hard frosts, or give it frost protection outside.'
    }
  },

  freeDeliveryOver: 50,   // nemokamo pristatymo riba (£) krepšelio juostai; 0 = juostos nerodyti

  urls: {
    bonsaiTrees: '/products/bonsai-trees',
    indoor: '/products/indoor-bonsai',
    outdoor: '/products/outdoor-bonsai',
    beginners: '/products/bonsai-for-beginners',
    specimen: '/products/specimen-bonsai',
    gifts: '/products/bonsai-gifts',
    giftsUnder50: '/products/bonsai-gifts-under-50',
    giftCards: '/products/bonsai-e-gift-card',
    flowering: '/products/flowering-bonsai',
    potsTools: '/products/bonsai-pots-tools',
    soilFeed: '/products/bonsai-soil-feed',
    careGuides: '/care-guides',
    contact: '/contact',
    delivery: '/pages/shipping-payment',
    returns: '/pages/returns',
    privacy: '/pages/privacy-policy',
    reportProblem: '/contact',          // kol nėra „Report a problem“ puslapio (grįšime po paleidimo)
    finder: '/#tree-finder'
  },

  /* ---------- 6b. Tally formos (ID iš nuorodos tally.so/r/XXXXXX) ---------- */
  forms: {
    report: ''   // Report a problem forma; kol tuščia – puslapyje rodomas el. pašto blokas
  },

  /* ---------- 7. Kontaktai ---------- */
  contact: {
    whatsapp: '',                       // nenaudojama: „Ask about this tree“ siūlo tik el. paštą
    email: 'hello@mybonsai.co.uk',
    phone: '+44 7438 221943',
    replyNote: 'A bonsai keeper replies 7 days a week, usually within a day.',
    replyShort: 'We reply 7 days a week.'
  },

  /* ---------- 8. Pristatymo data prekės puslapyje ---------- */
  delivery: {
    timeZone: 'Europe/London',
    dispatchDays: [1, 2, 3, 4], // pirmadienis–ketvirtadienis (Tomas 2026-12-16: pristatymai Pr–Pn)
    cutoff: '11:00',           // iki kada užsakius išsiunčiama tą pačią dieną
    transitDays: [1],          // Royal Mail Tracked 24 – kitą darbo dieną
    holidays: ['2026-12-25', '2026-12-28', '2027-01-01', '2027-03-26', '2027-03-29', '2027-05-03', '2027-05-31', '2027-08-30', '2027-12-27', '2027-12-28'], // England & Wales bank holidays
    pausedUntil: '',           // pvz. '2027-01-11' – jei sustabdote siuntimą (šalčiai)
    remoteNote: 'Mainland Great Britain only.'
  },

  /* ---------- 9. Rūšių prenumerata ---------- */
  follow: {
    pageUrl: '/follow',  // Instant Site puslapis su 11 Omnisend formų (po vieną rūšiai)
    /* Omnisend formos „Rūšies sekimas – …“: rodomos ir rūšies puslapio viršuje (kortelė dešinėje) */
    forms: {
      'chinese-elm': '6b22af3535e6de90ced50d7a', 'ficus': '6b22af5b35e6de90ced50d91', 'carmona': '6b22af6e35e6de90ced50dbe',
      'zanthoxylum': '6b22af8035e6de90ced50dd5', 'araucaria': '6b22af9335e6de90ced50dec', 'ligustrum': '6b22afa50c6e8c09a592e3fc',
      'japanese-maple': '6b22afb785d2aba3c07ce4ef', 'juniper': '6b22afc985d2aba3c07ce506', 'pine': '6b22afdb85d2aba3c07ce51d',
      'ginkgo': '6b22afed85d2aba3c07ce534', 'buxus': '6b22afff85d2aba3c07ce54b'
    }
  },
  /* Ecwid „Favorites“ (širdelės): false = paslėpta visur, /favorites nukreipiamas į paskyrą; true = rodoma */
  favorites: false,

  /* ---------- 10. Paieška ---------- */
  search: {
    inputSelectors: ['header input[type="search"]', 'header input[name="keyword"]', '.ins-header input', '.ec-search input[type="search"]', 'input.mb-search-input'],
    minChars: 2,
    popular: ['Chinese elm', 'Juniper', 'Japanese maple', 'Bonsai soil', 'Beginner bonsai'],
    synonyms: { 'money tree': 'ficus', 'indoor tree': 'indoor', 'soil mix': 'soil', 'fertiliser': 'feed', 'fertilizer': 'feed', 'akadama': 'akadama' }
  },

  /* ---------- 11. Medžio parinkimo testas ---------- */
  finder: {
    where: {
      window: { label: 'Bright windowsill', params: { 'attribute_Where it lives': 'Indoor,Indoor or outdoor' } },
      desk: { label: 'Shelf or desk', params: { 'attribute_Where it lives': 'Indoor,Indoor or outdoor', 'attribute_Species': 'Ficus,Ligustrum' }, note: 'Most bonsai need a bright spot. Ficus and Ligustrum cope best with less light.' },
      garden: { label: 'Garden or patio', params: { 'attribute_Where it lives': 'Outdoor,Indoor or outdoor' } }
    },
    time: {
      few: { label: 'A few minutes a week', params: { 'attribute_Care level': 'Beginner' } },
      learn: { label: 'Happy to learn', params: { 'attribute_Care level': 'Beginner,Some experience' } },
      project: { label: 'I love a project', params: {} }
    },
    who: {
      me: { label: 'For me', params: {} },
      gift: { label: 'A gift', params: {}, note: 'Enter their address at checkout and we deliver straight to them.' }
    }
  },

  /* ---------- 12. Viršutinis meniu (stulpeliai kompiuteryje) – pavadinimai turi sutapti su Ecwid meniu ---------- */
  menu: [
    {
      label: 'Indoor bonsai', url: '/products/indoor-bonsai',
      columns: [
        { title: 'Species', species: ['chinese-elm', 'ficus', 'carmona', 'zanthoxylum', 'araucaria', 'ligustrum'] },
        { title: 'Shop by', links: [['Easy for beginners', '/products/bonsai-for-beginners'], ['Flowering bonsai', '/products/flowering-bonsai'], ['Rare & specimen', '/products/specimen-bonsai'], ['Gifts under £50', '/products/bonsai-gifts-under-50']] },
        { title: 'Before you buy', links: [['Indoor bonsai light', '/products/indoor-bonsai-light'], ['How to water a bonsai', '/products/how-to-water-a-bonsai'], ['Your first four weeks', '/products/first-bonsai-first-four-weeks'], ['Tree finder: three questions', '/#tree-finder']] }
      ],
      cta: { eyebrow: 'INDOOR BONSAI', title: 'Every indoor tree in one place', text: 'For a bright windowsill in a UK home.', button: 'Shop all indoor bonsai', url: '/products/indoor-bonsai' }
    },
    {
      label: 'Outdoor bonsai', url: '/products/outdoor-bonsai',
      columns: [
        { title: 'Species', species: ['japanese-maple', 'juniper', 'pine', 'ginkgo', 'buxus', 'chinese-elm'] },
        { title: 'Shop by', links: [['Easy for beginners', '/products/bonsai-for-beginners'], ['Rare & specimen', '/products/specimen-bonsai']] },
        { title: 'Before you buy', links: [['Outdoor bonsai in a UK winter', '/products/outdoor-bonsai-winter-uk'], ['How to water a bonsai', '/products/how-to-water-a-bonsai'], ['Bonsai size guide', '/products/bonsai-size-guide']] }
      ],
      cta: { eyebrow: 'OUTDOOR BONSAI', title: 'Hardy trees for a British garden', text: 'Maples, junipers, pines and ginkgo that live outside all year.', button: 'Shop all outdoor bonsai', url: '/products/outdoor-bonsai' }
    },
    {
      label: 'Gifts', url: '/products/bonsai-gifts',
      columns: [
        { title: 'Gifts', links: [['All bonsai gifts', '/products/bonsai-gifts'], ['Gifts under £50', '/products/bonsai-gifts-under-50'], ['E-gift cards', '/products/bonsai-e-gift-card']] },
        { title: 'Easy to give', links: [['Easy for beginners', '/products/bonsai-for-beginners'], ['Rare & specimen', '/products/specimen-bonsai'], ['Bonsai tools', '/products/bonsai-tools']] },
        { title: 'Good to know', links: [['Giving a bonsai as a gift', '/products/bonsai-as-a-gift'], ['Your bonsai has arrived', '/products/bonsai-delivery-day-one'], ['Delivery', '/pages/shipping-payment']] }
      ],
      cta: { eyebrow: 'E-GIFT CARD', title: 'Let them choose their own tree', text: 'Sent by email in minutes. From £25.', button: 'Buy an e-gift card', url: '/products/bonsai-e-gift-card' }
    },
    /* Pots & tools – paprasta nuoroda be išskleidžiamo meniu (mažai prekių, subkategorijos matosi kategorijos puslapyje) */
    { label: 'Pots & tools', url: '/products/bonsai-pots-tools' },
    {
      label: 'Care guides', url: '/care-guides',
      columns: [
        { title: 'Start here', links: [['Your bonsai has arrived', '/products/bonsai-delivery-day-one'], ['Your first four weeks', '/products/first-bonsai-first-four-weeks'], ['Where to put a bonsai', '/products/where-to-put-a-bonsai-at-home'], ['Bonsai sizes explained', '/products/bonsai-size-guide']] },
        { title: 'Everyday care', links: [['Watering', '/products/how-to-water-a-bonsai'], ['Repotting', '/products/how-to-repot-a-bonsai'], ['Pruning', '/products/how-to-prune-a-bonsai'], ['Bonsai soil', '/products/bonsai-soil-explained'], ['Outdoor bonsai in winter', '/products/outdoor-bonsai-winter-uk']] },
        { title: 'By species', links: [['Chinese elm', '/products/chinese-elm-bonsai-care'], ['Ficus', '/products/ficus-bonsai-care'], ['Carmona', '/products/carmona-bonsai-care'], ['Juniper', '/products/juniper-bonsai-care'], ['Japanese maple', '/products/japanese-maple-bonsai-care']] }
      ],
      cta: { eyebrow: 'CARE GUIDES', title: 'Written by our bonsai keepers', text: '20 short guides for UK homes and gardens.', button: 'All care guides', url: '/care-guides' }
    }
  ],
  allSpeciesLink: ['All bonsai trees by species', '/products/bonsai-trees'],

  /* ---------- 13. Footeris ---------- */
  footer: {
    tagline: 'Harmony for your home',
    text: 'Questions about a tree? Email {email} and one of our bonsai keepers will reply.',
    columns: [
      { title: 'SHOP', links: [['Indoor bonsai', '/products/indoor-bonsai'], ['Outdoor bonsai', '/products/outdoor-bonsai'], ['Rare & specimen', '/products/specimen-bonsai'], ['Gifts & e-gift cards', '/products/bonsai-gifts'], ['Pots, tools & soil', '/products/bonsai-pots-tools']] },
      { title: 'HELP', links: [['Delivery', '/pages/shipping-payment'], ['Returns & refunds', '/pages/returns'], ['FAQs', '/faq'], ['Contact us', '/contact'], ['My account', '/products/account']] },
      { title: 'ABOUT', links: [['Our story', '/our-story'], ['Care guides', '/care-guides'], ['Terms & conditions', '/pages/terms'], ['Privacy policy', '/pages/privacy-policy'], ['Cookie policy', '/cookie-policy'], ['Cookie settings', '#cookie-settings']] }
    ],
    payments: [],   // įrašysime, kai bus prijungti mokėjimai (pvz. ['Visa', 'Mastercard', 'Apple Pay'])
    social: [],     // pvz. [['Instagram', 'https://www.instagram.com/...']]
    legal: 'MyBonsai is a trading name of My Bonsai Ltd, registered in England & Wales, company no. 16185081. Registered office: 4th Floor Office, 205 Regent Street, London, W1B 4HB. VAT no. GB486444064.',
    logo: 'https://cdn.jsdelivr.net/gh/DarkMoinar/mybonsai@1.0.0/img/logo-mybonsai-gold.png'
  },

  /* ---------- 14. Kategorijos puslapis ---------- */
  category: {
    speciesPills: true,          // rūšių mygtukai „Bonsai trees“ kategorijoje
    hideSubcategoryTiles: false, // true = paslėpti Ecwid subkategorijų plyteles toje kategorijoje
    followOnSpecies: true        // „Follow“ blokas rūšies kategorijos apačioje
  },

  /* ---------- 15. Ecommerce dataLayer (GTM → GA4 / Meta / Google Ads) ---------- */
  tracking: {
    currency: 'GBP',
    brand: 'MyBonsai',
    itemId: 'id',       // 'id' = Ecwid prekės ID; 'sku' = SKU. Turi sutapti su Meta katalogo ir Merchant Center ID (10 etapas)
    userData: true,     // purchase įvykyje perduoti el. paštą, telefoną ir adresą (Enhanced Conversions / Advanced Matching)
    googleVertical: true,
    affiliation: 'MyBonsai UK'   // purchase įvykio „affiliation“
  },

  /* ---------- 16. REST užklausų papildomi parametrai (paprastai nereikia) ---------- */
  apiUrlParams: {},

  /* ---------- 17. Slapukai ---------- */
  /* Prekių pirmos nuotraukos svetainėje rodomos ant fono: 'b' (dabar), 'a' (atsarginis fonas) arba 'off' (be fono, balta) */
  productBackground: 'b',
  /* Medelis pirmoje nuotraukoje automatiškai sucentruojamas ir suvienodinamas dydžiu (true / false) */
  productFit: true,

  consent: {
    storageKey: 'mb_consent_v1',
    policyUrl: '/cookie-policy'
  },

  /* ---------- 18. Elementų paieška Ecwid puslapiuose (keisti tik jei programuotojas sako) ---------- */
  selectors: {
    purchase: ['.details-product-purchase__add-buttons', '.details-product-purchase', '.product-details__action-panel', '.product-details-module__content--purchase'],
    addToBag: ['.details-product-purchase__add-to-bag button', '.details-product-purchase__add-to-bag .form-control__button', '.product-details__action-panel .form-control--primary button'],
    productTitle: ['.product-details__product-title', 'h1.product-details__product-title', '.product-details h1'],
    productRoot: ['.product-details', '.ec-store__product-page'],
    productsGrid: ['.grid__products', '.ec-grid .grid__products'],
    gridItem: '.grid-product',
    categoryDescription: ['.grid__description', '.ec-store__category-description', '.category-description'],
    subcategories: ['.grid__categories'],
    cartTop: ['.ec-cart__products', '.ec-cart', '.ec-store__cart-page'],
    storeRoot: ['.ec-store', '.ecwid-productBrowser', '.ec-wrapper'],
    headerNav: ['header nav', '.ins-header nav', 'header']
  }
};
