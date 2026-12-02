/**
 * Demo catalogue for `npm run db:seed`.
 *
 * Demo records are recognisable by stable markers:
 *  - categories: slugs listed here
 *  - products:   SKUs starting with DEMO_SKU_PREFIX
 * The seed only ever creates or removes records carrying these markers.
 */

export const DEMO_SKU_PREFIX = 'GF-DEMO-';

export interface DemoCategory {
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
}

export interface DemoProduct {
  slug: string;
  /** Without prefix; stored as DEMO_SKU_PREFIX + sku. */
  sku: string;
  name: string;
  /** Omitted for unbranded items. */
  brand?: string;
  model: string;
  category: string;
  /** EUR per day, decimal string. */
  dailyRate: string;
  /** Refundable deposit per unit, EUR. */
  deposit: string;
  /** Units in stock. */
  quantity: number;
  summary: string;
  specs: Array<[label: string, value: string]>;
}

export const demoCategories: DemoCategory[] = [
  {
    slug: 'cameras',
    name: 'Cameras',
    sortOrder: 10,
    description:
      'Mirrorless and cinema camera bodies for photo and video production.',
  },
  {
    slug: 'lenses',
    name: 'Lenses',
    sortOrder: 20,
    description:
      'Professional zoom and prime lenses for full-frame mirrorless mounts.',
  },
  {
    slug: 'lighting',
    name: 'Lighting',
    sortOrder: 30,
    description: 'LED and flash lighting for studio, location and event work.',
  },
  {
    slug: 'audio',
    name: 'Audio & PA',
    sortOrder: 40,
    description:
      'Microphones, recorders and powered speakers for film, podcasts and events.',
  },
  {
    slug: 'drones',
    name: 'Drones',
    sortOrder: 50,
    description:
      'Camera drones for aerial photography and video. Pilots must follow local drone regulations.',
  },
  {
    slug: 'power-tools',
    name: 'Power Tools',
    sortOrder: 60,
    description:
      'Cordless and mains power tools for renovation and construction.',
  },
  {
    slug: 'ladders-access',
    name: 'Ladders & Access',
    sortOrder: 70,
    description: 'Ladders and access towers for safe work at height.',
  },
  {
    slug: 'garden',
    name: 'Garden & Landscaping',
    sortOrder: 80,
    description: 'Garden machinery for mowing, cutting, trimming and cleaning.',
  },
  {
    slug: 'camping',
    name: 'Camping & Outdoor',
    sortOrder: 90,
    description: 'Tents, cooking and power equipment for trips and festivals.',
  },
  {
    slug: 'events',
    name: 'Events & Projection',
    sortOrder: 100,
    description: 'Projectors, screens, shelters and stage lighting for events.',
  },
];

