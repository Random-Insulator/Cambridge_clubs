// ═══════════════════════════════════════════════════════════════════════════
//  CCWS CENTRAL CLUB CATALOG (Standardized, White-Label, Graphic Modules &
//  10 Curated Stock-Imaged Activities Per Club)
// ═══════════════════════════════════════════════════════════════════════════

(function (global) {
  const CATALOG = {
    teded: {
      clubId: 'teded',
      aliases: ['teded', 'ted-ed'],
      name: 'TED-Ed',
      shortName: 'TedEd',
      displayHtml: 'Ted<em>Ed.</em>',
      accent: '#e8504a',
      accentInk: '#ffffff',
      route: 'teded/teded.html',
      studentParam: 'TedEd Club',
      hero: {
        description:
          'Student-led speaker incubator exploring big ideas, persuasive narrative structure, and live keynote delivery.',
        image: 'images/stock/teded_stock.jpg',
        fallbackImage: 'images/teded.jpg'
      },
      happeningsTitle: 'What Happens Inside TED-Ed',
      happenings: [
        { diagram: 'bulb', label: '01 · Core Question', title: 'Idea Mining', note: 'Curate bold topics' },
        { diagram: 'arc', label: '02 · Narrative Shape', title: 'Script Architecture', note: 'Hook to closing line' },
        { diagram: 'waveform', label: '03 · Vocal Craft', title: 'Pacing & Pause', note: 'Breath, projection, tone' },
        { diagram: 'stage', label: '04 · Live Spotlight', title: 'Keynote Showcase', note: 'Six-minute talks live' }
      ],
      reasonsNote: 'Your launchpad for ideas worth spreading',
      reasons: [
        {
          icon: 'mic',
          title: 'Future Public Speakers',
          desc: 'Turn stage nerves into command through deliberate vocal pacing, opening hooks, and auditorium poise.'
        },
        {
          icon: 'spark',
          title: 'Original Thinkers',
          desc: 'Give clear narrative form to unexpected questions across science, culture, and everyday school life.'
        },
        {
          icon: 'search',
          title: 'Research Storytellers',
          desc: 'Verify claims beyond shallow headlines and translate complex studies into human stories.'
        },
        {
          icon: 'globe',
          title: 'Student Advocates',
          desc: 'Use constructive rhetoric to spark campus dialogue around ideas that matter locally and globally.'
        }
      ],
      details: {
        mentorName: 'Ms. Shipika',
        mentorRole: 'Department of English & Oratory',
        grades: 'Grades VIII – X',
        venue: 'Auditorium / Conference Hall',
        days: 'Every Monday & Tuesday',
        timing: '2:00 – 2:50 PM',
        format: '50-minute studio sessions'
      },
      activities: [
        {
          title: 'The 90-Second Idea Hook Studio',
          tag: 'TALK LAB',
          date: '2026-01-12',
          focus: 'Opening Structure & Curiosity Loops',
          desc: 'Speakers strip away clichés and test three contrasting opening hooks—a provocative question, a tactile prop reveal, and a true 30-second scene—learning how an audience decides to lean in during the first minute.',
          img: 'images/stock/teded_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Slide Visual Minimalism Clinic',
          tag: 'DESIGN',
          date: '2026-01-19',
          focus: 'Single-Focal Slide Composition',
          desc: 'Removing bullet-point walls completely. Students rebuild dense decks into stark full-bleed photographs and three-word visual anchors timed precisely to vocal transitions.',
          img: 'images/teded.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Throughlines & Claim Evidence Audit',
          tag: 'RESEARCH',
          date: '2026-01-27',
          focus: 'Source Verification & Fact Checking',
          desc: 'Pairing every bold claim with primary papers, historical archives, or measurable observations. Peers challenge weak statistics until every talk stands on rock-solid reasoning.',
          img: 'images/stock/teded_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Parliamentary Motion Sparring',
          tag: 'DEBATE',
          date: '2026-02-03',
          focus: 'Structured Rebuttal & Signposting',
          desc: 'Fast-paced 3v3 impromptu rounds across technology ethics, urban ecology, and AI literacy. Emphasizes crisp signposting, calm cross-examination, and concise summary speeches.',
          img: 'images/debate.png',
          imgPos: 'center center'
        },
        {
          title: 'Mastery of Strategic Stage Silence',
          tag: 'VOICE',
          date: '2026-02-10',
          focus: 'Tempo, Breath Support & Pauses',
          desc: 'Practicing diaphragmatic projection and counting two full silent beats after critical lines so weighty ideas have room to land across a full auditorium without rushing.',
          img: 'images/stock/theatre_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Storyboarding Abstract Science',
          tag: 'SCRIPTING',
          date: '2026-02-17',
          focus: 'Analogy & Metaphor Craft',
          desc: 'Translating technical concepts like quantum tunneling, algorithmic bias, or glacier melt into everyday tactile metaphors anyone in Grades V–XII immediately grasps.',
          img: 'images/stock/science_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Peer Pitch Roundtable Review',
          tag: 'FEEDBACK',
          date: '2026-02-24',
          focus: 'Structured Critique Circles',
          desc: 'Rotating feedback stations focusing separately on clarity of throughline, emotional honesty, and ending resonance before speakers lock their final 600-word manuscript.',
          img: 'images/stock/literary_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Body Language & Blocking Workshop',
          tag: 'STAGE',
          date: '2026-03-03',
          focus: 'Intentional Stage Movement',
          desc: 'Replacing nervous pacing with purposeful three-zone blocking across the red carpet spot—using physical stillness for emphasis and deliberate forward steps during turning points.',
          img: 'images/teded.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Off-Script Q&A Defence Session',
          tag: 'RHETORIC',
          date: '2026-03-10',
          focus: 'Impromptu Clarity Under Pressure',
          desc: 'Facing unexpected curveball questions straight after a talk. Speakers practice acknowledging nuance openly and pivoting cleanly back to their thesis.',
          img: 'images/stock/teded_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Annual Youth Keynote Symposium Dress Run',
          tag: 'SYMPOSIUM',
          date: '2026-03-18',
          focus: 'Full Production & Microphone Timing',
          desc: 'Complete technical cueing with handheld and lapel mics, confidence monitors, stage lighting fades, and strict 6-minute talk timers prior to live showcase.',
          img: 'images/stock/teded_stock.jpg',
          imgPos: 'center center'
        }
      ]
    },

    robotics: {
      clubId: 'robotics',
      aliases: ['robotics'],
      name: 'Robotics',
      shortName: 'Robotics',
      displayHtml: 'Robot<em>ics.</em>',
      accent: '#2563eb',
      accentInk: '#ffffff',
      route: 'robotics/robotics.html',
      studentParam: 'Robotics Club',
      hero: {
        description:
          'Hands-on hardware lab uniting microcontroller circuits, multi-sensor fusion, and autonomous code.',
        image: 'images/stock/robotics_stock.jpg',
        fallbackImage: 'images/robotics.jpg'
      },
      happeningsTitle: 'What Happens Inside Robotics',
      happenings: [
        { diagram: 'circuit', label: '01 · Hardware Bench', title: 'Circuit Wiring', note: 'Breadboards, drivers, power' },
        { diagram: 'waves', label: '02 · Environment Read', title: 'Sensor Fusion', note: 'Ultrasonic, IR, IMU loops' },
        { diagram: 'logic', label: '03 · Control Code', title: 'Autonomous Logic', note: 'C++ & Python state trees' },
        { diagram: 'track', label: '04 · Live Arena', title: 'Field Trials', note: 'Calibrated sprint runs' }
      ],
      reasonsNote: 'Where circuits meet autonomous code',
      reasons: [
        {
          icon: 'cpu',
          title: 'Future Engineers',
          desc: 'Reverse-engineer real mechanisms—understanding voltage regulation, gear ratios, and structural loads.'
        },
        {
          icon: 'wrench',
          title: 'Hardware Builders',
          desc: 'Move off the screen to wire breadboards, calibrate servo horns, and mount balanced rover chassis.'
        },
        {
          icon: 'code',
          title: 'Autonomous Coders',
          desc: 'Author fast C++ and Python feedback loops translating live sensor readings into smooth motion.'
        },
        {
          icon: 'trophy',
          title: 'Competition Squads',
          desc: 'Iterate hardware rapidly in timed school and inter-school robotics challenges.'
        }
      ],
      details: {
        mentorName: 'Ms. Manpreet',
        mentorRole: 'Robotics & STEM Coordinator',
        grades: 'Grades VIII – X',
        venue: 'Innovation Lab (Room 304)',
        days: 'Every Monday & Tuesday',
        timing: '2:00 – 2:50 PM',
        format: '50-minute build sprints'
      },
      activities: [
        {
          title: 'Breadboard Power Rails & H-Bridge Wiring',
          tag: 'HARDWARE',
          date: '2026-01-13',
          focus: 'Motor Drivers & Safe Current Paths',
          desc: 'Members map bidirectional L298N H-bridge polarity, isolate logic 5V vs battery rails cleanly, and verify dual DC gearmotor torque before writing a single line of firmware.',
          img: 'images/stock/robotics_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Ultrasonic Time-of-Flight Radar Sweep',
          tag: 'SENSORS',
          date: '2026-01-20',
          focus: 'Servo Panning & Echo Filtering',
          desc: 'Mounting HC-SR04 ping modules onto 180-degree micro-servos and applying rolling median filters so autonomous rovers detect narrow table legs without jitter.',
          img: 'images/robotics.jpg',
          imgPos: 'center center'
        },
        {
          title: 'PID Line-Follower Calibration Trials',
          tag: 'ALGORITHMS',
          date: '2026-01-28',
          focus: 'Proportional-Derivative Steering Tuning',
          desc: 'Benchmarking five-array reflectance IR bars on tight S-curves and hairpin intersections while graphing steering error to eliminate high-speed oscillation.',
          img: 'images/stock/robotics_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Inverse Kinematics Micro-Arm Control',
          tag: 'MECHANICS',
          date: '2026-02-04',
          focus: '4-DOF Servo Articulation',
          desc: 'Computing planar triangle trigonometry to move a 4-axis desktop gripper arm smoothly between pick-and-place coordinates without snapping.',
          img: 'images/robotics.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Smart Automated Toll & Barrier Gate Build',
          tag: 'PROTOTYPE',
          date: '2026-02-11',
          focus: 'State Machines & Status LEDs',
          desc: 'Building deterministic arrival -> clearance -> timeout gate controllers combining proximity triggers, crisp indicator beacons, and damped arm lowering.',
          img: 'images/stock/robotics_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Serial Telemetry & Live Python Plotter',
          tag: 'TELEMETRY',
          date: '2026-02-18',
          focus: 'USB Debugging & Data Graphs',
          desc: 'Streaming real-time sensor packets over baud telemetry into live Python charts to catch electrical noise and battery droop before showcase day.',
          img: 'images/stock/science_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Soldering & Custom Chassis Harnessing',
          tag: 'FABRICATION',
          date: '2026-02-25',
          focus: 'Clean Cable Management & Strains',
          desc: 'Crimping modular pin headers, heat-shrinking joints neatly, and anchoring battery harnesses so heavy vibrations never unplug critical signal wires.',
          img: 'images/stock/science_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Multi-Rover Obstacle Maze Sprint',
          tag: 'CHALLENGE',
          date: '2026-03-04',
          focus: 'Autonomous Path Recovery',
          desc: 'Dropping unmapped plywood corridors onto the lab floor; rovers must map clearances, back out of dead ends dynamically, and cross within 45 seconds.',
          img: 'images/stock/robotics_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Optical Encoder Odometry Lab',
          tag: 'NAVIGATION',
          date: '2026-03-11',
          focus: 'Dead-Reckoning & Slip Compensation',
          desc: 'Reading slotted wheel interrupt pulses so rovers execute accurate 90-degree turns and distance runs regardless of changing voltage.',
          img: 'images/Technocrates.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Autonomous Systems Expo Readiness',
          tag: 'SHOWCASE',
          date: '2026-03-19',
          focus: 'Reliability Testing & Live Demos',
          desc: 'Endurance stress testing every assembled rover over twenty consecutive showcase cycles alongside crisp technical poster cards explaining each architecture.',
          img: 'images/robotics.jpg',
          imgPos: 'center center'
        }
      ]
    },

    cookery: {
      clubId: 'cookery',
      aliases: ['cookery'],
      name: 'Cookery',
      shortName: 'Cookery',
      displayHtml: 'Cook<em>ery.</em>',
      accent: '#df4615',
      accentInk: '#ffffff',
      route: 'cookery/cookery.html',
      studentParam: 'Cookery Club',
      hero: {
        description:
          'Fireless gourmet lab mastering knife safety, balanced flavor matrices, nutrition, and deliberate ceramic plating.',
        image: 'images/stock/cookery_stock.jpg',
        fallbackImage: 'images/cookery.jpg'
      },
      happeningsTitle: 'What Happens Inside Cookery',
      happenings: [
        { diagram: 'knife', label: '01 · Mise en Place', title: 'Precision Prep', note: 'Uniform cuts, zero waste' },
        { diagram: 'flavor', label: '02 · Palate Chemistry', title: 'Flavor Balance', note: 'Acid, fat, heat, herb' },
        { diagram: 'bowl', label: '03 · Fireless Craft', title: 'Cold Creations', note: 'Emulsions, wraps, parfaits' },
        { diagram: 'plate', label: '04 · Gallery Finish', title: 'Artisan Plating', note: 'Height, space, contrast' }
      ],
      reasonsNote: 'Craft, flavor, and precision plating',
      reasons: [
        {
          icon: 'flame',
          title: 'Developing Chefs',
          desc: 'Build intuitive kitchen discipline through safe knife posture, clean stations, and structured workflows.'
        },
        {
          icon: 'layers',
          title: 'Flavor Explorers',
          desc: 'Understand how citrus acidity, whole spices, and crunchy textures elevate everyday produce.'
        },
        {
          icon: 'palette',
          title: 'Plating Artists',
          desc: 'Frame dishes intentionally with odd-number focal geometry, negative space, and crisp herb garnishes.'
        },
        {
          icon: 'leaf',
          title: 'Nutrition Advocates',
          desc: 'Build colorful seasonal plates balanced across protein, fiber, and slow carbohydrates.'
        }
      ],
      details: {
        mentorName: 'Ms. Chandrika',
        mentorRole: 'Culinary Arts & Nutrition Head',
        grades: 'Grades VIII – X',
        venue: 'Culinary Studio (Demo Kitchen)',
        days: 'Every Monday & Tuesday',
        timing: '2:00 – 2:50 PM',
        format: '50-minute kitchen lab'
      },
      activities: [
        {
          title: 'Brunoise & Ribbon Knife Precision',
          tag: 'TECHNIQUE',
          date: '2026-01-14',
          focus: 'Claw Grip & Uniform Vegetable Cuts',
          desc: 'Students practice pinch-grip control creating identical bell pepper brunoise cubes and paper-thin cucumber ribbons so raw bites cure evenly and crunch cleanly.',
          img: 'images/stock/cookery_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Vinaigrette Emulsion Science',
          tag: 'CHEMISTRY',
          date: '2026-01-21',
          focus: 'Oil, Acid & Natural Emulsifiers',
          desc: 'Whisking honey, Dijon mustard, roasted garlic, and lemon juice with cold-pressed olive oil while observing droplet suspension and glossy coating behavior.',
          img: 'images/cookery.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Mediterranean Mezze Grazing Boards',
          tag: 'FIRELESS',
          date: '2026-01-29',
          focus: 'Whipped Dips & Texture Layering',
          desc: 'Whipping silky roasted-pepper hummus, labneh spheres rolled in toasted sesame and sumac, crisp seeded crackers, and marinated olives onto marble platters.',
          img: 'images/stock/eco_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Botanical Mocktail & Shrub Infusions',
          tag: 'BEVERAGE',
          date: '2026-02-05',
          focus: 'Aromatic Muddling & Citrus Oleo',
          desc: 'Designing zero-proof sparkling spritzers using fresh ginger, muddled basil, hibiscus cold-brew concentrate, and candied peel garnishes.',
          img: 'images/stock/cookery_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Negative-Space Ceramic Plating Studio',
          tag: 'PLATING',
          date: '2026-02-12',
          focus: 'Height, Quenelles & Sauce Drops',
          desc: 'Testing diagonal spoon swooshes, ring-mold stacking, and microgreen tweezers placement on wide matte stoneware to frame modest portions dramatically.',
          img: 'images/stock/cookery_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Rice Paper Summer Roll Craft',
          tag: 'GLOBAL',
          date: '2026-02-19',
          focus: 'Translucent Rolling & Peanut Dip',
          desc: 'Balancing hydrated rice wrappers around crisp julienned mango, cabbage, mint, and paneer strips for bright cross-section presentation.',
          img: 'images/stock/eco_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Seasonal Fruit Tartlet & Mascarpone Lab',
          tag: 'PASTRY',
          date: '2026-02-26',
          focus: 'No-Bake Crusts & Clean Pipework',
          desc: 'Pressing toasted oat-almond bases chilled in miniature flutes and piping vanilla-cardamom mousse rosettes topped with sliced figs and berries.',
          img: 'images/cookery.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Zero-Waste Peel & Stem Broth Challenge',
          tag: 'SUSTAINABLE',
          date: '2026-03-05',
          focus: 'Full-Produce Utilization',
          desc: 'Transforming herb stems into bright green oils and citrus zests into finishing salts so end-of-lab compost bins stay nearly empty.',
          img: 'images/stock/eco_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Regional Spice Blending Workshop',
          tag: 'FLAVOR',
          date: '2026-03-12',
          focus: 'Mortar & Pestle Aromatics',
          desc: 'Grinding toasted coriander, fennel, black pepper, and dried mango powder to formulate custom chaat and sandwich finishing blends.',
          img: 'images/stock/cookery_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Blind Tasting & Mystery Basket Finale',
          tag: 'SHOWCASE',
          date: '2026-03-20',
          focus: '35-Minute Creative Canapé Sprint',
          desc: 'Pairs receive five surprise seasonal ingredients and plate two bite-sized tasting courses evaluated on flavor clarity, temperature contrast, and neatness.',
          img: 'images/cookery.jpg',
          imgPos: 'center center'
        }
      ]
    },

    theatre: {
      clubId: 'Theatre',
      aliases: ['theatre', 'drama'],
      name: 'Theatre',
      shortName: 'Theatre',
      displayHtml: 'Thea<em>tre.</em>',
      accent: '#d946b0',
      accentInk: '#ffffff',
      route: 'drama/drama.html',
      studentParam: 'Theatre Club',
      hero: {
        description:
          'Performing arts collective uniting ensemble movement, dramatic scriptwriting, acoustic projection, and lighting craft.',
        image: 'images/stock/theatre_stock.jpg',
        fallbackImage: 'images/Theatre.jpg'
      },
      happeningsTitle: 'What Happens Inside Theatre',
      happenings: [
        { diagram: 'script', label: '01 · Table Work', title: 'Text & Subtext', note: 'Beats, intentions, turns' },
        { diagram: 'breath', label: '02 · Vocal Studio', title: 'Voice & Physicality', note: 'Breath, space, presence' },
        { diagram: 'blocking', label: '03 · Ensemble Flow', title: 'Stage Blocking', note: 'Sightlines & triangles' },
        { diagram: 'fresnel', label: '04 · Mainstage Cue', title: 'Production Lights', note: 'Angles, spots, sound' }
      ],
      reasonsNote: 'Command the stage, in light or in wings',
      reasons: [
        {
          icon: 'theater',
          title: 'Performers & Actors',
          desc: 'Inhabit complex characters through active listening, objective shifts, and honest physical commitment.'
        },
        {
          icon: 'pen',
          title: 'Writers & Directors',
          desc: 'Write ten-minute original plays, orchestrate ensemble focus, and pace scenes from read-through to curtain.'
        },
        {
          icon: 'megaphone',
          title: 'Voice & Movement Craft',
          desc: 'Carry dialogue clearly to the back balcony with breath resonance and sharp ensemble timing.'
        },
        {
          icon: 'compass',
          title: 'Technical Stage Crew',
          desc: 'Design directional spotlight plots, foley sound cues, minimal set pieces, and crisp stage calls.'
        }
      ],
      details: {
        mentorName: 'Mr. Vikram',
        mentorRole: 'Theatre Director & Performing Arts',
        grades: 'Grades VIII – X',
        venue: 'Black Box Theatre (Auditorium)',
        days: 'Every Monday & Tuesday',
        timing: '2:00 – 2:50 PM',
        format: '50-minute rehearsal studio'
      },
      activities: [
        {
          title: 'Viewpoints & Ensemble Spatial Tempo',
          tag: 'MOVEMENT',
          date: '2026-01-12',
          focus: 'Whole-Cast Physical Listening',
          desc: 'Navigating the black box floor silently across shared speed changes and sudden group freezes—training performers to sense scene partners peripherally without spoken cues.',
          img: 'images/stock/theatre_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Subtext & Hidden Objective Scenes',
          tag: 'ACTING',
          date: '2026-01-19',
          focus: 'Playing Action Under Ordinary Words',
          desc: 'Two-hander scripts where dialogue stays completely everyday while actors play high-stakes hidden objectives, proving tension lives in pauses and posture.',
          img: 'images/Theatre.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Choral Folklore Physical Adaptation',
          tag: 'ENSEMBLE',
          date: '2026-01-26',
          focus: 'Minimalist Prop & Body Landscapes',
          desc: 'Using seven actors, two wooden stools, and unified rhythmic breath to build train cars, rainstorms, and crowded markets without literal scenery.',
          img: 'images/stock/teded_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Diaphragmatic Auditorium Resonance Lab',
          tag: 'VOICE',
          date: '2026-02-02',
          focus: 'Consonant Crispness Without Shouting',
          desc: 'Acoustic drills pitching low relaxed sound across eighty seats cleanly, balancing whispered vulnerability with crisp dramatic peaks.',
          img: 'images/teded.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Three-Point Spotlight & Gel Color Lab',
          tag: 'LIGHTING',
          date: '2026-02-09',
          focus: 'Side-Light Sculpting & Blackout Beats',
          desc: 'Testing warm amber sidelights against cool blue washes on matte stage floors to telegraph mood shifts before an actor speaks.',
          img: 'images/stock/theatre_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Ten-Minute Original Play Sprint',
          tag: 'WRITING',
          date: '2026-02-16',
          focus: 'Dramatic Stakes & Real-Time Conflict',
          desc: 'Student playwrights draft compact two-location scripts featuring immediate stakes, sharp status reversals, and natural spoken cadence.',
          img: 'images/stock/literary_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Comedy Status & Beats Timing Clinic',
          tag: 'COMEDY',
          date: '2026-02-23',
          focus: 'Physical Status & Rule-of-Three',
          desc: 'Exploring high-to-low status inversions through crisp physical comedy, razor-sharp deadpan reactions, and clean blackout punch timings.',
          img: 'images/Theatre.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Live Foley & Analog Soundscape Table',
          tag: 'SOUND',
          date: '2026-03-02',
          focus: 'Tactile Live Scene Atmosphere',
          desc: 'Creating thunder sheets, crisp footsteps on gravel trays, and rhythmic door latches live in the wings tuned tightly to on-stage reactions.',
          img: 'images/stock/teded_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Classical Monologue Hot-Seat Coaching',
          tag: 'SOLO',
          date: '2026-03-09',
          focus: 'Active Turning Points in Verse & Prose',
          desc: 'Breaking dense classical monologues into distinct beats, testing who the invisible listener is so every thought lands freshly.',
          img: 'images/debate.png',
          imgPos: 'center center'
        },
        {
          title: 'Black Box Repertory Cue-to-Cue Run',
          tag: 'SHOWCASE',
          date: '2026-03-17',
          focus: 'Stage Calling & Seamless Scene Shifts',
          desc: 'Full technical dress polishing 8-second transitions, curtain calls, and stage manager headset cue calling across four short productions.',
          img: 'images/stock/theatre_stock.jpg',
          imgPos: 'center center'
        }
      ]
    },

    eco: {
      clubId: 'eco',
      aliases: ['eco'],
      name: 'Eco',
      shortName: 'Eco',
      displayHtml: 'Eco<em>.</em>',
      accent: '#16a34a',
      accentInk: '#ffffff',
      route: 'eco/eco.html',
      studentParam: 'Eco Club',
      hero: {
        description:
          'Student environmental lab driving measurable campus sustainability through circular craft, soil health, and water audits.',
        image: 'images/stock/eco_stock.jpg',
        fallbackImage: 'images/eco.jpg'
      },
      happeningsTitle: 'What Happens Inside Eco',
      happenings: [
        { diagram: 'loop', label: '01 · Material Reuse', title: 'Circular Craft', note: 'Repurpose school scrap' },
        { diagram: 'compost', label: '02 · Soil Systems', title: 'Aerobic Compost', note: 'Leaf mulch to rich soil' },
        { diagram: 'leafnet', label: '03 · Campus Flora', title: 'Native Nursery', note: 'Drought-hardy species' },
        { diagram: 'audit', label: '04 · Measured Impact', title: 'Resource Audits', note: 'Track water & paper' }
      ],
      reasonsNote: 'Visible ecological action around campus',
      reasons: [
        {
          icon: 'shield',
          title: 'Campus Stewards',
          desc: 'Turn environmental care into practical school-wide systems that visibly reduce disposable waste.'
        },
        {
          icon: 'recycle',
          title: 'Circular Designers',
          desc: 'Convert discarded paper, canvas scraps, and containers into durable utilities built for daily use.'
        },
        {
          icon: 'sprout',
          title: 'Botanical Growers',
          desc: 'Propagate hardy local species, tend terrace planters, and maintain odor-free compost bays.'
        },
        {
          icon: 'compass',
          title: 'Sustainability Analysts',
          desc: 'Audit paper waste and tap flow rates by wing and present clear conservation numbers.'
        }
      ],
      details: {
        mentorName: 'Ms. Chinky',
        mentorRole: 'Environmental Sciences Mentor',
        grades: 'Grades VIII – X',
        venue: 'Botanical Terrace & Eco Lab',
        days: 'Every Monday & Tuesday',
        timing: '2:00 – 2:50 PM',
        format: '50-minute field & lab work'
      },
      activities: [
        {
          title: 'Deckled Seed-Paper Papermaking Lab',
          tag: 'UPCYCLING',
          date: '2026-01-13',
          focus: 'Shredded Office Pulp & Basil Seeds',
          desc: 'Blending classroom waste trimmings into textured pulp screens embedded with native marigold and basil seeds ready to plant straight into damp soil.',
          img: 'images/stock/eco_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Aerobic Compost Carbon-Nitrogen Ratios',
          tag: 'SOIL LAB',
          date: '2026-01-20',
          focus: 'Terrace Mulch Moisture & Aeration',
          desc: 'Balancing dry campus leaf litter with canteen fruit trimmings at clean 3:1 ratios while checking core compost temperatures weekly.',
          img: 'images/stock/eco_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Self-Watering Terracotta Wicking Pots',
          tag: 'PROTOTYPE',
          date: '2026-01-28',
          focus: 'Capillary Irrigation Craft',
          desc: 'Fitting cotton wicks and unglazed clay reservoirs beneath recycled glass jars so classroom ferns stay hydrated steadily over long breaks.',
          img: 'images/stock/science_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Zero-Plastic Canvas Utility Totes',
          tag: 'DESIGN',
          date: '2026-02-04',
          focus: 'Reinforced Seam Upcycling',
          desc: 'Repurposing surplus cotton fabrics and stencil-printed botanical graphics into sturdy book totes replacing campus plastic carry bags.',
          img: 'images/eco.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Campus Biodiversity & Pollinator Count',
          tag: 'FIELDWORK',
          date: '2026-02-11',
          focus: 'Timed Quadrats & Bird Log',
          desc: 'Recording seasonal butterfly visits, flowering tree timings, and soil moisture pockets across four courtyard beds.',
          img: 'images/stock/eco_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Classroom Water Tap Flow Audit',
          tag: 'AUDIT',
          date: '2026-02-18',
          focus: 'Aerator Efficiency Readings',
          desc: 'Measuring liters-per-minute outflow across campus washrooms and calculating annual water savings from low-flow aerator nozzles.',
          img: 'images/stock/science_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Natural Indigo & Turmeric Dye Lab',
          tag: 'CRAFT',
          date: '2026-02-25',
          focus: 'Plant-Based Textile Pigments',
          desc: 'Extracting warm golden and earthy ochre dyes from kitchen onion skins, marigold petals, and turmeric onto raw linen swatches.',
          img: 'images/stock/cookery_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Terrace Herb Spiral Propagation',
          tag: 'NURSERY',
          date: '2026-03-04',
          focus: 'Stem Cuttings & Sun Grading',
          desc: 'Placing rosemary and lemongrass high on dry sunlit rocks while tucking mint cleanly into cool shaded base pockets.',
          img: 'images/stock/eco_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Rainwater Catch & Filtration Model',
          tag: 'HYDROLOGY',
          date: '2026-03-11',
          focus: 'First-Flush Gravel Columns',
          desc: 'Testing layered river pebble, coarse sand, and activated charcoal columns for clarifying rooftop runoff into garden storage tanks.',
          img: 'images/stock/science_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Green Wing Showcase & Repair Café',
          tag: 'INITIATIVE',
          date: '2026-03-19',
          focus: 'Mending, Soil Swap & Audits',
          desc: 'End-of-term student exhibition pairing upcycled products, free nursery saplings, and visual water/paper reduction scorecards.',
          img: 'images/eco.jpg',
          imgPos: 'center center'
        }
      ]
    },

    technocrates: {
      clubId: 'Technocrates',
      aliases: ['technocrates', 'technogrades', 'science'],
      name: 'Science',
      shortName: 'Science',
      displayHtml: 'Sci<em>ence.</em>',
      accent: '#0284c7',
      accentInk: '#ffffff',
      route: 'technogrades/technogrades.html',
      studentParam: 'Science Club',
      hero: {
        description:
          'Experimental discovery society testing optics, mechanics, cellular biology, and thermodynamics hands-on in the lab.',
        image: 'images/stock/science_stock.jpg',
        fallbackImage: 'images/Technocrates.jpg'
      },
      happeningsTitle: 'What Happens Inside Science',
      happenings: [
        { diagram: 'prism', label: '01 · Light & Waves', title: 'Optics & Lasers', note: 'Prisms, lenses, spectra' },
        { diagram: 'lens', label: '02 · Micro World', title: 'Slide Microscopy', note: 'Stains & cell walls' },
        { diagram: 'vector', label: '03 · Applied Physics', title: 'Fluids & Force', note: 'Columns, pressure, rigs' },
        { diagram: 'gear', label: '04 · Live Builds', title: 'Working Models', note: 'Clean test apparatus' }
      ],
      reasonsNote: 'Ask why—and build the experiment to check',
      reasons: [
        {
          icon: 'search',
          title: 'Hypothesis Builders',
          desc: 'Isolate variables carefully, repeat measurements cleanly, and test claims directly at the bench.'
        },
        {
          icon: 'microscope',
          title: 'Hands-On Experimenters',
          desc: 'Prepare botanical slides, run spectral dispersion benches, and track clean titration endpoints.'
        },
        {
          icon: 'atom',
          title: 'Olympiad Challengers',
          desc: 'Sharpen quantitative problem-solving across mechanics, thermodynamics, and molecular structure.'
        },
        {
          icon: 'wrench',
          title: 'Apparatus Designers',
          desc: 'Construct working physics demonstrators, Stirling loops, and clean hydraulic assemblies.'
        }
      ],
      details: {
        mentorName: 'Ms. Tripti',
        mentorRole: 'Head of Science Faculty',
        grades: 'Grades VIII – X',
        venue: 'Science Laboratory (Room 208)',
        days: 'Every Monday & Tuesday',
        timing: '2:00 – 2:50 PM',
        format: '50-minute lab practicum'
      },
      activities: [
        {
          title: 'Crown Glass Prism Dispersion Bench',
          tag: 'OPTICS',
          date: '2026-01-14',
          focus: 'Snell Refraction & Color Angles',
          desc: 'Collimating crisp white beams through optical glass prisms onto calibrated graph screens to measure angular deviation between violet and deep red wavelengths.',
          img: 'images/stock/science_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Salinity Gradients & Buoyant Density Towers',
          tag: 'FLUIDS',
          date: '2026-01-21',
          focus: 'Archimedes Principle & Specific Gravity',
          desc: 'Floating calibrated acrylic spheres inside six dyed brine and oil layers while deriving exact displaced mass from fluid height shifts.',
          img: 'images/Technocrates.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Plant Stomata & Plasmolysis Under 400x',
          tag: 'BIOLOGY',
          date: '2026-01-28',
          focus: 'Turgor Pressure & Membrane Shrinkage',
          desc: 'Mounting crisp red onion peels with iodine stain and watching cell vacuoles visibly contract within thirty seconds of hypertonic sucrose exposure.',
          img: 'images/stock/eco_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Chladni Standing-Wave Brass Plate Lab',
          tag: 'ACOUSTICS',
          date: '2026-02-04',
          focus: 'Resonant Nodal Lines with Fine Sand',
          desc: 'Driving thin metal plates at clean harmonic sine frequencies and photographing symmetrical geometric sand patterns along zero-amplitude nodal contours.',
          img: 'images/stock/science_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Galvanic Citrus & Zinc Electrochemical Cells',
          tag: 'CHEMISTRY',
          date: '2026-02-11',
          focus: 'Series Voltage & Electrode Redox',
          desc: 'Wiring copper-zinc electrode pairs across citrus electrolyte chambers to illuminate micro-LEDs and measure voltage decay over load curves.',
          img: 'images/stock/robotics_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Pascal Syringe Hydraulic Truss Challenge',
          tag: 'MECHANICS',
          date: '2026-02-18',
          focus: 'Force Multiplication Without Motors',
          desc: 'Connecting varied syringe bore diameters through clear tubing to articulate smooth wooden lifting bridges capable of hoisting 1.5 kg loads.',
          img: 'images/stock/robotics_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Photogate Projectile Trajectory Matrix',
          tag: 'KINEMATICS',
          date: '2026-02-25',
          focus: 'Timing Gates & Parabolic Curves',
          desc: 'Launching steel bearings off curved tracks through dual optical timing gates and plotting exact horizontal vs vertical parabolic curves.',
          img: 'images/Technocrates.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Natural Indicator Red Cabbage pH Scale',
          tag: 'ANALYTICAL',
          date: '2026-03-04',
          focus: 'Anthocyanin Color Shifts pH 2–12',
          desc: 'Titrating lemon juice, rainwater, baking soda, and soap solutions against steeped purple cabbage extract to build a vibrant colorimetric scale.',
          img: 'images/stock/cookery_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'DIY Cardboard Reflection Spectrometer',
          tag: 'ASTROPHYSICS',
          date: '2026-03-11',
          focus: 'Diffraction Grating Emission Bands',
          desc: 'Spotting narrow discrete green and amber emission lines inside fluorescent bulbs versus smooth continuous solar sunlight curves.',
          img: 'images/stock/science_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Olympiad Bench Practicum & Live Symposium',
          tag: 'SYMPOSIUM',
          date: '2026-03-19',
          focus: 'Peer Apparatus Walkthroughs',
          desc: 'Students operate eight open laboratory benches explaining physical laws interactively to visiting grades with crisp live demonstrations.',
          img: 'images/Technocrates.jpg',
          imgPos: 'center center'
        }
      ]
    },

    literary: {
      clubId: 'literary',
      aliases: ['literary'],
      name: 'Literary',
      shortName: 'Literary',
      displayHtml: 'Liter<em>ary.</em>',
      accent: '#b45309',
      accentInk: '#ffffff',
      route: 'literary/literary.html',
      studentParam: 'Literary Club',
      hero: {
        description:
          'Reading salon and writing studio dissecting world fiction, crafting crisp poetry, and typesetting original student work.',
        image: 'images/stock/literary_stock.jpg',
        fallbackImage: 'images/literary.jpg'
      },
      happeningsTitle: 'What Happens Inside Literary',
      happenings: [
        { diagram: 'folio', label: '01 · Close Reading', title: 'Book Salons', note: 'Motifs, pacing, voice' },
        { diagram: 'nib', label: '02 · Studio Drafts', title: 'Poetry & Fiction', note: 'Sharp prose mechanics' },
        { diagram: 'salon', label: '03 · Seminar Table', title: 'Peer Critique', note: 'Honest craft dialogue' },
        { diagram: 'press', label: '04 · Print Culture', title: 'Zine & Journal', note: 'Curate, edit, typeset' }
      ],
      reasonsNote: 'For close readers and original voices',
      reasons: [
        {
          icon: 'book',
          title: 'Voracious Readers',
          desc: 'Explore translated short stories, classics, and contemporary essays through vibrant seminar discussion.'
        },
        {
          icon: 'pen',
          title: 'Poets & Storytellers',
          desc: 'Draft vivid micro-fiction, lyric verse, and narrative nonfiction with attentive peer feedback.'
        },
        {
          icon: 'compass',
          title: 'Textual Critics',
          desc: 'Unpack unreliable narrators, recurring motifs, subtext, and sentence cadence line by line.'
        },
        {
          icon: 'bookmark',
          title: 'Journal Editors',
          desc: 'Select, copy-edit, and design school anthologies alongside curated library shelf lists.'
        }
      ],
      details: {
        mentorName: 'Ms. Shikha Bedi',
        mentorRole: 'Literature Faculty & Chief Editor',
        grades: 'Grades VIII – X',
        venue: 'Central Library & Reading Lounge',
        days: 'Every Monday & Tuesday',
        timing: '2:00 – 2:50 PM',
        format: '50-minute seminar & workshop'
      },
      activities: [
        {
          title: 'Blackout & Erasure Poetry on Old Pages',
          tag: 'POETRY',
          date: '2026-01-12',
          focus: 'Economy of Language & Sound',
          desc: 'Sculpting haunting 18-word poems out of discarded newspaper columns using thick ink masks—discovering how white space multiplies weight.',
          img: 'images/stock/literary_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Opening Paragraph Surgery Seminar',
          tag: 'PROSE',
          date: '2026-01-19',
          focus: 'Immediate Voice & Concrete Detail',
          desc: 'Comparing the opening ten lines of five world novels and rewriting student drafts until every first sentence establishes sensory place and tension.',
          img: 'images/literary.jpg',
          imgPos: 'center center'
        },
        {
          title: 'The Unreliable Narrator Case Study',
          tag: 'SALON',
          date: '2026-01-27',
          focus: 'Subtext Between Statement & Clue',
          desc: 'Dissecting short stories where the speaker reveals truths unintentionally through omissions, contradictions, and misplaced precision.',
          img: 'images/stock/teded_stock2.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Translated Fiction Around the World Circle',
          tag: 'WORLD LIT',
          date: '2026-02-03',
          focus: 'Comparative Translation Choices',
          desc: 'Reading two English translations of the exact same Japanese and Latin American paragraph side by side to debate rhythm, idiom, and cultural nuance.',
          img: 'images/debate.png',
          imgPos: 'center center'
        },
        {
          title: 'Eight-Page Pocket Zine Folding Sprint',
          tag: 'PUBLISHING',
          date: '2026-02-10',
          focus: 'Physical Typesetting & Sequence',
          desc: 'Laying out miniature single-sheet folded booklets combining three-sentence stories, woodblock sketches, and crisp colophons.',
          img: 'images/stock/literary_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Dialogue Without Adverbs Lab',
          tag: 'CRAFT',
          date: '2026-02-17',
          focus: 'Showing Emotion Through Action',
          desc: 'Writing two-page café conversations stripping away all "said angrily/nervously" modifiers so pauses, interruptions, and props carry the emotion.',
          img: 'images/literary.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Late-Winter Spoken Word Salon',
          tag: 'READING',
          date: '2026-02-24',
          focus: 'Live Manuscript Read-Throughs',
          desc: 'Members share original four-minute essays and poems in soft reading light followed by appreciative specific craft observations.',
          img: 'images/stock/teded_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Sharp Micro-Criticism & Review Clinic',
          tag: 'CRITIQUE',
          date: '2026-03-03',
          focus: '600-Word Arts Journalism',
          desc: 'Writing lively non-spoiler critiques of films, novellas, and campus plays anchored in concrete examples rather than vague star ratings.',
          img: 'images/debate.png',
          imgPos: 'center center'
        },
        {
          title: 'Library Blind-Date Book Wrapping',
          tag: 'CURATION',
          date: '2026-03-10',
          focus: 'Annotated Opening Line Tags',
          desc: 'Wrapping hidden library favorites in kraft paper with hand-lettered three-clue hooks inviting curious students across grades to borrow unread genres.',
          img: 'images/stock/literary_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Annual Anthology Editorial Proof & Launch',
          tag: 'ANTHOLOGY',
          date: '2026-03-18',
          focus: 'Line Editing, Margins & Print Prep',
          desc: 'Senior student editors run final proof passes checking hyphenation, page balance, author bios, and sequence before print release.',
          img: 'images/stock/teded_stock2.jpg',
          imgPos: 'center center'
        }
      ]
    }
  };

  function resolveClubEntry(rawKey) {
    const key = String(rawKey || '').toLowerCase().trim();
    if (!key) return null;
    if (CATALOG[key]) return CATALOG[key];
    for (const entry of Object.values(CATALOG)) {
      if (entry.aliases.some((a) => key === a || key.includes(a))) {
        return entry;
      }
    }
    return null;
  }

  function buildGenericClubEntry(rawSlug, apiClub) {
    const name = (apiClub && apiClub.name) || (rawSlug ? rawSlug.charAt(0).toUpperCase() + rawSlug.slice(1) : 'Society');
    const slug = (apiClub && apiClub.clubId) || rawSlug || 'club';
    return {
      clubId: slug,
      aliases: [slug.toLowerCase()],
      name,
      shortName: name,
      displayHtml: (apiClub && apiClub.formattedName) || `${name}<em>.</em>`,
      category: (apiClub && apiClub.category) || 'Society',
      accent: (apiClub && apiClub.color) || '#8b1d2c',
      accentInk: '#ffffff',
      route: `club.html?club=${encodeURIComponent(slug)}`,
      studentParam: slug,
      hero: {
        description:
          (apiClub && apiClub.desc) ||
          'Student-led society fostering practical skills, peer mentorship, and collaborative campus initiatives.',
        image: (apiClub && apiClub.img) || 'images/favicon.jpg',
        fallbackImage: 'images/favicon.jpg'
      },
      happeningsTitle: `What Happens Inside ${name}`,
      happenings: [
        { diagram: 'bulb', label: '01 · Exploration', title: 'Weekly Topics', note: 'Guided creative briefs' },
        { diagram: 'circuit', label: '02 · Hands-On Craft', title: 'Active Sprints', note: 'Build & test together' },
        { diagram: 'salon', label: '03 · Peer Critique', title: 'Shared Review', note: 'Iterate with mentors' },
        { diagram: 'stage', label: '04 · Live Showcase', title: 'Campus Share', note: 'Present finished work' }
      ],
      reasonsNote: 'Built around student curiosity and initiative',
      reasons: [
        {
          icon: 'spark',
          title: 'Curious Learners',
          desc: 'Explore new skills alongside peers through structured weekly workshops and guided challenges.'
        },
        {
          icon: 'wrench',
          title: 'Hands-On Builders',
          desc: 'Move from ideas to tangible artifacts, presentations, or performances ready to share.'
        },
        {
          icon: 'compass',
          title: 'Collaborative Teams',
          desc: 'Work across grade levels, learning how to plan sprints, give feedback, and iterate cleanly.'
        },
        {
          icon: 'trophy',
          title: 'Campus Leaders',
          desc: 'Lead showcase sessions, mentor newer members, and contribute to school culture.'
        }
      ],
      details: {
        mentorName: (apiClub && apiClub.mentorName) || 'Faculty Mentor',
        mentorRole: `${(apiClub && apiClub.category) || 'Co-Curricular'} Mentor`,
        grades: (apiClub && apiClub.grades) || 'All Eligible Grades',
        venue: 'Assigned Society Studio',
        days: (apiClub && apiClub.day) || 'Weekly Schedule',
        timing: (apiClub && apiClub.timings) || 'After-School Session',
        format: '50-minute guided sessions'
      },
      activities: [
        {
          title: 'Opening Brainstorm & Skill Foundations',
          tag: 'WORKSHOP',
          date: '2026-01-15',
          focus: 'Core Vocabulary & Tools',
          desc: 'Interactive orientation introducing club tools, safety habits, and starter creative briefs.',
          img: 'images/stock/literary_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Guided Prototype Build Sprint',
          tag: 'STUDIO',
          date: '2026-02-05',
          focus: 'Team Execution',
          desc: 'Small student teams test early concepts, exchange practical peer critiques, and polish deliverables.',
          img: 'images/stock/science_stock.jpg',
          imgPos: 'center center'
        },
        {
          title: 'Open Campus Exhibition Run-Through',
          tag: 'SHOWCASE',
          date: '2026-03-14',
          focus: 'Presentation & Review',
          desc: 'Refining final exhibits and interactive demos for visiting classmates and faculty.',
          img: 'images/stock/teded_stock.jpg',
          imgPos: 'center center'
        }
      ]
    };
  }

  global.CCWS_CLUB_CATALOG = CATALOG;
  global.ccwsResolveClubCatalog = resolveClubEntry;
  global.ccwsBuildGenericClubEntry = buildGenericClubEntry;
})(typeof window !== 'undefined' ? window : globalThis);