export const demoProducts: DemoProduct[] = [
  // ── Cameras ─────────────────────────────────────────────────────────────
  {
    slug: 'canon-eos-r5',
    sku: 'CAM-001',
    name: 'Canon EOS R5 Body',
    brand: 'Canon',
    model: 'EOS R5',
    category: 'cameras',
    dailyRate: '89.00',
    deposit: '1500.00',
    quantity: 3,
    summary:
      'High-resolution full-frame mirrorless camera for professional stills and 8K video. Supplied with two batteries, charger and strap.',
    specs: [
      ['Sensor', '45 MP full-frame CMOS'],
      ['Video', 'Up to 8K RAW, 4K 120p'],
      ['Stabilisation', 'In-body image stabilisation'],
      ['Mount', 'Canon RF'],
      ['Media', 'CFexpress Type B + SD UHS-II'],
    ],
  },
  {
    slug: 'sony-alpha-7-iv',
    sku: 'CAM-002',
    name: 'Sony Alpha 7 IV Body',
    brand: 'Sony',
    model: 'ILCE-7M4',
    category: 'cameras',
    dailyRate: '69.00',
    deposit: '1200.00',
    quantity: 4,
    summary:
      'Versatile full-frame hybrid camera with reliable eye autofocus, ideal for weddings, events and corporate video.',
    specs: [
      ['Sensor', '33 MP full-frame BSI CMOS'],
      ['Video', '4K 60p (Super 35), 10-bit 4:2:2'],
      ['Stabilisation', '5-axis in-body'],
      ['Mount', 'Sony E'],
      ['Media', 'CFexpress Type A / SD'],
    ],
  },
  {
    slug: 'nikon-z6-ii',
    sku: 'CAM-003',
    name: 'Nikon Z6 II Body',
    brand: 'Nikon',
    model: 'Z6 II',
    category: 'cameras',
    dailyRate: '59.00',
    deposit: '1000.00',
    quantity: 2,
    summary:
      'All-round full-frame mirrorless camera with dual card slots and excellent low-light performance.',
    specs: [
      ['Sensor', '24.5 MP full-frame BSI CMOS'],
      ['Video', '4K 60p'],
      ['Stabilisation', '5-axis in-body'],
      ['Mount', 'Nikon Z'],
      ['Media', 'CFexpress Type B + SD UHS-II'],
    ],
  },
  {
    slug: 'fujifilm-x-t4',
    sku: 'CAM-004',
    name: 'Fujifilm X-T4 Body',
    brand: 'Fujifilm',
    model: 'X-T4',
    category: 'cameras',
    dailyRate: '49.00',
    deposit: '800.00',
    quantity: 2,
    summary:
      'Compact APS-C camera with classic dials, in-body stabilisation and a fully articulating screen.',
    specs: [
      ['Sensor', '26.1 MP APS-C X-Trans CMOS 4'],
      ['Video', '4K 60p, 10-bit internal'],
      ['Stabilisation', '5-axis in-body'],
      ['Mount', 'Fujifilm X'],
      ['Screen', 'Vari-angle touchscreen'],
    ],
  },
  {
    slug: 'blackmagic-pocket-6k',
    sku: 'CAM-005',
    name: 'Blackmagic Pocket Cinema Camera 6K',
    brand: 'Blackmagic Design',
    model: 'Pocket Cinema Camera 6K',
    category: 'cameras',
    dailyRate: '75.00',
    deposit: '1200.00',
    quantity: 2,
    summary:
      'Compact cinema camera recording Blackmagic RAW for indie films, music videos and commercials.',
    specs: [
      ['Sensor', 'Super 35, 6K'],
      ['Recording', 'Blackmagic RAW, Apple ProRes'],
      ['Mount', 'Canon EF'],
      ['Dynamic range', '13 stops'],
      ['Media', 'CFast 2.0, SD UHS-II, USB-C SSD'],
    ],
  },

  // ── Lenses ──────────────────────────────────────────────────────────────
  {
    slug: 'canon-rf-24-70-f2-8',
    sku: 'LEN-001',
    name: 'Canon RF 24-70mm f/2.8L IS USM',
    brand: 'Canon',
    model: 'RF 24-70mm f/2.8L IS USM',
    category: 'lenses',
    dailyRate: '39.00',
    deposit: '800.00',
    quantity: 3,
    summary:
      'Standard professional zoom with constant f/2.8 aperture and optical stabilisation.',
    specs: [
      ['Mount', 'Canon RF'],
      ['Focal length', '24-70 mm'],
      ['Maximum aperture', 'f/2.8'],
      ['Stabilisation', 'Optical IS'],
      ['Filter size', '82 mm'],
    ],
  },
  {
    slug: 'sony-fe-70-200-gm-ii',
    sku: 'LEN-002',
    name: 'Sony FE 70-200mm F2.8 GM OSS II',
    brand: 'Sony',
    model: 'SEL70200GM2',
    category: 'lenses',
    dailyRate: '49.00',
    deposit: '1000.00',
    quantity: 2,
    summary:
      'Lightweight fast telephoto zoom for sports, events and portraits.',
    specs: [
      ['Mount', 'Sony E'],
      ['Focal length', '70-200 mm'],
      ['Maximum aperture', 'f/2.8'],
      ['Stabilisation', 'Optical SteadyShot'],
      ['Filter size', '77 mm'],
    ],
  },
  {
    slug: 'sony-fe-16-35-gm',
    sku: 'LEN-003',
    name: 'Sony FE 16-35mm F2.8 GM',
    brand: 'Sony',
    model: 'SEL1635GM',
    category: 'lenses',
    dailyRate: '35.00',
    deposit: '700.00',
    quantity: 2,
    summary: 'Wide-angle zoom for architecture, interiors and landscapes.',
    specs: [
      ['Mount', 'Sony E'],
      ['Focal length', '16-35 mm'],
      ['Maximum aperture', 'f/2.8'],
      ['Filter size', '82 mm'],
      ['Weather sealing', 'Dust and moisture resistant'],
    ],
  },
  {
    slug: 'sigma-35mm-f1-4-dg-dn-art',
    sku: 'LEN-004',
    name: 'Sigma 35mm F1.4 DG DN Art (Sony E)',
    brand: 'Sigma',
    model: '35mm F1.4 DG DN | Art',
    category: 'lenses',
    dailyRate: '22.00',
    deposit: '400.00',
    quantity: 3,
    summary: 'Sharp, fast prime lens for portraits, street and low-light work.',
    specs: [
      ['Mount', 'Sony E'],
      ['Focal length', '35 mm'],
      ['Maximum aperture', 'f/1.4'],
      ['Aperture blades', '11'],
      ['Filter size', '67 mm'],
    ],
  },
  {
    slug: 'canon-rf-100-500',
    sku: 'LEN-005',
    name: 'Canon RF 100-500mm f/4.5-7.1L IS USM',
    brand: 'Canon',
    model: 'RF 100-500mm f/4.5-7.1L IS USM',
    category: 'lenses',
    dailyRate: '55.00',
    deposit: '1200.00',
    quantity: 1,
    summary:
      'Super-telephoto zoom for wildlife, motorsport and aviation photography.',
    specs: [
      ['Mount', 'Canon RF'],
      ['Focal length', '100-500 mm'],
      ['Maximum aperture', 'f/4.5-7.1'],
      ['Stabilisation', 'Optical IS'],
      ['Filter size', '77 mm'],
    ],
  },

  // ── Lighting ────────────────────────────────────────────────────────────
  {
    slug: 'aputure-ls-600d-pro',
    sku: 'LGT-001',
    name: 'Aputure LS 600d Pro LED',
    brand: 'Aputure',
    model: 'LS 600d Pro',
    category: 'lighting',
    dailyRate: '59.00',
    deposit: '800.00',
    quantity: 2,
    summary:
      'Powerful daylight LED for film sets and large interiors. Includes reflector, control box and weather-resistant cable set.',
    specs: [
      ['Colour temperature', '5600 K daylight'],
      ['Mount', 'Bowens'],
      ['Control', 'App, DMX, on-board dimming'],
      ['Power', 'Mains or V-mount batteries'],
      ['Weather resistance', 'IP54-rated head'],
    ],
  },
  {
    slug: 'aputure-amaran-200d',
    sku: 'LGT-002',
    name: 'Aputure Amaran 200d LED',
    brand: 'Aputure',
    model: 'Amaran 200d',
    category: 'lighting',
    dailyRate: '25.00',
    deposit: '250.00',
    quantity: 4,
    summary:
      'Compact daylight LED for interviews, product shots and small studios.',
    specs: [
      ['Colour temperature', '5600 K daylight'],
      ['Mount', 'Bowens'],
      ['Control', 'App control via Bluetooth'],
      ['Dimming', '0-100 %'],
      ['Included', 'Reflector and power supply'],
    ],
  },
  {
    slug: 'godox-ad600-pro',
    sku: 'LGT-003',
    name: 'Godox AD600 Pro Battery Flash',
    brand: 'Godox',
    model: 'AD600 Pro',
    category: 'lighting',
    dailyRate: '35.00',
    deposit: '400.00',
    quantity: 3,
    summary:
      'Battery-powered 600 Ws strobe for location portraits and outdoor shoots.',
    specs: [
      ['Power', '600 Ws'],
      ['Battery', 'Lithium, about 360 full-power flashes'],
      ['Sync', 'TTL and high-speed sync'],
      ['Wireless', 'Godox 2.4 GHz X system'],
      ['Mount', 'Godox mount, Bowens adapter included'],
    ],
  },
  {
    slug: 'godox-sl60w',
    sku: 'LGT-004',
    name: 'Godox SL60W LED Video Light',
    brand: 'Godox',
    model: 'SL60W',
    category: 'lighting',
    dailyRate: '15.00',
    deposit: '120.00',
    quantity: 5,
    summary:
      'Budget-friendly continuous LED for vlogging, small product photography and video calls.',
    specs: [
      ['Colour temperature', '5600 K daylight'],
      ['Mount', 'Bowens'],
      ['Control', 'Remote control and on-board dial'],
      ['Cooling', 'Fan-cooled'],
      ['Included', 'Reflector'],
    ],
  },

  // ── Audio ───────────────────────────────────────────────────────────────
  {
    slug: 'rode-wireless-go-ii',
    sku: 'AUD-001',
    name: 'RØDE Wireless GO II Dual Kit',
    brand: 'RØDE',
    model: 'Wireless GO II',
    category: 'audio',
    dailyRate: '19.00',
    deposit: '200.00',
    quantity: 6,
    summary:
      'Compact two-person wireless microphone system for interviews and vlogs.',
    specs: [
      ['Channels', '2 transmitters, 1 receiver'],
      ['Range', 'Up to about 200 m line of sight'],
      ['Recording', 'On-board recording in each transmitter'],
      ['Outputs', '3.5 mm TRS and USB-C'],
      ['Battery', 'About 7 hours'],
    ],
  },
  {
    slug: 'sennheiser-mke-600',
    sku: 'AUD-002',
    name: 'Sennheiser MKE 600 Shotgun Microphone',
    brand: 'Sennheiser',
    model: 'MKE 600',
    category: 'audio',
    dailyRate: '15.00',
    deposit: '150.00',
    quantity: 4,
    summary:
      'Directional shotgun microphone for on-camera or boom use. Supplied with windshield and shock mount.',
    specs: [
      ['Pick-up pattern', 'Super-cardioid / lobar'],
      ['Power', 'Phantom power or AA battery'],
      ['Connector', 'XLR-3'],
      ['Low-cut filter', 'Switchable'],
      ['Included', 'Foam windshield, shock mount'],
    ],
  },
  {
    slug: 'zoom-h6-recorder',
    sku: 'AUD-003',
    name: 'Zoom H6 Portable Recorder',
    brand: 'Zoom',
    model: 'H6',
    category: 'audio',
    dailyRate: '18.00',
    deposit: '200.00',
    quantity: 3,
    summary:
      'Six-track field recorder with interchangeable microphone capsules for film sound and podcasts.',
    specs: [
      ['Tracks', 'Up to 6 simultaneous'],
      ['Inputs', '4 XLR/TRS combo + capsule'],
      ['Recording', 'Up to 24-bit / 96 kHz WAV'],
      ['Media', 'SD card'],
      ['Power', '4 × AA or USB'],
    ],
  },
  {
    slug: 'jbl-eon715',
    sku: 'AUD-004',
    name: 'JBL EON715 Powered PA Speaker',
    brand: 'JBL',
    model: 'EON715',
    category: 'audio',
    dailyRate: '45.00',
    deposit: '400.00',
    quantity: 4,
    summary:
      '15-inch powered loudspeaker for parties, presentations and live music. Price per speaker.',
    specs: [
      ['Woofer', '15 inch'],
      ['Amplifier', 'Class D, 1300 W peak'],
      ['Mixer', 'Built-in, with Bluetooth audio'],
      ['Mounting', 'Pole mount socket'],
      ['Weight', 'About 17 kg'],
    ],
  },
  {
    slug: 'shure-sm58',
    sku: 'AUD-005',
    name: 'Shure SM58 Vocal Microphone',
    brand: 'Shure',
    model: 'SM58',
    category: 'audio',
    dailyRate: '8.00',
    deposit: '60.00',
    quantity: 8,
    summary:
      'The classic dynamic vocal microphone for speeches, bands and karaoke. Includes clip and XLR cable.',
    specs: [
      ['Type', 'Dynamic'],
      ['Pick-up pattern', 'Cardioid'],
      ['Connector', 'XLR-3'],
      ['Frequency response', '50 Hz - 15 kHz'],
      ['Included', 'Clip, 5 m XLR cable'],
    ],
  },

  // ── Drones ──────────────────────────────────────────────────────────────
  {
    slug: 'dji-mini-4-pro',
    sku: 'DRN-001',
    name: 'DJI Mini 4 Pro Fly More Combo',
    brand: 'DJI',
    model: 'Mini 4 Pro',
    category: 'drones',
    dailyRate: '45.00',
    deposit: '600.00',
    quantity: 3,
    summary:
      'Sub-250 g camera drone with obstacle sensing, ideal for travel and real-estate photography.',
    specs: [
      ['Take-off weight', 'Under 249 g'],
      ['Camera', '1/1.3-inch CMOS, 48 MP'],
      ['Video', '4K 60p HDR, vertical shooting'],
      ['Obstacle sensing', 'Omnidirectional'],
      ['Included', '3 batteries, RC 2 controller'],
    ],
  },
  {
    slug: 'dji-air-3',
    sku: 'DRN-002',
    name: 'DJI Air 3 Fly More Combo',
    brand: 'DJI',
    model: 'Air 3',
    category: 'drones',
    dailyRate: '65.00',
    deposit: '900.00',
    quantity: 2,
    summary:
      'Dual-camera drone with wide and 3× medium telephoto lenses for creative aerial video.',
    specs: [
      ['Cameras', 'Wide + 3× medium tele, 1/1.3-inch'],
      ['Video', '4K 60p HDR'],
      ['Flight time', 'Up to 46 minutes'],
      ['Obstacle sensing', 'Omnidirectional'],
      ['Included', '3 batteries, charging hub'],
    ],
  },
  {
    slug: 'dji-mavic-3-classic',
    sku: 'DRN-003',
    name: 'DJI Mavic 3 Classic',
    brand: 'DJI',
    model: 'Mavic 3 Classic',
    category: 'drones',
    dailyRate: '95.00',
    deposit: '1500.00',
    quantity: 1,
    summary:
      'Professional aerial camera with a Four Thirds sensor for cinematic footage and high-end stills.',
    specs: [
      ['Camera', '4/3 CMOS Hasselblad, 20 MP'],
      ['Video', '5.1K 50p, 4K 120p'],
      ['Flight time', 'Up to 46 minutes'],
      ['Colour', '10-bit D-Log'],
      ['Included', '3 batteries, controller'],
    ],
  },
  {
    slug: 'dji-avata-2',
    sku: 'DRN-004',
    name: 'DJI Avata 2 FPV Combo',
    brand: 'DJI',
    model: 'Avata 2',
    category: 'drones',
    dailyRate: '55.00',
    deposit: '700.00',
    quantity: 2,
    summary:
      'Immersive first-person-view drone with goggles and motion controller for dynamic fly-through shots.',
    specs: [
      ['Camera', '1/1.3-inch, 155° field of view'],
      ['Video', '4K 60p'],
      ['Protection', 'Integrated propeller guards'],
      ['Included', 'Goggles 3, RC Motion 3'],
      ['Flight time', 'Up to about 23 minutes'],
    ],
  },

  // ── Power tools ─────────────────────────────────────────────────────────
  {
    slug: 'makita-dhp486-combi-drill',
    sku: 'TLS-001',
    name: 'Makita DHP486 18V Combi Drill',
    brand: 'Makita',
    model: 'DHP486',
    category: 'power-tools',
    dailyRate: '18.00',
    deposit: '100.00',
    quantity: 6,
    summary:
      'Powerful cordless hammer drill for drilling into masonry, wood and metal. Includes two batteries and charger.',
    specs: [
      ['Voltage', '18 V LXT'],
      ['Max torque', '130 Nm'],
      ['Chuck', '13 mm keyless'],
      ['Modes', 'Drill, hammer drill, screwdriver'],
      ['Included', '2 × 5.0 Ah batteries, charger, case'],
    ],
  },
  {
    slug: 'bosch-gbh-2-28-f',
    sku: 'TLS-002',
    name: 'Bosch GBH 2-28 F SDS-plus Rotary Hammer',
    brand: 'Bosch',
    model: 'GBH 2-28 F',
    category: 'power-tools',
    dailyRate: '25.00',
    deposit: '150.00',
    quantity: 4,
    summary:
      'Mains-powered rotary hammer for heavy drilling and light chiselling in concrete.',
    specs: [
      ['Power input', '880 W'],
      ['Impact energy', '3.2 J'],
      ['Chuck', 'SDS-plus, quick-change'],
      ['Modes', 'Drill, hammer drill, chisel'],
      ['Drilling in concrete', 'Up to 28 mm'],
    ],
  },
  {
    slug: 'dewalt-dcs570-circular-saw',
    sku: 'TLS-003',
    name: 'DeWalt DCS570 18V Circular Saw',
    brand: 'DeWalt',
    model: 'DCS570',
    category: 'power-tools',
    dailyRate: '22.00',
    deposit: '150.00',
    quantity: 3,
    summary:
      'Cordless 184 mm circular saw for cutting timber and sheet materials on site.',
    specs: [
      ['Voltage', '18 V XR'],
      ['Blade diameter', '184 mm'],
      ['Max cut depth', '64 mm at 90°'],
      ['Motor', 'Brushless'],
      ['Included', '2 batteries, charger, blade'],
    ],
  },
  {
    slug: 'makita-dga504-angle-grinder',
    sku: 'TLS-004',
    name: 'Makita DGA504 18V Angle Grinder',
    brand: 'Makita',
    model: 'DGA504',
    category: 'power-tools',
    dailyRate: '16.00',
    deposit: '100.00',
    quantity: 4,
    summary:
      'Cordless 125 mm angle grinder for cutting and grinding metal, tiles and stone.',
    specs: [
      ['Voltage', '18 V LXT'],
      ['Disc diameter', '125 mm'],
      ['Motor', 'Brushless'],
      ['Safety', 'Electric brake, anti-restart'],
      ['Included', '2 batteries, charger, guard'],
    ],
  },
  {
    slug: 'festool-ets-ec-150',
    sku: 'TLS-005',
    name: 'Festool ETS EC 150/5 Random Orbital Sander',
    brand: 'Festool',
    model: 'ETS EC 150/5',
    category: 'power-tools',
    dailyRate: '24.00',
    deposit: '200.00',
    quantity: 2,
    summary:
      'Low-vibration brushless sander for fine finishing of wood, paint and filler.',
    specs: [
      ['Pad diameter', '150 mm'],
      ['Stroke', '5 mm'],
      ['Power input', '400 W'],
      ['Dust extraction', 'Connects to extractor'],
      ['Included', 'Assorted abrasives'],
    ],
  },
  {
    slug: 'bosch-gll-3-80-line-laser',
    sku: 'TLS-006',
    name: 'Bosch GLL 3-80 Line Laser',
    brand: 'Bosch',
    model: 'GLL 3-80',
    category: 'power-tools',
    dailyRate: '20.00',
    deposit: '200.00',
    quantity: 2,
    summary:
      '360° three-plane line laser for levelling, tiling, kitchens and drywall installation.',
    specs: [
      ['Laser planes', '3 × 360°'],
      ['Accuracy', '± 0.2 mm/m'],
      ['Working range', 'Up to 30 m (80 m with receiver)'],
      ['Self-levelling', 'Yes'],
      ['Included', 'Tripod adapter, case'],
    ],
  },

  // ── Ladders & access ────────────────────────────────────────────────────
  {
    slug: 'little-giant-velocity-17',
    sku: 'ACC-001',
    name: 'Little Giant Velocity M17 Multi-Position Ladder',
    brand: 'Little Giant',
    model: 'Velocity M17',
    category: 'ladders-access',
    dailyRate: '22.00',
    deposit: '150.00',
    quantity: 2,
    summary:
      'Adjustable ladder that works as A-frame, extension, staircase or 90° wall ladder.',
    specs: [
      ['Configurations', 'A-frame, extension, staircase, wall'],
      ['Max extension height', 'About 4.6 m'],
      ['Load rating', '136 kg'],
      ['Material', 'Aluminium'],
      ['Weight', 'About 15 kg'],
    ],
  },
  {
    slug: 'zarges-skymaster-8-step',
    sku: 'ACC-002',
    name: 'Zarges Skymaster 8-Step Stepladder',
    brand: 'Zarges',
    model: 'Skymaster',
    category: 'ladders-access',
    dailyRate: '14.00',
    deposit: '80.00',
    quantity: 3,
    summary:
      'Sturdy professional stepladder with deep steps for interior and maintenance work.',
    specs: [
      ['Steps', '8, double-sided access'],
      ['Working height', 'About 3.8 m'],
      ['Material', 'Aluminium'],
      ['Load rating', '150 kg'],
      ['Standard', 'EN 131 professional'],
    ],
  },
  {
    slug: 'telesteps-telescopic-ladder-3-8',
    sku: 'ACC-003',
    name: 'Telesteps Telescopic Ladder 3.8 m',
    brand: 'Telesteps',
    model: 'Classic 3.8 m',
    category: 'ladders-access',
    dailyRate: '12.00',
    deposit: '80.00',
    quantity: 3,
    summary:
      'Compact telescopic ladder that fits in a car boot and extends in 30 cm steps.',
    specs: [
      ['Max length', '3.8 m'],
      ['Closed length', 'About 0.9 m'],
      ['Load rating', '150 kg'],
      ['Material', 'Aluminium'],
      ['Standard', 'EN 131'],
    ],
  },
  {
    slug: 'aluminium-scaffold-tower-6m',
    sku: 'ACC-004',
    name: 'Aluminium Scaffold Tower, 6 m Working Height',
    brand: 'Altrex',
    model: 'Mobile access tower',
    category: 'ladders-access',
    dailyRate: '35.00',
    deposit: '300.00',
    quantity: 2,
    summary:
      'Mobile aluminium access tower for painting, façade and ceiling work. Assembly instructions included.',
    specs: [
      ['Working height', 'Up to 6 m'],
      ['Platform', '1.85 × 0.75 m'],
      ['Castors', 'Lockable, with stabilisers'],
      ['Max platform load', '200 kg'],
      ['Standard', 'EN 1004'],
    ],
  },

  // ── Garden ──────────────────────────────────────────────────────────────
  {
    slug: 'karcher-k5-pressure-washer',
    sku: 'GRD-001',
    name: 'Kärcher K 5 Pressure Washer',
    brand: 'Kärcher',
    model: 'K 5',
    category: 'garden',
    dailyRate: '25.00',
    deposit: '150.00',
    quantity: 3,
    summary:
      'Pressure washer for patios, vehicles, fences and garden furniture.',
    specs: [
      ['Max pressure', '145 bar'],
      ['Flow rate', 'About 500 l/h'],
      ['Motor', 'Water-cooled'],
      ['Included', 'Dirt blaster lance, hose'],
      ['Power', '230 V mains'],
    ],
  },
  {
    slug: 'stihl-ms-251-chainsaw',
    sku: 'GRD-002',
    name: 'STIHL MS 251 Petrol Chainsaw',
    brand: 'STIHL',
    model: 'MS 251',
    category: 'garden',
    dailyRate: '35.00',
    deposit: '250.00',
    quantity: 2,
    summary:
      'Petrol chainsaw for felling small trees, cutting firewood and storm clean-up. Protective gear available on request.',
    specs: [
      ['Engine', '45.6 cm³, 2-stroke'],
      ['Power', '2.2 kW'],
      ['Guide bar', '40 cm'],
      ['Weight', 'About 4.8 kg (without bar and chain)'],
      ['Fuel', '2-stroke mix (supplied full)'],
    ],
  },
  {
    slug: 'stihl-hsa-66-hedge-trimmer',
    sku: 'GRD-003',
    name: 'STIHL HSA 66 Cordless Hedge Trimmer',
    brand: 'STIHL',
    model: 'HSA 66',
    category: 'garden',
    dailyRate: '18.00',
    deposit: '120.00',
    quantity: 3,
    summary:
      'Quiet battery hedge trimmer for regular hedge maintenance in residential areas.',
    specs: [
      ['Voltage', '36 V AP system'],
      ['Cutting length', '50 cm'],
      ['Tooth spacing', '30 mm'],
      ['Weight', 'About 3.1 kg (without battery)'],
      ['Included', 'Battery and charger'],
    ],
  },
  {
    slug: 'honda-hrx476-lawn-mower',
    sku: 'GRD-004',
    name: 'Honda HRX 476 Self-Propelled Lawn Mower',
    brand: 'Honda',
    model: 'HRX 476',
    category: 'garden',
    dailyRate: '29.00',
    deposit: '200.00',
    quantity: 2,
    summary:
      'Self-propelled petrol mower for medium to large lawns, with mulching and collection.',
    specs: [
      ['Cutting width', '47 cm'],
      ['Engine', 'Honda 4-stroke petrol'],
      ['Drive', 'Variable-speed self-propelled'],
      ['Modes', 'Collect and mulch'],
      ['Grass bag', 'About 70 l'],
    ],
  },
  {
    slug: 'stihl-fs-131-brushcutter',
    sku: 'GRD-005',
    name: 'STIHL FS 131 Brushcutter',
    brand: 'STIHL',
    model: 'FS 131',
    category: 'garden',
    dailyRate: '28.00',
    deposit: '200.00',
    quantity: 2,
    summary:
      'Powerful petrol brushcutter for long grass, brambles and overgrown plots. Supplied with harness.',
    specs: [
      ['Engine', '36.3 cm³ 4-MIX'],
      ['Power', '1.4 kW'],
      ['Cutting tools', 'Mowing head and grass blade'],
      ['Handle', 'Bike handle'],
      ['Included', 'Full harness'],
    ],
  },

  // ── Camping & outdoor ───────────────────────────────────────────────────
  {
    slug: 'msr-hubba-hubba-2',
    sku: 'CMP-001',
    name: 'MSR Hubba Hubba 2-Person Tent',
    brand: 'MSR',
    model: 'Hubba Hubba 2',
    category: 'camping',
    dailyRate: '15.00',
    deposit: '120.00',
    quantity: 4,
    summary:
      'Lightweight freestanding backpacking tent with two doors and two vestibules.',
    specs: [
      ['Capacity', '2 people'],
      ['Seasons', '3-season'],
      ['Packed weight', 'About 1.7 kg'],
      ['Doors', '2, with vestibules'],
      ['Pitch', 'Freestanding'],
    ],
  },
  {
    slug: 'coleman-octagon-8-tent',
    sku: 'CMP-002',
    name: 'Coleman Octagon 8-Person Tent',
    brand: 'Coleman',
    model: 'Octagon 8',
    category: 'camping',
    dailyRate: '25.00',
    deposit: '150.00',
    quantity: 2,
    summary:
      'Spacious family and festival tent with full standing height and a 360° view.',
    specs: [
      ['Capacity', 'Up to 8 people'],
      ['Standing height', 'About 2.2 m'],
      ['Floor', 'Sewn-in groundsheet'],
      ['Water resistance', '3000 mm hydrostatic head'],
      ['Packed weight', 'About 13 kg'],
    ],
  },
  {
    slug: 'jetboil-flash-cooking-system',
    sku: 'CMP-003',
    name: 'Jetboil Flash Cooking System',
    brand: 'Jetboil',
    model: 'Flash',
    category: 'camping',
    dailyRate: '8.00',
    deposit: '50.00',
    quantity: 5,
    summary:
      'Fast-boiling compact stove for hiking and camping. Gas canister not included.',
    specs: [
      ['Capacity', '1 litre'],
      ['Boil time', 'About 100 seconds for 0.5 l'],
      ['Ignition', 'Push-button'],
      ['Weight', 'About 370 g'],
      ['Fuel', 'Isobutane-propane canister'],
    ],
  },
  {
    slug: 'dometic-cfx3-45-cool-box',
    sku: 'CMP-004',
    name: 'Dometic CFX3 45 Powered Cool Box',
    brand: 'Dometic',
    model: 'CFX3 45',
    category: 'camping',
    dailyRate: '22.00',
    deposit: '250.00',
    quantity: 3,
    summary:
      'Compressor cool box that refrigerates or freezes from a car socket or mains power.',
    specs: [
      ['Capacity', '46 litres'],
      ['Temperature range', '+10 °C to -22 °C'],
      ['Power', '12/24 V DC and 100-240 V AC'],
      ['Control', 'App and on-board display'],
      ['Weight', 'About 18 kg'],
    ],
  },
  {
    slug: 'goal-zero-yeti-500x',
    sku: 'CMP-005',
    name: 'Goal Zero Yeti 500X Portable Power Station',
    brand: 'Goal Zero',
    model: 'Yeti 500X',
    category: 'camping',
    dailyRate: '30.00',
    deposit: '300.00',
    quantity: 2,
    summary:
      'Silent battery power station for camping, outdoor shoots and markets.',
    specs: [
      ['Capacity', '505 Wh'],
      ['AC output', '300 W pure sine wave'],
      ['Outputs', 'AC, USB-A, USB-C PD, 12 V'],
      ['Charging', 'Mains, car or solar panel'],
      ['Weight', 'About 5.8 kg'],
    ],
  },

  // ── Events & projection ─────────────────────────────────────────────────
  {
    slug: 'epson-eb-l630u-projector',
    sku: 'EVT-001',
    name: 'Epson EB-L630U Laser Projector',
    brand: 'Epson',
    model: 'EB-L630U',
    category: 'events',
    dailyRate: '89.00',
    deposit: '1000.00',
    quantity: 2,
    summary:
      'Bright WUXGA laser projector for conferences, weddings and large meeting rooms.',
    specs: [
      ['Brightness', '6200 lumens'],
      ['Resolution', 'WUXGA 1920 × 1200'],
      ['Light source', 'Laser'],
      ['Inputs', 'HDMI, HDBaseT'],
      ['Included', 'Remote, HDMI cable 10 m'],
    ],
  },
  {
    slug: 'celexon-tripod-screen-244',
    sku: 'EVT-002',
    name: 'Celexon Tripod Projection Screen 244 × 183 cm',
    brand: 'Celexon',
    model: 'Tripod Economy',
    category: 'events',
    dailyRate: '18.00',
    deposit: '100.00',
    quantity: 3,
    summary:
      'Portable tripod screen that sets up in minutes for presentations and outdoor cinema.',
    specs: [
      ['Image size', '244 × 183 cm'],
      ['Format', '4:3'],
      ['Surface', 'Matte white'],
      ['Stand', 'Integrated tripod'],
      ['Packed length', 'About 2.6 m'],
    ],
  },
  {
    slug: 'pop-up-gazebo-3x3',
    sku: 'EVT-003',
    name: 'Heavy-Duty Pop-Up Gazebo 3 × 3 m',
    model: 'Pop-up gazebo 3 × 3',
    category: 'events',
    dailyRate: '35.00',
    deposit: '150.00',
    quantity: 4,
    summary:
      'Quick-erect aluminium gazebo for markets, garden parties and sports events. Includes weights and sidewalls.',
    specs: [
      ['Size', '3 × 3 m'],
      ['Frame', 'Aluminium'],
      ['Canopy', 'Water-resistant polyester'],
      ['Included', '4 sidewalls, leg weights'],
      ['Setup', 'About 10 minutes, 2 people'],
    ],
  },
  {
    slug: 'chauvet-slimpar-56-set',
    sku: 'EVT-004',
    name: 'Chauvet SlimPAR 56 LED Light Set (4 pcs)',
    brand: 'Chauvet DJ',
    model: 'SlimPAR 56',
    category: 'events',
    dailyRate: '40.00',
    deposit: '250.00',
    quantity: 2,
    summary:
      'Set of four RGB LED PAR lights for stage, DJ and venue uplighting. Includes stands and DMX controller.',
    specs: [
      ['Fixtures', '4 × SlimPAR 56'],
      ['Colours', 'RGB mixing'],
      ['Control', 'DMX, sound-active, auto'],
      ['Power', 'Mains, power linking'],
      ['Included', '2 T-bar stands, DMX controller'],
    ],
  },
];
