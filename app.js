/* Each photo graded four ways, one per time of day in Mumbai. Files live in /images. */
const PHOTOS={
 "sealink": {
  "dawn": "images/sealink-dawn.jpg",
  "day": "images/sealink-day.jpg",
  "golden": "images/sealink-golden.jpg",
  "night": "images/sealink-night.jpg"
 },
 "train": {
  "dawn": "images/train-dawn.jpg",
  "day": "images/train-day.jpg",
  "golden": "images/train-golden.jpg",
  "night": "images/train-night.jpg"
 },
 "marine": {
  "dawn": "images/marine-dawn.jpg",
  "day": "images/marine-day.jpg",
  "golden": "images/marine-golden.jpg",
  "night": "images/marine-night.jpg"
 },
 "skyline": {
  "dawn": "images/skyline-dawn.jpg",
  "day": "images/skyline-day.jpg",
  "golden": "images/skyline-golden.jpg",
  "night": "images/skyline-night.jpg"
 }
};

/* =========================================================
   1. DATA
   Everything between DATA:START and DATA:END is refreshed by the
   daily scheduled task. In the full build this comes from a database.
   ========================================================= */
/* DATA:START */
// Events, queue, run log and communities are loaded from events.json (see index.html).
const {REFRESHED,EVENTS_RAW,QUEUE_RAW,RUNS,COMMUNITIES} = window.__DATA;
/* DATA:END */

const CAT = {
  AI:{c:"#FFB23F"}, Design:{c:"#FF6B5B"}, UX:{c:"#4DA3FF"}, XR:{c:"#9B7BFF"},
  Startup:{c:"#3DDC97"}, Tech:{c:"#6FA8FF"}, Art:{c:"#FF5FA2"}, Culture:{c:"#36D1C4"},
  Education:{c:"#E3B77A"}, Climate:{c:"#6BD66B"}, Hardware:{c:"#6FA8FF"}, Games:{c:"#FF5FA2"}, Civic:{c:"#3DDC97"}, Sound:{c:"#F0A94E"}, AR:{c:"#2EE6C8"}
};
const PATS = ["pat-dots","pat-lines","pat-check","pat-grid"];

// Forms are delivered by FormSubmit (formsubmit.co) to this inbox. No account needed.
const FORM_INBOX = "hello@inventndiscover.com";
const FORM_URL = "https://formsubmit.co/ajax/" + FORM_INBOX;
async function sendForm(data){
  const r = await fetch(FORM_URL,{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({_template:"table",_captcha:"false",...data})});
  const j = await r.json().catch(()=>({}));
  if(!r.ok || String(j.success)!=="true") throw new Error(j.message||("HTTP "+r.status));
  return j;
}

// Demos in Invent; kind:"tutorial" cards show in Learn instead. inst:"Example" marks sample cards that only show the format; real demos have a gif (card) and video (sheet).
const DEMOS = [
 {id:"beat-map",added:"2027-01-17",name:"Beat Map",board:"BEAT MAP",line:"A neon map of hip-hop styles plus a tabla: tap a style to hear its beat, drag two together and the systems meet",cat:"Sound",status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Canvas","Web Audio"],
  gif:"media/beat-map.gif",img:"media/beat-map-cover.jpg",sheetImg:"media/beat-map-arrival.jpg",url:"/genuary-2027/day-17/",cta:"Fuse two beats",
  credit:"Genuary 2027, Day 17: prompt “Two different systems meet.” by P1xelboy",
  needs:"Sound on: press Start (on iPhone, turn the silent switch off). Works on a phone or a laptop. Tap a style to hear it; drag one style onto another to fuse them; drag Tabla onto any style and pick Teentaal, Keherwa or Dadra under the map.",
  desc:"Genuary's Day 17 prompt is “Two different systems meet.” A glowing map of hip-hop styles, from Boom Bap and Trap to the Drill family and Jersey Club, with one Indian node: Tabla. Tap a style to hear its rules as a beat, with a drum grid and rings that light up as it plays. Drag one onto another and two systems meet: a real pairing becomes the style it created (Jersey Club + Drill = Jersey Drill), any other pair becomes a new hybrid, and Tabla brings Mohit's own recorded bols in Teentaal, Keherwa or Dadra, played ek gun so the beat stays clear. Every drum is made in code. Made for Genuary 2027, Day 17."},
 {id:"ek-lakeer",added:"2027-01-10",name:"Ek Lakeer (One Line)",board:"EK LAKEER",line:"Draw one line and hear it as a raga melody: height becomes the note, slopes become meend, and Mohit's own tabla keeps Teentaal underneath",cat:"Sound",status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Canvas","Web Audio"],
  gif:"media/ek-lakeer.gif",img:"media/ek-lakeer-cover.jpg",sheetImg:"media/ek-lakeer-arrival.jpg",url:"/genuary-2027/day-10/",cta:"Draw a melody",
  credit:"Genuary 2027, Day 10: prompt “Single line.” by Jos Vromans",
  needs:"Sound on: tap ▶ Sound on (on iPhone, turn the silent switch off). Works on a phone or a laptop. Draw one line in the grid without lifting, or start from Straight line, Wave, Mountain or Mumbai skyline; pick Bhupali, Yaman or Bhairav; TEMPO sets 60 to 160 BPM and MIX balances melody and tabla.",
  desc:"Genuary's Day 10 prompt is “Single line.” Draw one line and a playhead reads it as a melody: the higher the line, the higher the note, always snapped to a raga (Bhupali, Yaman or Bhairav) over two octaves. Flat stretches hold a note, gentle slopes slide into the next one like a bansuri's meend, and sheer walls, like the Mumbai skyline's, jump. The flute is made in code and tuned to Mohit's own tabla, whose recorded bols play the 16-beat Teentaal theka underneath, every stroke timed on the sound card's clock. Made for Genuary 2027, Day 10."},
 {id:"mob-and-gee-live",added:"2027-01-07",name:"MoB & Gee, Live",board:"MOB & GEE LIVE",line:"Mohit's own comic characters MoB and Gee stand on your table as cardboard cut-outs and argue about chai, local trains and the monsoon. Take a side and the argument changes",cat:"AR",also:["Games"],status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","WebXR","Web Audio"],
  gif:"media/mob-and-gee-live.gif",img:"media/mob-and-gee-live-cover.jpg",sheetImg:"media/mob-and-gee-live-arrival.jpg",url:"/genuary-2027/day-07/",cta:"Take a side",
  credit:"Genuary 2027, Day 7: prompt “Dialogue.” by Licia He · MoB & Gee by Mohit V. Bhardwaj, first seen on Instagram on 3 June 2019",
  needs:"Sound on for the pops and clicks. On Android in Chrome: tap View on your table (AR), sweep the phone over a table or the floor until the teal ring appears, then tap to place MoB and Gee; Move and Size (25 cm, 50 cm, 1 m) change where and how big they stand. On iPhone: tap Camera view and allow camera and motion. On a laptop: watch in 3D, or scan the QR code with your phone. Pick a topic, tap a bubble to skip, and after line 3 take a side.",
  desc:"Genuary's Day 7 prompt is “Dialogue.” MoB and Gee, the comic characters Mohit has drawn since 2019, stand on your table as die-cut cardboard stand-ups and argue about three Mumbai questions: chai or coffee, local train or cab, and whether the monsoon is the best or worst season. Each argument is a small dialogue tree; after the third line you side with MoB or Gee and the rest of the argument changes, with six different endings (one wins, they meet halfway, or they are still arguing). Speech bubbles pop up and type out letter by letter, the listener turns to the speaker, and every pop and click is made live in Web Audio. Made for Genuary 2027, Day 7."},
 {id:"colour-ear",added:"2027-01-09",name:"Colour Ear",board:"COLOUR EAR",line:"An instrument you play with your phone camera: point it at the world and hear its colours as the notes of a raga",cat:"AR",also:["Sound"],status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Canvas","Web Audio","Camera"],
  gif:"media/colour-ear.gif",img:"media/colour-ear-cover.jpg",sheetImg:"media/colour-ear-arrival.jpg",url:"/genuary-2027/day-09/",cta:"Hear the colours",
  credit:"Genuary 2027, Day 9: prompt “Make an instrument.” by Luis Fraguada · Inspired by Neil Harbisson (not his colour-to-sound scale)",
  needs:"Sound on, volume low to start. On a phone (Android Chrome or iPhone Safari): tap Start with camera and allow the back camera, then point the circle at colours. On a laptop the webcam is used. No camera: play the colour wheel. The camera picture stays on your device; nothing is recorded or sent.",
  desc:"Genuary's Day 9 prompt is “Make an instrument.” Colour Ear reads the colour inside a small circle on your camera view 20 times a second. The hue picks a note (the colour wheel is cut into the 7 notes of the Major scale or the 5 of Raag Bhupali, with Sa on red), lightness picks the octave and saturation the volume, so grey, black and white stay silent. Each new note is a plucked string made in code and pops up in the circle; Hold turns it into a soft tanpura-like drone. Inspired by Neil Harbisson, who hears colour through his antenna, but it works differently from his scale, and the page explains how."},
 {id:"euclids-tabla",added:"2027-01-03",name:"Euclid's Tabla",board:"EUCLID'S TABLA",line:"Three neon rings spread tabla strokes as evenly as maths allows, and the answers turn out to be real rhythms: tresillo, Rupak, Jhaptaal",cat:"Sound",status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Canvas","Web Audio"],
  gif:"media/euclids-tabla.gif",img:"media/euclids-tabla-cover.jpg",sheetImg:"media/euclids-tabla-arrival.jpg",url:"/genuary-2027/day-03/",cta:"Play the rhythm",
  credit:"Genuary 2027, Day 3: prompt “A new tool in the toolbox.” by Paolo Curtoni",
  needs:"Sound on: tap PLAY to start (on iPhone, turn the silent switch off). Works on a phone or a laptop. Pick a preset, then change each ring's steps, hits, rotation, bol and mix.",
  desc:"How do you spread K strokes as evenly as possible over N beats? Bjorklund's algorithm, a cousin of Euclid's method for dividing numbers, answers it, and the answers are real rhythms: 3 over 8 is the Cuban tresillo, and 3 over 7 turned by 3 is the 3+2+2 of Rupak taal. Three rings each ask that question, play one of Mohit's own recorded tabla bols on every hit and light up in neon. Presets for Tresillo, Teentaal, Rupak and Jhaptaal; one step is one mātrā. Made for Genuary 2027, Day 3."},
 {id:"y2k-countdown",added:"2027-01-02",name:"Millennium Bug Countdown",board:"Y2K COUNTDOWN",line:"A 1999 CRT monitor in your own room counts down to midnight, rolls over to 1900 and glitches into a 1999 trance drop",cat:"AR",also:["Sound"],status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","WebXR","Web Audio"],
  gif:"media/y2k-countdown.gif",img:"media/y2k-countdown-cover.jpg",sheetImg:"media/y2k-countdown-arrival.jpg",url:"/genuary-2027/day-02/",cta:"Live through midnight",
  credit:"Genuary 2027, Day 2: prompt “Y2K.” by steviep",
  needs:"Best with sound on. On Android in Chrome: tap View in your room (AR), sweep the phone over the floor until the green ring appears, then tap to place the monitor; Move and Size change where and how big it stands. On iPhone: tap Camera view, allow camera and motion, then turn to look around it (turn the silent switch off for sound). On a laptop: watch in 3D, or scan the QR code with your phone. Tap the monitor to replay. Contains fast flashing light at the rollover; turn on Fewer flashes if you are sensitive to it. Please clear the space around you.",
  desc:"On 31 December 1999 many computers stored the year as two digits, so 99 + 1 became 00, read as 1900. A late-90s CRT monitor stands on your floor and counts the last ten seconds of 1999 while a dial-up modem connects. At midnight the clock rolls over to 01-01-1900, the screen tears and splits into colours, and a 1999 trance drop kicks in while green wireframes pulse to the beat. The monitor, the screen, the glitch, the modem and the music are all made in code. Made for Genuary 2027, Day 2."},
 {id:"water-walk",added:"2026-12-31",name:"Water Walk",board:"WATER WALK 2027",line:"A puddle on your own floor that ripples as you walk, under a New Year fireworks sky and a glowing gold 2027",cat:"AR",also:["Sound"],status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","WebXR","GLSL","Web Audio"],
  gif:"media/water-walk.gif",img:"media/water-walk-cover.jpg",sheetImg:"media/water-walk-arrival.jpg",url:"demos/water-walk/?name=Sarah",cta:"Place the puddle",
  needs:"Best on a phone, with sound on. On Android in Chrome: tap Start, sweep the phone over the floor until the neon rings appear, then tap to place the puddle and walk through it. On iPhone: allow camera and motion, tilt down and tap the floor, then drag up or down to sink the puddle onto it. On a laptop: watch in 3D, or scan the QR code with your phone. Make your own birthday greeting: tap INFO, type a name and tap Show it, or Copy link to send it. Contains bright flashing lights; tap CALM for fewer flashes. Please clear the space around you and watch your step.",
  desc:"A 4 m puddle of blue-grey water appears on your own floor. Walk through it and every step sends ripples across the surface. Above you, a New Year fireworks show fills the sky all around, and a glowing gold Happy New Year 2027 forms out of the sparks and stays. The fireworks and the gold script are reflected in the water. The water, the fireworks and every sound are made in code."},
 {id:"seven-christmas-gifts",added:"2026-12-24",name:"Seven Christmas Gifts",board:"SEVEN GIFTS",line:"A life-size Christmas tree in your own room, with gentle snow and seven gifts to open",cat:"AR",also:["Sound"],status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","WebXR","Web Audio"],
  gif:"media/seven-christmas-gifts.gif",img:"media/seven-christmas-gifts-cover.jpg",sheetImg:"media/seven-christmas-gifts-arrival.jpg",url:"demos/seven-christmas-gifts/",cta:"Place the tree",
  needs:"Best on a phone, with sound on. On Android in Chrome: tap Place the tree in my room, point at the floor and tap to place it; Move and Size change where and how big it stands. On iPhone: allow motion and camera, then turn to look around (turn the silent switch off for sound). On a laptop: tap See the tree, or scan the QR code with your phone. Swipe the tree to sway it, tap a gift to pick it up, then tap or pull its ribbon. Please clear the space around you and watch your step.",
  desc:"A 2.2 m Christmas tree stands in your own room, with snow on its branches, warm fairy lights and a glowing star. Swipe it and it sways and sheds a little snow. Seven wrapped gifts wait underneath: pick one up, pull the ribbon and the lid springs open in a burst of confetti. Inside are a cake and candles, a snow globe, a toy train, a gingerbread house, sleigh bells, candy canes and ornaments. A music box plays Silent Night (Franz Xaver Gruber, 1818, public domain). The tree, the gifts, the snow and every sound are made in code."},
 {id:"resonant-kansa",added:"2026-12-17",name:"Resonant Kansa",board:"RESONANT KANSA",line:"A singing bowl you can play: tap to strike, circle the rim to make it sing, tilt to slosh the water, and hear kansa against brass",cat:"Sound",status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","GLSL","Web Audio"],
  gif:"media/resonant-kansa.gif",img:"media/resonant-kansa-cover.jpg",sheetImg:"media/resonant-kansa-brass.jpg",url:"demos/resonant-kansa/",cta:"Play the bowl",
  needs:"Turn your sound on (on an iPhone, turn the silent switch off). Press Begin Experience, tap the bowl to strike it, then circle your finger or mouse around the rim at a steady pace to make it sing. Tilt your phone, or use the sliders under Craft & Controls, to slosh the water. Breath ripples need the microphone and are optional. Works on a phone or laptop in a recent Chrome, Edge or Safari.",
  desc:"A hand-hammered bowl of water on a jute mat, played with a wooden striker. Tap once for a bell tone, or circle the rim and the note builds until the water shivers into rings. Switch between kansa (bell metal, copper and tin) and brass (copper and zinc), and choose a large, medium or small bowl to change the pitch. Tilt it and the water stays level, sloshes and gently bends the note. The bowl, water and sound are all made live in code, so this is an illustration of how the two metals can differ, not a recording of real bowls. Microphone and motion data never leave your device."},
 {id:"reef-dive",added:"2026-12-29",name:"Reef Dive",line:"Dive a coral reef in the Indian Ocean: a coral garden, a deep wall, turtles, a ray and a reef shark, in VR with your own hands",cat:"XR",also:["Sound"],status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR","Web Audio"],
  gif:"media/reef-dive.gif",img:"media/reef-dive-cover.jpg",sheetImg:"media/reef-dive-turtle.jpg",url:"demos/reef-dive/",cta:"Dive in",
  vr:"inventndiscover.com/demos/reef-dive",
  needs:"Best in a Meta Quest 3 or Quest 2 headset, using your hands: hold a pinch to swim the way that hand points, and turn your palm up for settings. Controllers also work: the left stick swims where your left hand points, the right stick turns and moves you up or down, A opens settings, B or Y goes to the next place, X shows a performance readout. On a phone, use the round pad to swim and drag to look. On a laptop, W A S D to swim, E up, Q down, Shift to go faster, drag to look. Turn your sound on.",
  desc:"Dive a fictional coral reef in the Indian Ocean, from a sunlit coral garden 7 metres down to the edge of a deep wall. Sunlight flickers across the sand, light rays reach down from the waves, and the colours fade to blue the deeper you go, the way they do in real water. Swim past brain and staghorn corals, barrel sponges, sea whips and an anemone with its clownfish, while a flatback turtle, a ray, a blacktip reef shark, an octopus and schools of reef fish go about their day. Sliders change the time of day, the waves on the surface and how far you can see. The animals and corals are real 3D scans and models from Sketchfab artists (CC BY 4.0, credited on the page); the reef, wall, water, light and sounds are made in code. Not a real dive site. Drawn live in the browser; nothing to install. Educational demo."},
 {id:"offshore-platform",added:"2026-12-22",name:"Offshore Oil Platform",board:"OFFSHORE RIG",line:"Stand on the deck of a fictional offshore platform in a storm, with waves up to eye level, in VR with your own hands",cat:"XR",also:["Sound"],status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR","Web Audio"],
  gif:"media/offshore-platform.gif",img:"media/offshore-platform-cover.jpg",sheetImg:"media/offshore-platform-night.jpg",url:"demos/offshore-platform/",cta:"Step on deck",
  vr:"inventndiscover.com/demos/offshore-platform",
  needs:"Best in a Meta Quest 3 or Quest 2 headset, using your hands: point at the deck and pinch to step there, hold the pinch to keep walking, and turn your palm up for settings. Controllers also work: the left stick walks where your left hand points, the right stick turns, A opens settings, B or Y goes to the next place, X shows a performance readout. On a phone, use the round pad to walk and drag to look. On a laptop, W A S D to walk, drag to look, 1 to 4 for the four viewpoints, V for the view from above. Turn your sound on.",
  desc:"A walk on the deck of a fictional offshore oil platform, 22 metres above a storm sea. The deck is wet steel with puddles that mirror the pipes, rain splashes on every surface, and the flare burns sideways in the wind. Walk past the pipe manifold, the tanks, the crane and the orange lifeboat, look into the warmly lit control cabin, or lean on the railing and watch the waves. Sliders change the time from day to night, the rain and the sea, from calm to Extreme, where the biggest swells rise to your eye level. Lightning, thunder, the hum of machines and creaking steel come and go. Everything is drawn in code: no downloaded models, pictures or sounds, and no real company. Not a real platform, and not safety training. Drawn live in the browser; nothing to install."},
 {id:"moon-astronaut-walk",added:"2026-12-16",name:"Moon Astronaut Walk",board:"MOON WALK",line:"Start in your own room: a window of light opens onto the Moon, then the Moon takes over around you. Entering 2027, the Year of the Moon",cat:"XR",also:["Sound"],status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR","Web Audio","NASA 3D Resources"],
  gif:"media/moon-astronaut-walk.gif",img:"media/moon-astronaut-walk-cover.jpg",sheetImg:"media/moon-astronaut-walk-moon.jpg",url:"demos/moon-astronaut-walk/",cta:"Open the window",
  vr:"inventndiscover.com/demos/moon-astronaut-walk",
  needs:"Best in a Meta Quest 3 or Quest 2 headset: press Open in headset or AR and you start in your own room through passthrough, so clear the space around you first. On an Android phone, Open in headset or AR opens it in your real room through the camera. On a laptop or iPhone, press Begin and allow the camera, and the window opens over your live camera view (no camera? use the stand-in room). Turn your sound on. In the headset the left stick walks where your left hand points, the right stick turns, B or Y goes to the Moon or back home, A replays, X shows a performance readout. On a laptop: drag to look, W A S D to walk, 1 for your room, 2 for the Moon, J to replay.",
  desc:"A Moon landing that starts in your own room, made as we enter 2027, which many call the Year of the Moon. A ring of light opens in the air in front of you, and through it is the Moon: grey dust, long black shadows and an Apollo lunar module a few metres away. The window hangs there for a moment, then it sweeps out past you and the Moon takes over the space around you, lined up with your real floor. The sky is black, with the real stars and the Earth hanging in it, and there is no air, so the only sounds are your suit's breathing and the odd radio beep. While you stand there, cards share a few facts about 2027: why it is called a Moon year, the Year of the Fire Goat, the 2 August 'eclipse of the century' and the year's full moons. Press B to go home, and the Moon folds back into a point. The lunar module is NASA's public 3D model; the star map (ESA Hipparcos) and the Apollo photograph of the Earth are from NASA's public 3D resources. In the headset your hands are astronaut gloves: \"space gloves\" (https://skfb.ly/oLIoM) by ostrich is licensed under Creative Commons Attribution (http://creativecommons.org/licenses/by/4.0/). Your camera picture never leaves your device. Drawn live in the browser; nothing to install."},
 {id:"gilli-danda",added:"2026-12-10",name:"Gilli-Danda (गिल्ली-डंडा)",board:"GILLI-DANDA",line:"The street game in AR: a painted gilli lies on your own floor and your phone is the danda. Swing up to bounce it, swing sideways to hit it far, and beat your best",cat:"AR",also:["Games","Sound"],status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","WebXR","Web Audio"],
  gif:"media/gilli-danda.gif",img:"media/gilli-danda-cover.jpg",sheetImg:"media/gilli-danda-arrival.jpg",url:"demos/gilli-danda/",cta:"Hit the gilli",
  needs:"Best on a phone, with sound on. Clear the space around you, hold the phone firmly (use a wrist strap if you have one) and never let go of it. On Android in Chrome: tap Start the game, point at the floor and tap to put the gilli down about 1 m ahead. On iPhone: tap Open camera view and allow camera and motion access (turn the silent switch off for sound). Then point at the gilli, swing the phone up to bounce it, and swing sideways while it's in the air. On a laptop: scan the QR code with your phone.",
  desc:"Gilli-Danda, one of South Asia's oldest street games, now in AR. A painted wooden gilli lies on your own floor and your phone is the danda. Swing up to bounce it into the air, then swing sideways to send it flying. The faster your swing, and the closer to the top of the bounce you hit it, the farther it goes, measured from the start in metres and danda lengths. Long hits are hard. Your best distance is saved on your phone, so keep hitting to beat it; a neon beam and arrow show where the gilli landed. Swings that are too hard don't count. Everything is drawn and voiced live in the browser."},
 {id:"coastal-road-drive",added:"2026-12-08",name:"Coastal Road Drive",board:"COASTAL ROAD",line:"From Nariman Point up Marine Drive and through the twin tunnels under the sea, with nitro and a neon HUD",cat:"XR",also:["Games"],status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR","Web Audio","OpenStreetMap"],
  gif:"media/coastal-road-drive.gif",img:"media/coastal-road-drive-cover.jpg",sheetImg:"media/coastal-road-drive-marine-lines.jpg",url:"demos/coastal-road-drive/",cta:"Start driving",
  vr:"inventndiscover.com/demos/coastal-road-drive",
  needs:"Turn your sound on. On a laptop: ↑ / W gas, ↓ / S brake, ← → steer, Shift nitro, V change view, P autopilot, R radio, Space pause. In VR on Meta Quest 2 or 3: left stick steers, right trigger gas, left trigger brake, right grip nitro, A for time, weather and traffic, hold A and use the sticks to adjust your seat, B for the tour. Best in a recent Chrome, Edge or Safari.",
  desc:"An illustrative 5.5 km drive at dusk: from Nariman Point up Marine Drive past its pastel Art Deco row, alongside the Marine Lines flyover, and down into the twin tunnels of the Mumbai Coastal Road under the sea and Malabar Hill, out to the finish at Priyadarshini Park. The road line, coastline and buildings come from OpenStreetMap. Your car, the teal Doutrive 78, turns on a neon turntable before the start; hold Shift for nitro and blue exhaust flames (a game effect only: please keep to the real limits, 65 km/h on Marine Drive and 60 in the tunnels). Day to night, rain, traffic, working mirrors. Not a surveyed map. Cars: Daniel Zhabotinsky and Comrade1280 on Sketchfab (CC BY 4.0). Music: Pixabay. Map data © OpenStreetMap contributors."},
 {id:"jyotirlinga-compass",added:"2026-12-03",name:"ज्योतिर्लिंग दिशा-सूचक (Jyotirlinga Compass)",board:"JYOTIRLINGA",line:"A gold trishul points the way to each of the twelve Jyotirlingas from wherever you stand, with the distance in km, on a neon compass or on a lotus seat in front of you in AR",cat:"AR",also:["Sound"],status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","WebXR","Web Audio","Geolocation"],
  gif:"media/jyotirlinga-compass.gif",img:"media/jyotirlinga-compass-cover.jpg",sheetImg:"media/jyotirlinga-compass-arrival.jpg",url:"demos/jyotirlinga-compass/",cta:"Find the way",
  needs:"Best on a phone, outdoors or away from metal, with sound on. Tap Use my location and allow it; on iPhone also tap Tap to enable compass. Choose a shrine and the trishul turns to point the way. For the AR view: on Android in Chrome, tap Place it before me and tap a table or the floor when the gold ring appears (on the floor it rises to chest height); on iPhone, tap Open the camera view and allow camera and motion access (turn the silent switch off for sound). If the trishul wanders, wave the phone in a figure 8. On a laptop: scan the QR code with your phone. Your location and the camera picture stay on your phone.",
  desc:"Pick one of the twelve Jyotirlingas, from सोमनाथ (Somnath) to घृष्णेश्वर (Grishneshwar), and a gold trishul swings to point the way from wherever you are, with the great-circle distance in kilometres. The डमरू (damaru) plays as it turns and the घंटी (pooja bell) rings as it settles, both made live in the browser. The compass card names the eight directions in Hindi, from उत्तर (north) to वायव्य (northwest), inside a neon wreath with eight ॐ (Om). Open the AR view and the compass rests on a कमल आसन (lotus seat) in front of you, still pointing the way. A learning demo about bearings and the compass, not for navigation or worship guidance. Temple, trishul and wreath artwork generated with Google Gemini."},
 {id:"marine-drive-walk",added:"2026-12-01",name:"Marine Drive Walk",board:"MARINE DRIVE",line:"The Queen's Necklace at dusk: walk Mumbai's Marine Drive from Nariman Point to Chowpatty, in your browser or VR",cat:"XR",also:["Sound"],status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR","Web Audio","Rocketbox"],
  gif:"media/marine-drive-walk.gif",img:"media/marine-drive-walk-cover.jpg",sheetImg:"media/marine-drive-walk-necklace.jpg",url:"demos/marine-drive-walk/",cta:"Walk the drive",
  vr:"inventndiscover.com/demos/marine-drive-walk",
  needs:"Turn your sound on. On a laptop: drag to look, W A S D to walk, Shift to walk briskly, Z to sit on the sea wall, F to fly, H to hide the controls. On a phone: drag to look, two-finger drag to walk. In VR on Meta Quest 2 or 3: walk and turn with the controller sticks. Best in a recent Chrome, Edge or Safari.",
  desc:"Walk an artist's impression of Marine Drive, Mumbai, as the sun sets over the Arabian Sea and the street lamps come on round the bay: the wide sea wall where everyone sits, the tetrapods with the waves breaking on them, the promenade, palms and a row of Art Deco-style buildings, from Nariman Point to Girgaum Chowpatty. Sit on the sea wall, or take the steps down to Chowpatty beach and wade into the water. A Moon slider shows how the Moon drives the tides: at low tide the basalt reef shelves of the Back Bay appear, at high tide the waves climb the tetrapods (a simplified model for learning). Sunset, dusk, night and morning; people walking and sitting on the wall (Microsoft Rocketbox avatars). Real-time, nothing to download, WebXR VR for Quest 2 and Quest 3. Educational demo."},
 {id:"spoon-race",added:"2026-11-26",name:"Spoon Race (चम्मच दौड़)",board:"SPOON RACE",line:"The sports-day spoon race in AR: carry a lemon, a marble or a raw egg on a steel spoon across your own room to the finish ribbon",cat:"AR",also:["Games","Sound"],status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","WebXR","Web Audio"],
  gif:"media/spoon-race.gif",img:"media/spoon-race-cover.jpg",sheetImg:"media/spoon-race-arrival.jpg",url:"demos/spoon-race/",cta:"Start the race",
  needs:"Best on a phone, with sound on. Clear a straight path of 3–6 m first. Pick what goes on your spoon: a lemon, a marble (it rolls) or a raw egg (one drop and it's over). On Android in Chrome: tap Start the race, point at the floor at least 3 big steps away and tap to place the finish ribbon, then walk to it holding your phone flat like the spoon. On iPhone: tap Open camera view and allow camera and motion access (turn the silent switch off for sound), then walk the number of steps shown. On a laptop: scan the QR code with your phone.",
  desc:"The school sports-day classic, now in AR. Choose what goes on your steel spoon and race across your own room to the finish ribbon. It gets harder as you go: a lemon, then a marble that rolls at the smallest tilt, then a raw egg where one drop and it's over. Your phone is the spoon: hold it flat and the spoon stays level. The slightest tilt and it rolls; one jerky step and it's on the floor. Pick it up, put it back and keep going, because every drop costs you time. Everything is drawn and voiced live in the browser."},
 {id:"central-park-walk",added:"2026-11-25",name:"Central Park Walk",board:"CENTRAL PARK",line:"Autumn walk across Bow Bridge, Bethesda Terrace, the Mall and Conservatory Water, in your browser or VR",cat:"XR",also:["Sound"],status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR","Web Audio","Rocketbox"],
  gif:"media/central-park-walk.gif",img:"media/central-park-walk-cover.jpg",sheetImg:"media/central-park-walk-bethesda.jpg",url:"demos/central-park-walk/",cta:"Start the walk",
  vr:"inventndiscover.com/demos/central-park-walk",
  needs:"Turn your sound on. On a laptop: drag to look, W A S D to walk, Shift to walk briskly, B for Bow Bridge, P for Bethesda Terrace, M for the Mall, N for the boat pond, F to fly, H to hide the controls. On a phone: drag to look, two-finger drag to walk. In VR on Meta Quest 2 or 3: the left stick walks where your left hand points, the right stick turns, A for season, time, weather and people, Y to jump to the next place, X for a performance readout. Best in a recent Chrome, Edge or Safari.",
  desc:"Walk an artist's impression of Central Park, New York: over Bow Bridge, up the Bethesda grand stairs to the fountain, down the elm-lined Mall and on to Conservatory Water's model boats. Walkers greet you, some with dogs on leashes. Autumn by default, with buttons for the other seasons; soft morning light and a time-of-day slider. Real-time, nothing to download, WebXR VR for Quest 2 and Quest 3. Walking characters and their dogs: Microsoft Rocketbox Avatar Library (MIT License)."},
 {id:"diya-carrier",added:"2026-11-19",name:"Diya Carrier (दीया संभालो)",board:"DIYA CARRIER",line:"Carry a lit diya on a brass thali across your own room to the mandir: keep it level, move gently, and turn your back to the wind",cat:"AR",also:["Games","Sound"],status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","WebXR","Web Audio"],
  gif:"media/diya-carrier.gif",img:"media/diya-carrier-cover.jpg",sheetImg:"media/diya-carrier-arrival.jpg",url:"demos/diya-carrier/",cta:"Carry the diya",
  needs:"Best on a phone, with sound on. Clear a path of 3–6 m first. On Android in Chrome: tap Carry the diya, point at the floor and tap to place the mandir, hold the thali level until the diya is lit, then walk slowly to the mandir and tap Set it down. On iPhone: tap Open camera view and allow camera and motion access (turn the silent switch off for sound), then walk the number of steps shown. On a laptop: scan the QR code with your phone. Choose Easy (no wind), Medium or Hard.",
  desc:"A childhood game of balance, now in AR. A clay diya with a twisted cotton wick burns on a brass thali with rice, kumkum, haldi and marigolds, and you carry it to a little mandir on your own floor. Tilt the thali and oil spills over the low side (a spirit level shows how close you are). Move suddenly and the flame bends, wavers and can blow out, leaving a curl of smoke until you strike a match. On Medium and Hard, gusts of wind send marigold petals flying: turn your back to the wind to shield the flame. Set the diya down on the chowki and it lights the four waiting diyas as a temple bell rings. Everything is drawn and voiced live in the browser."},
 {id:"ar-portal",added:"2026-11-12",name:"AR Portal",board:"AR PORTAL",line:"A portal tears open on your floor: step through into a real 360° place, then look back at your own room",cat:"AR",also:["XR","Sound"],status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","WebXR","Web Audio"],
  gif:"media/ar-portal.gif",img:"media/ar-portal-cover.jpg",sheetImg:"media/ar-portal-arrival.jpg",url:"demos/ar-portal/",cta:"Open the portal",
  vr:"inventndiscover.com/demos/ar-portal",
  needs:"Best on a phone, with sound on. On Android in Chrome: tap Open portal in your room, point at the floor and tap to open the portal, then walk slowly through it and turn around. On iPhone: tap Open camera view (turn the silent switch off for sound), hold the portal in view, then tap Step in. On Meta Quest 2 or 3: point the controller at the floor and pull the trigger to open the portal, then walk through; A moves the portal, B or Y changes the world, X shows a performance readout. On a laptop: View in 3D, or scan the QR code with your phone. World ▸ switches between the four worlds. Please clear about 2 m of floor and watch your real surroundings while you walk.",
  desc:"A shimmering tear opens on your floor and grows into a doorway of light. Through it is somewhere else entirely: a night desert under the Milky Way in Namaqualand, South Africa; a frozen lake in the Italian Alps; a rainforest trail in South Africa; or a Japanese garden. Each world is a real 360° photograph, given depth with drifting dust, snow or pollen, soft light rays and fog at the edge. Walk through and the world wraps around you; turn back and the portal shows your own room. A film-style HUD scans for the floor, locks on and counts down the distance as you approach, and every sound, from the opening rumble to the hum and the whoosh as you cross, is made live in the browser. Photos: Rogland Clear Night and Ninomaru Teien by Greg Zaal, Lago d'Isola by Andreas Mischok, and Rainforest Trail by Dimitrios Savva and Jarod Guest, all from Poly Haven (CC0)."},
 {id:"green-diwali",added:"2026-11-05",name:"Green Diwali (हरित दीपावली)",board:"GREEN DIWALI",line:"Draw a rangoli, light diyas and set off sparklers, cones, spinners and a sky show in your own room: no smoke, no burns, no frightened pets",cat:"Civic",also:["AR","Sound"],status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","WebXR","Web Audio"],
  gif:"media/green-diwali.gif",img:"media/green-diwali-cover.jpg",sheetImg:"media/green-diwali-arrival.jpg",url:"demos/green-diwali/",cta:"Light up",
  needs:"Best on a phone, with sound on. On Android in Chrome: tap Light up your room, point at the floor and tap to place. On iPhone: tap Open camera view (turn the silent switch off for sound). On a laptop: View in 3D, or scan the QR code with your phone. Pick an item from the tray at the bottom; Undo removes the last thing you placed and Clear all starts again. For पॉप पॉप (bang snaps), hold your phone tight and flick it down; on iPhone, tap Allow when it asks about Motion. Choose Normal, Quiet or Pet-safe sound (no bangs). Please use it at home with some space around you, not while walking.",
  desc:"A Green Diwali in your own room. Draw a dot rangoli that sprinkles itself in coloured powder, set clay diyas and a brass samai around it, and light crackers that look real but are only light: a fountain cone, a spinner, crackling string crackers, a rocket from a bottle, a snake tablet whose ash snake curls out across the floor, and sky lanterns that drift away on the breeze. Pick पॉप पॉप and flick your phone at the floor to throw bang snaps, one at a time, or swing harder for a fistful. Hold a sparkler that comes out of your phone and write in the air with it, plant up to five more in little pots of sand, and light yours from a diya's flame. Then look up for a sky show of peonies, willows, rings and palms with a grand finale. No smoke, no burns, no noise for pets, babies and the elderly, and nothing that can land on a roof. Rocket model based on Fire Crackers by Ankitimation and brass samai based on Diya | Divli | Lamp by ShonkV (both CC BY 4.0, Sketchfab). Cracker sounds from Mixkit and Pixabay. Music by Mikhail Smusev from Pixabay. Everything else, from the toran to the sparks, is built in code."},
 {id:"worli-sea-link-drive",added:"2026-11-17",name:"Worli Sea Link Drive",board:"SEA LINK DRIVE",line:"Race from Bandra to Worli across the Sea Link at dusk, with nitro, a neon HUD and a ghost of your best run",cat:"XR",also:["Games"],status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR","Web Audio"],
  gif:"media/worli-sea-link-drive.gif",img:"media/worli-sea-link-drive-cover.jpg",sheetImg:"media/worli-sea-link-drive-aerial.jpg",url:"demos/worli-sea-link-drive/",cta:"Start driving",
  vr:"inventndiscover.com/demos/worli-sea-link-drive",
  needs:"Turn your sound on. On a laptop: pick a car, then ↑ / W gas, ↓ / S brake, ← → steer, Shift nitro, V change view, P autopilot, R radio, Space pause. In VR on Meta Quest 2 or 3: the trigger picks a car, A for time, weather and traffic, hold A and use the sticks to adjust your seat, B next mode. Best in a recent Chrome, Edge or Safari.",
  desc:"An illustrative, Madout-style drive from Bandra to Worli across Mahim Bay, past the toll plaza, under the cable-stayed pylons and on into Worli. Pick the red Doutrive '78 or the blue Kiri '86, hit Shift for a nitro boost (a game effect only: please drive within limits on real roads), and watch the neon HUD with radar and working mirrors. Set a time, then race the ghost car of your best run for a beat-your-time badge. Opens with a voiced neon crawl. Marine Drive and Bandra routes are coming soon. Not a surveyed map. Cars: Daniel Zhabotinsky and Comrade1280 on Sketchfab (CC BY 4.0). Music: Pixabay."},
 {id:"golden-gate-walk",added:"2026-11-10",name:"Golden Gate Walk",board:"GOLDEN GATE",line:"Walk the whole Golden Gate Bridge in morning fog or golden hour, in your browser or in VR",cat:"XR",also:["Sound"],status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR","Web Audio","Rocketbox"],
  gif:"media/golden-gate-walk.gif",img:"media/golden-gate-walk-cover.jpg",sheetImg:"media/golden-gate-walk-fog.jpg",url:"demos/golden-gate-walk/",cta:"Walk the bridge",
  vr:"inventndiscover.com/demos/golden-gate-walk",
  needs:"Turn your sound on. On a laptop: drag to look, W A S D to walk, Shift to walk briskly, R and L to switch sidewalks, P to jump to the plaza and N to the Marin end, F to fly, M for sound, H to hide the controls. In VR on Meta Quest 2 or 3: the left stick walks where your left hand points, the right stick turns, A for scene, time, weather and people, Y to cross to the other sidewalk, X for a performance readout. Best in a recent Chrome, Edge or Safari.",
  desc:"An artist's impression of the Golden Gate Bridge, walked end to end: from the Welcome Center plaza, past the South Tower, across the whole span. Choose morning fog rolling under the deck or warm golden hour, with gulls, foghorns and the Bay below. Switch on People mode to share the sidewalk with other walkers. Everything is generated in one web page; it is a digital creation, not a surveyed model. Walking characters: Microsoft Rocketbox Avatar Library (MIT License)."},
 {id:"mandapa-museum",added:"2026-11-03",name:"Mandapa Museum (मण्डप संग्रहालय)",board:"MANDAPA MUSEUM",line:"Walk a dark hall of real 3D-scanned Hindu sculptures that survived centuries, each lighting up as you come near, in your browser or in VR",cat:"XR",also:["Sound"],status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","WebXR","Web Audio","glTF-Transform"],
  gif:"media/mandapa-museum.gif",img:"media/mandapa-museum-cover.jpg",sheetImg:"media/mandapa-museum-visitor.jpg",url:"demos/mandapa-museum/",cta:"Enter the hall",
  vr:"inventndiscover.com/demos/mandapa-museum",
  needs:"Turn your sound on. On a laptop: W A S D or the arrow keys to walk, drag to look, Shift to go faster, click a lit sculpture to read its story, N and B for next and previous, L for Safe Light, M for sound, X for a performance readout. In VR on Meta Quest 2 or 3: the left stick walks where your left hand points, the right stick turns 30°, point at a lit sculpture and pull the index trigger to read its story, B or Y for next, A for Safe Light, X for the readout. Best in a recent Chrome, Edge or Safari.",
  desc:"A hall of survivors. Nineteen real Hindu sculptures, carved and cast between the 6th and 16th centuries and now in museums from Cleveland and Minneapolis to London and Kathmandu, stand in chronological order in a pitch-dark mandapa on an old wooden floor. Each waits on a granite pedestal beside an inscribed stone and lights up only as you come near. Many were broken in raids, defaced, buried or carried far from the temples they were made for; one was found in pieces in a village. Tap or point at a sculpture to read its story, a fact and a link to its museum record. Every piece is a museum 3D scan released as public domain (CC0) or under CC BY, credited inside. Flute: “Krishna Flute” by echoes_of_lumen on Pixabay."},
 {id:"mumbai-local",added:"2026-10-30",name:"Mumbai Local: First Ride",board:"MUMBAI LOCAL",line:"A hologram guide appears in your room and shows you how to ride a Mumbai local",cat:"Civic",also:["AR","Sound"],status:"Prototype",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","WebXR","Web Audio","Avaturn","Rhubarb Lip Sync"],
  gif:"media/mumbai-local.gif",img:"media/mumbai-local-cover.jpg",sheetImg:"media/mumbai-local-arrival.jpg",url:"demos/mumbai-local/",cta:"Meet Bhau",
  needs:"Best on a phone, with sound on. On Android in Chrome: tap View in your room, point at the floor and tap to place Bhau; tap Move or Size to change where and how big he stands. On iPhone: tap Open camera view (turn the silent switch off for sound). On a laptop: View in 3D, or scan the QR code with your phone. Tap ▶ to hear each of the five steps. Please use it at home, not on a platform or while walking.",
  desc:"First time on a Mumbai local? Bhau, a hologram guide in Mohit's own voice and likeness, rises out of a glowing circle in your room and walks you through five quick things: getting a ticket, reading the indicator board (is it fast or slow?), which coach to board, getting on and off safely, and what to do if anything ever feels wrong. Neon drawings appear as he speaks, captions run a few words at a time, a faint train rumbles in the background, and when he's done he says Shubh yatra and sinks back into the circle. The helpline numbers on screen (112, 139 and 1512) were checked against public sources on 30 October 2026; please confirm them before relying on them.",
  credit:'Avatar made with <a href="https://avaturn.me" target="_blank" rel="noopener">Avaturn (avaturn.me)</a>, modified.<br>Avaturn does not endorse this site.'},
 {id:"pumpkin-lane",added:"2026-10-27",name:"Pumpkin Lane",line:"Trick-or-treat down a lantern-lit lane in Rajouri Garden on Halloween night, in your browser or in VR",cat:"XR",also:["Games","Sound"],status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","WebXR","Web Audio"],
  gif:"media/pumpkin-lane.gif?v=2",img:"media/pumpkin-lane-cover.jpg",sheetImg:"media/pumpkin-lane-visitor.jpg",url:"demos/pumpkin-lane/",cta:"Walk the lane",
  vr:"inventndiscover.com/demos/pumpkin-lane",
  needs:"Turn your sound on. On a laptop: drag to look, W A S D or the arrow keys to walk, click a bell, a door or a bowl to ring or take a sweet, Settings and Safe Light at the top right, X for a performance readout. In VR on Meta Quest: the left stick walks, the right stick turns (or aims a teleport), the trigger rings a bell or takes a sweet, Y opens Settings, A switches Safe Light, hold B to exit and X shows the readout. Smooth movement with a comfort vignette, or teleport; you can play seated. Best in a recent Chrome, Edge or Safari.",
  desc:"Walk a housing-society lane in Rajouri Garden on Halloween night as one more trick-or-treater. Six houses are joining in: at a Treat house the door opens and a neighbour holds out a sweet, at a Trick house a neighbour on the balcony laughs, bats flutter out and a basket comes down on a rope. Ring the bells, collect your treats and meet the families on the same round, from witches, wizards and vampires to little superheroes and ghosts under bedsheets, who stop and wave and wish you Happy Halloween as you pass. A small ghost walks the lane beside you. Slide Treat and Trick to change the mood from warm and friendly to misty and quietly eerie, choose how dark the night is and how many neighbours are in costume, and switch on Safe Light for a brighter, quieter, flicker-free lane. It is eerie, never scary: no jump scares, nothing chases or touches you, and nothing appears behind you. Beyond the gate, a moonlit park and maidan wait at the end of the lane. The people and their animations are from the Microsoft Rocketbox Avatar Library, and the night sounds are generated in the page. Everything runs in one web page, with nothing to download.",
  thanks:"A big thank you for the voices to Sarah Bhardwaj, Fateh Oberoi, Aaliyaah Bhardwaj and Rekha Mahajan"},
 {id:"mars-sky",added:"2026-10-20",name:"Mars Sky",line:"Day, a blue sunset and the Milky Way from the surface of Mars, in your browser or in VR",cat:"XR",status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR"],
  gif:"media/mars-sky.gif",img:"media/mars-sky-cover.jpg",sheetImg:"media/mars-sky-visitor.jpg",url:"demos/mars-sky/",cta:"Look up",
  vr:"inventndiscover.com/demos/mars-sky",
  needs:"On a laptop or phone: drag to look, scroll or pinch to zoom, use the time slider or the Sunrise, Noon, Sunset and Night buttons, Find Earth to locate our planet, X for a performance readout and H to hide the controls. In VR on Meta Quest: the left stick moves time, B or Y jumps between sunrise, noon, sunset and night, A shows labels, the right stick turns and X shows the readout. Best in a recent Chrome, Edge or Safari.",
  desc:"Stand on the floor of Gale Crater, where NASA's Curiosity rover works, and watch a whole Martian day go by. The noon sky is dusty butterscotch over cracked pale bedrock, dark sand and angular basalt rocks, with Mount Sharp rising to the south. At sunset the glow around the Sun turns blue, as it really does on Mars, and a long twilight fades into a night sky of about 118,000 real catalogued stars and the Milky Way. The Sun, Earth, our Moon, Venus, Jupiter and Saturn sit where they really are seen from Mars on the chosen date, and Find Earth zooms in on the blue-white point of our planet with the Moon beside it. Phobos rises in the west and races across the sky in about four hours, going dark in Mars's shadow near midnight, while tiny Deimos drifts slowly east to west. Choose 7 June 2027, when the heart of the Milky Way passes overhead before Earth rises as a morning star, or today, when Earth is the evening star after a blue sunset. Run time at real speed or up to 3000 times faster. Everything runs in one web page, with nothing to download."},
 {id:"fish-in-a-jar",added:"2026-10-19",name:"Fish in a Jar",line:"See the world as a goldfish does, in your browser or in VR",cat:"XR",status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR","Web Audio"],
  gif:"media/fish-in-a-jar.gif",img:"media/fish-in-a-jar-cover.jpg",sheetImg:"media/fish-in-a-jar-visitor.jpg",url:"demos/fish-in-a-jar/",cta:"Enter the bowl",
  vr:"inventndiscover.com/demos/fish-in-a-jar",
  needs:"On a laptop: drag to look, V switches between the fish and the table, L changes the lens, M for sound, H to hide the controls. On a phone: drag to look and use the buttons. Call visitor brings someone in at once. In VR on Meta Quest: B or Y switches view, the right stick turns and X shows a performance readout. Best in a recent Chrome, Edge or Safari.",
  desc:"A round glass goldfish bowl on an oak table in a sunlit living room. Switch between sitting at the table and being the goldfish inside. From inside, the room is ray-traced through the water and the curved glass, so it bends and swims as you move, and looking up shows Snell's window: the whole room squeezed into one bright circle on the water surface. Visitors walk in through the archway, crouch until their eyes are level with the bowl, blink and smile at you. Slide how strongly water bends light (1.00 is air, with no bending at all), swap to a 180-degree photographer's fisheye lens, and set the swimming, the bubbles and the TV sound. Everything runs in one web page, with nothing to download."},
 {id:"honey-bee-flight",added:"2026-10-24",name:"Honey Bee Flight",line:"Be a honey bee in the Hanging Gardens on Malabar Hill, in your browser or in VR",cat:"XR",status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR","Web Audio"],
  gif:"media/honey-bee-flight.gif",img:"media/honey-bee-flight-cover.jpg",sheetImg:"media/honey-bee-flight-visitor.jpg",url:"demos/honey-bee-flight/",cta:"Take flight",
  vr:"inventndiscover.com/demos/honey-bee-flight",
  needs:"On a laptop: drag to look, F to fly yourself (W A S D, Space and Q to rise and sink, Shift faster), T for the guided tour, V for first or third person, R back to the hive, M for sound, H to hide the controls. On a phone: drag to look, tap Fly, two-finger drag to fly. In VR on Meta Quest: B switches tour and free flight, Y first or third person, the left stick flies where you point, the right stick turns and rises, A changes time and weather, X shows a performance readout. Best in a recent Chrome, Edge or Safari.",
  desc:"Be a honey bee in a garden inspired by the Hanging Gardens on Malabar Hill, Mumbai, built with the same trees, leaves and monsoon light as Malabar Hill Trail. Everything is at a bee's scale: marigolds stand as tall as a house, the lawn's grass brushes past like a field, and an old rain tree holds a wild honeycomb sixteen metres across, covered by a living curtain of giant honeybees that ripples in shimmering waves. Take the gentle guided tour from the hive past marigolds, sunflowers, cosmos, roses and petunias, once round a spiral tower of flowers, past the topiary elephant and under a bougainvillea arch, and home again; or fly the bee yourself, in first or third person. Other bees forage among the flowers and circle the comb, and a hive's hum grows as you come near. Everything runs in one web page, with nothing to download."},
/* Held back on purpose — not yet listed on the live site, pending Mohit's go-ahead:
 {id:"ocean-taal",added:"2026-10-20",name:"Ocean Taal",line:"A calm sea that ripples to a live tabla taal, in your browser or in VR",cat:"XR",status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR","Web Audio"],also:["Sound"],
  img:"media/ocean-taal-cover.jpg",sheetImg:"media/ocean-taal-visitor.jpg",url:"demos/ocean-taal/",cta:"Stand on the jetty",
  vr:"inventndiscover.com/demos/ocean-taal",
  needs:"On a laptop or phone: drag to look around, press Play for the tabla, pick a taal and layakari, X shows a performance readout, H hides the controls. In VR on Meta Quest: just turn your head; the taal keeps playing; X on a controller shows the same readout. Best in a recent Chrome, Edge or Safari.",
  desc:"Stand on a small wooden jetty at dusk over a calm sea. Press Play and a tabla plays a taal — a rhythmic cycle — using the same real recorded bols as Anunād, and every stroke sends a ring rippling outward across the water: a sharper ring from the dayan (right hand) strokes, a deeper one from the bayan (left hand), and the biggest from Dha and Dhin. Choose the taal (Keherwa, Dadra, Teentaal or Jhaptaal) and the layakari (speed), and watch the sea's colour and swell shift gently from a slow indigo calm to a brighter, more energetic turquoise as the pace rises. Nothing to walk to, nowhere to swim — just listen and watch the sea answer. Everything runs in one web page, with nothing to download."},
*/
 {id:"origami-jungle",added:"2026-10-15",name:"Origami Jungle",line:"A folded-paper hill-forest trek, in your browser or in VR",cat:"XR",status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR","Web Audio"],
  gif:"media/origami-jungle.gif",img:"media/origami-jungle-cover.jpg",sheetImg:"media/origami-jungle-sunrise.jpg",url:"demos/origami-jungle/",
  vr:"inventndiscover.com/demos/origami-jungle",
  needs:"On a laptop: drag to look, W A S D to walk anywhere, Shift to walk briskly, F to fly above the trees (Q and E change height), M for sound, T to replay the tour, H to hide the controls. On a phone: drag to look, two-finger drag to move. In VR on Meta Quest: the left stick walks where you point, the right stick turns, B or Y changes mode and X shows a performance readout. Best in a recent Chrome, Edge or Safari.",
  desc:"A hill forest made entirely of paper, inspired by the forests of Arunachal Pradesh. Every surface carries real paper grain and fibres; leaves and petals show the white back of origami paper; the hills are stacked sheets cut along contour lines and the mountains are cut-paper cards with white snow caps. The animals are folded, not modelled: tent-folded bodies, pleated trunks and snakes, V-folded legs, crease lines on every fold. A gentle guided trek leads down to a river of layered blue paper, across a living root bridge woven from the roots of two old figs, and up to a waterfall. The animals are somewhere new on every visit and keep turning up as you walk: barking deer, mithun, wild boar, a red panda, hoolock gibbons, great hornbills, a monitor lizard, a tiger, elephants, frogs, dragonflies and butterflies. Slide the time through the whole day: an orange paper sun rises from behind the mountains, then a full moon, twinkling stars, owls, bats, hanging snakes and fireflies. Trees are solid, so you walk around them, not through them. Clouds drift slowly, the fog runs from none to dense, and the river grows louder as you near it. Everything is generated in one web page, with nothing to download."},
 {id:"anunad-xr",added:"2026-10-11",name:"Anunād XR",line:"Stand inside the sound of the tabla, in your browser or in VR",cat:"XR",also:["Sound"],status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","WebXR","Web Audio"],
  gif:"media/anunad-xr.gif",img:"media/anunad-xr-cover.jpg",sheetImg:"media/anunad-xr-varna.jpg",url:"demos/anunad-xr/",cta:"Enter Anunād XR",
  vr:"inventndiscover.com/demos/anunad-xr",
  needs:"Turn your sound on. On a laptop or phone: press ▶ Vādan, drag to look around, and switch visuals with the buttons (or keys 1 to 6). In VR on Meta Quest: trigger plays or stops, grip or thumbstick left and right change the visual, thumbstick up and down changes the layakari, A or X changes the taal, B or Y changes the palette.",
  desc:"The VR companion to Anunād. You stand in a dark, open space while real tabla bols, played and recorded by Mohit, sound out the taal, and the light answers every stroke around you: rings ripple out and pass through you (Nāda), particles burst in every direction (Sṛishti), a ring of spectrum bars stands around you (Varṇa), petalled wheels turn ahead and overhead (Chakra), bands of light carry the waveform at eye level (Taraṅga) and a lattice wall ripples with each stroke (Yantra). Choose the taal, the layakari and a palette. You stay in one place, which keeps it comfortable in a headset. Everything runs in one web page, with nothing to download."},
 {id:"anunad",added:"2026-10-11",name:"Anunād (अनुनाद)",line:"Real tabla bols, drawn as they sound",cat:"Sound",status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Web Audio","Canvas 2D"],
  gif:"media/anunad.gif",img:"media/anunad-cover.jpg",sheetImg:"media/anunad-chakra.jpg",url:"demos/anunad/",cta:"Play Anunād",
  needs:"Turn your sound on and press ▶ Vādan to start. Pick a taal and a layakari (how many bols per beat), then switch between the six visuals and the colour palettes while it plays. Works on a laptop or phone in a recent Chrome, Edge or Safari.",
  desc:"An audio-reactive tabla visualizer. Real tabla bols, played and recorded by Mohit, sound out Keherwa, Dadra, Teentaal or Jhaptaal while the screen listens and responds to every stroke: ripples for Nāda, bursting particles for Sṛishti, a spectrum for Varṇa, a turning wheel for Chakra, a flowing wave for Taraṅga and a living grid for Yantra. Change the layakari from Ekgun up to Barahgun (twelve bols per beat), choose a palette, and colour the dāyān and bāyān strokes yourself. Everything runs in one web page, with nothing to download."},
 {id:"arashiyama-bamboo-grove",added:"2026-10-08",name:"Arashiyama Bamboo Grove",line:"A walk through Kyoto's bamboo forest, in your browser or in VR",cat:"XR",status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR","Web Audio"],
  gif:"media/arashiyama-bamboo-grove.gif",img:"media/arashiyama-bamboo-grove-cover.jpg",sheetImg:"media/arashiyama-bamboo-grove-path.jpg",url:"demos/arashiyama-bamboo-grove/",
  vr:"inventndiscover.com/demos/arashiyama-bamboo-grove",
  needs:"On a laptop: drag to look, W A S D to walk, Shift to walk briskly, F to fly above the canopy (Q and E change height), M for sound, T to replay the tour, H to hide the controls. On a phone: drag to look, two-finger drag to move. Best in a recent Chrome, Edge or Safari.",
  desc:"A gravel path runs between low wooden fences through the tall madake (timber) bamboo of Arashiyama in Kyoto. Wind sways the culms, mist hangs between them and shafts of light break through the canopy. Slide the time of day, mist, light, wind and season. It starts with a slow cinematic tour, then you walk or fly above the canopy. A small map shows the route. Everything is generated in one web page, with nothing to download."},
 {id:"malabar-hill-trail",added:"2026-10-06",name:"Malabar Hill Trail",line:"A monsoon forest walk above Mumbai, in your browser or in VR",cat:"XR",status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR","Web Audio"],
  gif:"media/malabar-hill-trail.gif",img:"media/malabar-hill-trail-cover.jpg",sheetImg:"media/malabar-hill-trail-skyline.jpg",url:"demos/malabar-hill-trail/",
  vr:"inventndiscover.com/demos/malabar-hill-trail",
  needs:"On a laptop: drag to look, W A S D to walk, Shift to walk briskly, F to fly above the trees, M for sound, T to replay the tour. On a phone: drag to look, two-finger drag to move. Best in a recent Chrome, Edge or Safari.",
  desc:"A 450-metre raised boardwalk winds through the forest canopy of Malabar Hill and ends on a viewing deck above the Arabian Sea, with Mumbai's towers rising out of the haze. Rain trees, banyans with hanging roots, palms and ferns; monsoon mist with sun shafts; kites circling overhead and live birdsong, rain and distant city hum. Slide the time of day, mist, cloud and rain. It starts with a slow cinematic tour, then you walk or fly. Everything is generated in one web page, with nothing to download."},
 {id:"tufani-samundar",added:"2026-10-01",name:"Tufani Samundar",line:"A real-time 3D storm ocean you can dive into, in VR too",cat:"XR",status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["WebGL 2","WebXR","Web Audio"],
  gif:"media/tufani-samundar.gif",img:"media/tufani-samundar-whale.jpg",sheetImg:"media/tufani-samundar-storm.jpg",url:"demos/tufani-samundar/",
  needs:"Best on a laptop or desktop with a recent Chrome, Edge or Safari. Older phones may not run it.",
  vr:"inventndiscover.com/demos/tufani-samundar",
  desc:"A force-10 storm at sea, simulated live in the browser. Dive under the waves to a coral reef with a humpback whale, sharks, manta rays, turtles and an octopus. Change the sea state, time of day, cloud and rain, switch on a dive torch, and hear sound made on the fly. Everything is generated in one web page, with nothing to download."},
 {id:"market-walkthrough",added:"2026-10-01",name:"Market Walkthrough Low Poly",line:"A walkable low-poly shopping plaza, in your browser or in VR",cat:"XR",status:"Concept",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Three.js","WebXR","Web Audio"],
  gif:"media/market-walkthrough.gif",img:"media/market-walkthrough-cover.jpg",sheetImg:"media/market-walkthrough-cover.jpg",url:"demos/market-walkthrough-low-poly/",
  vr:"inventndiscover.com/demos/market-walkthrough-low-poly",
  needs:"On a laptop: click to enter, walk with W A S D, look with the mouse, scroll to zoom, press T to change the time of day. Walk up to a display to lift and turn a product. Works best in a recent Chrome, Edge or Safari.",
  desc:"A low-poly shopping plaza you can walk around: a watch store, three boutiques and a restaurant, with traffic on the avenue, birds overhead, a city skyline on one side and mountains on the other. Slide from dawn to night and watch the city lights come on. In VR, pick up a product with the trigger to look at it up close."},
 {id:"kagaz-ki-kashti",added:"2027-01-06",name:"Kagaz ki Kashti",board:"KAGAZ KI KASHTI",line:"A neon, step-by-step paper boat to float in the monsoon rain",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/kagaz-ki-kashti.gif",video:"media/kagaz-ki-kashti-tutorial.mp4",poster:"media/kagaz-ki-kashti-poster.jpg",
  desc:"Thirteen steps turn one rectangle of paper, e.g. A4, into the kagaz ki kashti, the paper boat every Mumbai child floats in monsoon puddles: fold in half and open, fold in half again, fold the corners in, fold up both edges into a hat, pull it out into a diamond, fold the front and back layers up, pull the sides down and flatten, then pull the two top corners sideways and it opens into a boat. No glue, no cuts. A 91-second animated tutorial made with AI, the sixteenth in the origami series, traced from Mohit's own folds. Traditional model. Genuary 2027 Day 6: after the fold, set your boat in the rain at inventndiscover.com/genuary-2027/day-06/."},
 {id:"fortune-teller",added:"2026-12-30",name:"Fortune Teller",line:"A neon, step-by-step New Year fortune teller that opens to your 2027 wishes",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/fortune-teller.gif",video:"media/fortune-teller-tutorial.mp4",poster:"media/fortune-teller-poster.jpg",
  desc:"Ten steps turn one square sheet into a paper fortune teller for New Year's Eve: crease the diagonals, fold the corners to the centre twice, write eight wishes inside, then slide your fingers into the pockets and play. No glue, no cuts. A 75-second animated tutorial made with AI, the fifteenth in the origami series. Traditional model, also called a cootie catcher. Educational demo, made for learning."},
 {id:"santa",added:"2026-12-23",name:"Origami Santa",line:"A neon, step-by-step origami Santa with a floppy hat",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/santa.gif",video:"media/santa-tutorial.mp4",poster:"media/santa-poster.jpg",
  desc:"Seven steps turn one red-and-white square into Santa: fold the edges in for the hat, flop the tip over, fold the cheeks and beard behind, then draw his face and add a fluffy brim. No glue, no cuts. A 53-second animated tutorial made with AI, the fourteenth in the origami series. Educational demo, made for learning."},
 {id:"christmas-tree",added:"2026-12-16",name:"Christmas Tree",line:"A neon, step-by-step origami Christmas tree in its own pot",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/christmas-tree.gif",video:"media/christmas-tree-tutorial.mp4",poster:"media/christmas-tree-poster.jpg",
  desc:"Nine steps turn one green square into a Christmas tree in a white pot: crease the centre, fold the edges in, turn it over, fold the bottom up and down to make the pot, then decorate with garlands, baubles and a star. No glue, no cuts. A 61-second animated tutorial made with AI, the thirteenth in the origami series. Educational demo, made for learning."},
 {id:"lotus",added:"2026-12-09",name:"Lotus",line:"A neon, step-by-step origami lotus with three layers of petals",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/lotus.gif",video:"media/lotus-tutorial.mp4",poster:"media/lotus-poster.jpg",
  desc:"Twenty-three steps turn one square sheet into a lotus: crease it, fold the corners to the centre four times, tuck each corner and unfold it from under, open the second layer of petals, then turn the lotus sideways and unfold the third layer. Fold sequence based on a traditional lotus; instruction sheet by Mohit V. Bhardwaj."},
 {id:"paper-dart",added:"2026-12-01",name:"Paper Dart",line:"A neon, step-by-step paper plane that really flies",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/paper-dart.gif",video:"media/paper-dart-tutorial.mp4",poster:"media/paper-dart-poster.jpg",
  desc:"Seven flat folds turn one A4 sheet into a classic dart: crease the centre, fold the corners in, fold the edges in again for a sharp nose, fold in half, fold the wings down and open them level. No glue, no cuts. A 52-second animated tutorial made with AI, the eleventh in the origami series. Educational demo, made for learning."},
 {id:"ninja-star",added:"2026-11-18",name:"Ninja Star",line:"A neon, step-by-step origami shuriken folded from two squares",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/ninja-star.gif",video:"media/ninja-star-tutorial.mp4",poster:"media/ninja-star-poster.jpg",
  desc:"Two square sheets become two mirror-image units that lock together into a four-point ninja star: crease, fold the edges in, fold in half, angle the ends, fold the points, then cross the units and tuck each one's tips into the other's pockets. No glue, no cuts. An 84-second animated tutorial made with AI, the tenth in the origami series. Inspired by the traditional Japanese shuriken."},
 {id:"cat-face",added:"2026-11-11",name:"Cat Face",line:"A neon, step-by-step origami cat face with pointy ears",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/cat-face.gif",video:"media/cat-face-tutorial.mp4",poster:"media/cat-face-poster.jpg",
  desc:"Nine flat folds turn one square sheet into a cat face: fold a triangle, bring the corners down, fold the ears up and out, fold the top down, turn over, fold up the white muzzle, make a tiny nose and tuck the chin inside. No glue, no cuts. A 62-second animated tutorial made with AI, the ninth in the origami series. Great first model for kids."},
 {id:"samurai-helmet",added:"2026-11-04",name:"Samurai Helmet",line:"A neon, step-by-step origami samurai helmet (kabuto) you can wear",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/samurai-helmet.gif",video:"media/samurai-helmet-tutorial.mp4",poster:"media/samurai-helmet-poster.jpg",
  desc:"Ten flat folds turn one square sheet into a samurai helmet: fold a triangle, bring the corners in, lift the points, fold the horns outwards, fold the brim up twice, then crease and tuck the back layer inside. No glue, no cuts. A 71-second animated tutorial made with AI, the eighth in the origami series. Traditional Japanese model (kabuto)."},
 {id:"origami-box",added:"2026-10-28",name:"Origami Box",line:"A neon, step-by-step origami box you can use as a little basket",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/origami-box.gif",video:"media/origami-box-tutorial.mp4",poster:"media/origami-box-poster.jpg",
  desc:"Eleven steps turn one square sheet into an open box: crease the X and the halves, fold two corners to the centre, make a long strip, stand the walls, lift the ends, then tuck the tips inside so they meet in an X on the floor. No glue, no cuts. An 80-second animated tutorial made with AI, the seventh in the origami series, folded and photographed by Mohit."},
 {id:"origami-bunny",added:"2026-10-21",name:"Origami Bunny",line:"A neon, step-by-step origami bunny that stands on its own",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/origami-bunny.gif",video:"media/origami-bunny-tutorial.mp4",poster:"media/origami-bunny-poster.jpg",
  desc:"Fourteen steps turn one square sheet into a sitting bunny: fold a triangle, make a kite, squash both flaps, fold in half, flip up two ears, then crimp the head and tail so it stands on its own. No glue, no cuts. A 100-second animated tutorial made with AI, the sixth in the origami series. Diagrams: origami.me/rabbit."},
 {id:"paper-butterfly",added:"2026-10-12",name:"Paper Butterfly",line:"A neon, step-by-step origami butterfly with split lower wings",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/paper-butterfly.gif",video:"media/paper-butterfly-tutorial.mp4",poster:"media/paper-butterfly-poster.jpg",
  desc:"Eighteen folds turn one square sheet into a butterfly: crease, cupboard fold, squash both ends into a hexagon, swing two flaps down, narrow the lower wings, then pinch a pleat at the centre so the wings split. No glue, no cuts. A two-minute animated tutorial made with AI, the fifth in the origami series, traced from real folding photos."},
 {id:"3d-rocket",added:"2026-10-05",name:"3D Rocket",line:"A neon, step-by-step origami rocket that stands up on four legs",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/3d-rocket.gif",video:"media/3d-rocket-tutorial.mp4",poster:"media/3d-rocket-poster.jpg",
  desc:"Eighteen folds turn one square sheet into a 3D rocket: crease, collapse, narrow the body, then fold out four legs so it stands on its own, ready for launch. No glue, no cuts. A two-minute animated tutorial made with AI, the fourth in the origami series."},
 {id:"flapping-bird",added:"2026-10-05",name:"Flapping Bird",line:"A neon, step-by-step origami bird whose wings really flap",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/flapping-bird.gif",video:"media/flapping-bird-tutorial.mp4",poster:"media/flapping-bird-poster.jpg",
  desc:"Twelve steps turn one square sheet into a classic flapping bird, drawn as glowing line art. Hold the base of the neck, gently pull the tail, and the wings flap. About ten minutes, no glue. The third animated tutorial in the series, made with AI."},
 {id:"paper-heart",added:"2026-10-01",name:"Paper Heart",line:"A neon, step-by-step origami heart tutorial",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/paper-heart.gif",video:"media/paper-heart-tutorial.mp4",poster:"media/paper-heart-poster.jpg",
  desc:"Seven folds turn one square sheet into a heart, drawn as glowing line art. No glue, under five minutes. A short animated tutorial made with AI, the second in a series turning origami into screen-based lessons."},
 {id:"paper-fan",added:"2026-10-01",name:"Paper Fan",line:"A neon, step-by-step origami tutorial",cat:"Design",kind:"tutorial",status:"Live",makers:["Mohit Bhardwaj"],inst:"Real",tools:["Claude","Python","FFmpeg"],
  gif:"media/paper-fan.gif",video:"media/paper-fan-tutorial.mp4",poster:"media/paper-fan-poster.jpg",
  desc:"Eight folds, from a flat sheet to a finished fan, drawn as glowing line art. A one-minute animated tutorial made with AI, as part of a series turning origami into screen-based lessons."},
];

// Real posts from inventndiscover.com
const ARTICLES = [
 {title:"2025: A Year of Learning, Decoding Knowledge, and Gratitude",date:"2025-12-26",tag:"Reflection",url:"https://journal.inventndiscover.com/2025/12/26/2025-a-year-of-learning-decoding-knowledge-and-gratitude/"},
 {title:"Stanford University: Where Ideas Are Constantly in Motion",date:"2025-12-18",tag:"Education",url:"https://journal.inventndiscover.com/2025/12/18/stanford-university-where-ideas-are-constantly-in-motion/"},
 {title:"The Silicon Valley Soul: Reflecting on AI, Ethics, and Education at Santa Clara University",date:"2025-12-14",tag:"AI",url:"https://journal.inventndiscover.com/2025/12/14/the-silicon-valley-soul-two-months-reflecting-on-ai-ethics-and-education-at-santa-clara-university/"},
 {title:"San José State University: Business Innovation, AI, and XR in Action",date:"2025-12-10",tag:"XR",url:"https://journal.inventndiscover.com/2025/12/10/san-jose-state-university-business-innovation-ai-and-xr-in-action/"},
 {title:"Showcasing AR Innovation to N. Chandrasekaran and Ronnie Screwvala",date:"2025-12-04",tag:"XR",url:"https://journal.inventndiscover.com/2025/12/04/showcasing-ar-innovation-to-n-chandrasekaran-and-ronnie-screwvala/"},
 {title:"A Glimpse into Innovation at Northeastern University's Oakland Campus",date:"2025-12-02",tag:"Education",url:"https://journal.inventndiscover.com/2025/12/02/a-glimpse-into-innovation-at-northeastern-universitys-oakland-campus/"},
 {title:"Designing Tomorrow: The Research-First Imperative from UC Berkeley's XR Lab",date:"2025-11-27",tag:"XR",url:"https://journal.inventndiscover.com/2025/11/27/designing-tomorrow-the-research-first-imperative-from-uc-berkeleys-xr-lab/"},
 {title:"Learning by Design: Key Insights from Golden Gate University, San Francisco",date:"2025-11-25",tag:"Design",url:"https://journal.inventndiscover.com/2025/11/25/learning-by-design-key-insights-from-golden-gate-university-san-francisco/"},
 {title:"Fueling Innovation: Key Learnings from the University of San Francisco (USF) Immersion",date:"2025-11-18",tag:"Education",url:"https://journal.inventndiscover.com/2025/11/18/fueling-innovation-key-learnings-from-the-university-of-san-francisco-usf-immersion/"}
];
const ART_CAT = {Reflection:"#E3B77A",Education:"#E3B77A",AI:"#FFB23F",XR:"#9B7BFF",Design:"#FF6B5B"};

/* =========================================================
   2. DATES (always in Mumbai time, whatever the viewer's clock)
   ========================================================= */
const istDay = d=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
const TODAY = istDay(new Date());                       // "YYYY-MM-DD"
// Go-live time (STANDARD RULE, 25 Nov 2026): every weekly post goes live at 12:30 pm IST.
// liveAt turns an "added" value into the moment it goes live:
//   "2026-11-26"                → 26 Nov 2026, 12:30 IST (date only = 12:30 that day)
//   "2026-11-23T12:30:00+05:30" → used exactly as written (full date and time)
const liveAt = s=>Date.parse(s && s.length===10 ? s+"T12:30:00+05:30" : s);
// Scheduled demos: a demo whose go-live moment is still ahead stays off the site (cards, banner, board, search) until then.
// Example: added:"2026-11-26" appears at 12:30 IST on 26 Nov. The demo page itself is reachable by its address before then.
for(let i=DEMOS.length-1;i>=0;i--) if(DEMOS[i].added && liveAt(DEMOS[i].added)>Date.now()) DEMOS.splice(i,1);
const toUTC = s=>{const [y,m,d]=s.split("-").map(Number);return Date.UTC(y,m-1,d)};
const dayDiff = (a,b)=>Math.round((toUTC(a)-toUTC(b))/864e5);
const plusDays = (s,n)=>new Date(toUTC(s)+n*864e5).toISOString().slice(0,10);
const dowOf = s=>new Date(toUTC(s)).getUTCDay();
const DOW=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const fmtDay = s=>{const d=new Date(toUTC(s));return `${DOW[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`};
const rel = s=>{const n=dayDiff(s,TODAY);return n===0?"Today":n===1?"Tomorrow":fmtDay(s)};
const t12 = s=>{if(!s)return "";let [h,m]=s.split(":").map(Number);const ap=h>=12?"pm":"am";h=h%12||12;return m?`${h}:${String(m).padStart(2,"0")} ${ap}`:`${h} ${ap}`};

function buildEvent(e){
  const day=e.start.slice(0,10), time=e.start.length>10?e.start.slice(11,16):null;
  const at=Date.parse(`${day}T${time||"12:00"}:00+05:30`);
  const lastDay=e.endDate||day;
  return {...e,day,time,at,lastDay,expired:dayDiff(lastDay,TODAY)<0,status:e.status||"Published",verified:e.verified||"Checked on source page"};
}
let EVENTS = EVENTS_RAW.map(buildEvent);
let QUEUE = QUEUE_RAW.slice();
const LIVE = ()=>EVENTS.filter(e=>!e.expired);
const whenText = e=>e.time?`${t12(e.time)}${e.end?` – ${t12(e.end)}`:" onwards"}`:(e.timeNote||"Time on the event page");
const fmtRefreshed = ()=>{const d=new Date(REFRESHED);return new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit",timeZone:"Asia/Kolkata"}).format(d)+" IST"};

/* =========================================================
   3. STATE + HELPERS
   ========================================================= */
const state = {view:"home",f:{when:"all",area:"all",cat:"all",fmt:"all",cost:"all",aud:"all",q:""},sort:"date",understood:[],demoCat:"all",demoStatus:"all",submitKind:"event",submitted:null};
let saved = new Set();
try{ saved = new Set(JSON.parse(localStorage.getItem("id-saved")||"[]")); }catch(e){}
const persistSaved=()=>{try{localStorage.setItem("id-saved",JSON.stringify([...saved]))}catch(e){}};
const $ = s=>document.querySelector(s);
const esc = s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const hash = s=>{let h=0;for(const ch of s)h=(h*31+ch.charCodeAt(0))>>>0;return h};
const priceShort = e=>e.price===0?"Free":e.price==null?"Paid":`₹${e.price.toLocaleString("en-IN")}${e.priceNote&&e.priceNote.includes("to")?"+":""}`;
function toast(msg){const t=document.createElement("div");t.className="toast";t.setAttribute("role","status");t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),2800)}

/* Generated cover art: category colour + pattern + oversized word.
   Real photos replace this once organizers upload images. */
function cover(word,color,seed,opts={}){
  // A glow field: one light source in the category colour, a cooler fill light, a faint grid.
  const h=hash(seed), x=55+h%35, y=55+(h>>5)%35, x2=5+(h>>9)%30, y2=5+(h>>13)%25;
  const c2=["#3D8BFF","#8E7BFF","#FF7B5C","#36D1C4"][(h>>3)%4];
  return `<div class="cover" style="--c:${color};--c2:${c2};--x:${x}%;--y:${y}%;--x2:${x2}%;--y2:${y2}%" aria-hidden="true">
    ${opts.tag?`<span class="cover-tag">${esc(opts.tag)}</span>`:""}
    ${opts.flag?`<span class="cover-flag">${esc(opts.flag)}</span>`:""}
    ${opts.stamp?`<span class="stamp">${esc(opts.stamp)}</span>`:""}
    <span class="cover-word">${esc(word)}</span></div>`;
}
const saveBtn = id=>`<button class="save" data-save="${id}" aria-pressed="${saved.has(id)}" aria-label="${saved.has(id)?"Remove from saved":"Save event"}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h12v18l-6-4-6 4z"/></svg></button>`;
const freshLine = ()=>`<div class="fresh"><span class="live">Updated ${fmtRefreshed()}</span><span>Sources: Luma, Meetup, AllEvents</span><span>Refreshed daily</span></div>`;

/* =========================================================
   4. FILTERING
   ========================================================= */
function weekendRange(){const dow=dowOf(TODAY);const sat=dow===0?plusDays(TODAY,-1):plusDays(TODAY,6-dow);return [sat,plusDays(sat,1)]}
function matchWhen(e,w){
  const a=dayDiff(e.day,TODAY), b=dayDiff(e.lastDay,TODAY);   // event spans a..b days from today
  const within=(lo,hi)=>a<=hi&&b>=lo;
  if(w==="today")return within(0,0);
  if(w==="tomorrow")return within(1,1);
  if(w==="weekend"){const [s,u]=weekendRange();return within(dayDiff(s,TODAY),dayDiff(u,TODAY))}
  if(w==="week")return within(0,6);
  if(w==="next")return within(7,13);
  return true;
}
function filterEvents(f=state.f){
  const q=f.q.trim().toLowerCase();
  let list=LIVE().filter(e=>matchWhen(e,f.when)
    &&(f.area==="all"||e.area===f.area)
    &&(f.cat==="all"||e.cat===f.cat)
    &&(f.fmt==="all"||e.fmt===f.fmt)
    &&(f.cost==="all"||(f.cost==="free"?e.price===0:e.price!==0))
    &&(f.aud==="all"||e.aud.includes(f.aud)||e.aud.includes("Open to All"))
    &&(!q||[e.title,e.org,e.area,e.cat,e.desc,...e.tags].join(" ").toLowerCase().includes(q)));
  if(state.sort==="date")list.sort((a,b)=>a.at-b.at);
  if(state.sort==="free")list.sort((a,b)=>(a.price??1e9)-(b.price??1e9)||a.at-b.at);
  return list;
}
const AREAS=()=>[...new Set(EVENTS.map(e=>e.area))].sort();
const CATS=()=>[...new Set(EVENTS.map(e=>e.cat))].sort();

/* Sentence -> filters. In the full build Gemini does this step and
   returns the same shape; here simple keyword rules stand in for it. */
function parseSentence(text){
  const t=" "+text.toLowerCase()+" ", f={when:"all",area:"all",cat:"all",fmt:"all",cost:"all",aud:"all",q:""}, got=[];
  const has=(...w)=>w.some(x=>t.includes(x));
  if(has(" free "))          {f.cost="free";got.push("Free")}
  if(has("today","tonight")) {f.when="today";got.push("Today")}
  else if(has("tomorrow"))   {f.when="tomorrow";got.push("Tomorrow")}
  else if(has("weekend"))    {f.when="weekend";got.push("This weekend")}
  else if(has("next week"))  {f.when="next";got.push("Next week")}
  else if(has("this week"))  {f.when="week";got.push("Next 7 days")}
  const cats=[["AI",[" ai ","agent","machine learning"," ml ","llm"]],["XR",[" xr "," vr "," ar ","webxr","immersive"]],["UX",[" ux ","usability"]],["Design",["design","figma"]],["Startup",["startup","founder","legal"]],["Tech",["hack","drone","robot","hardware","code","coding","javascript"," js ","security","cyber"]],["Art",[" art","exhibition"]],["Climate",["climate","clean","beach","volunteer","mangrove"]],["Culture",["culture","film","philosophy"]]];
  for(const [c,words] of cats){ if(words.some(w=>t.includes(w))){f.cat=c;got.push(c);break} }
  for(const a of AREAS()){ const key=a.toLowerCase().replace(/ (east|west)$/,""); if(key!=="mumbai"&&t.includes(key)){f.area=a;got.push(a);break} }
  if(has("online")){f.fmt="Online";got.push("Online")}
  for(const [a,w] of [["Student","student"],["Developer","developer"],["Founder","founder"],["Professional","professional"]]) if(t.includes(w)&&!(a==="Founder"&&f.cat==="Startup")){f.aud=a;got.push("For "+a.toLowerCase()+"s");break}
  if(!got.length)f.q=text.trim();
  return {f,got};
}
function runSentence(text){const {f,got}=parseSentence(text);state.f=f;state.understood=got;state.sort="date";go("discover")}

/* =========================================================
   5. VIEWS
   ========================================================= */
/* Card cover as a dot-matrix display: three cells, each value highlighted. */
function matrix(cells,color,seed){
  // cells: [{k,v,cls,span}] ; first row two cells, second row one wide cell
  return `<div class="mx" style="--c:${color};--sx:${20+hash(seed)%60}%" aria-hidden="true">${cells.map(c=>`<div class="mx-cell ${c.span?"wide":""}"><span class="mx-k">${esc(c.k)}</span><span class="mx-v ${c.cls||""}" style="--n:${Math.max(3,String(c.v).replace(/<[^>]+>/g,"").length)}">${c.v}</span>${c.note?`<span class="mx-note">${esc(c.note)}</span>`:""}</div>`).join("")}</div>`;
}
function eventCard(e){
  const running=e.lastDay!==e.day&&dayDiff(e.day,TODAY)<0;
  const day=running?"On now":rel(e.day), time=running?`Until ${fmtDay(e.lastDay)}`:(e.time?t12(e.time):"Time TBA");
  const entry=e.price===0?"Free":priceShort(e);
  const mxHTML=matrix([
    {k:"Category",v:esc(e.cat),cls:"cat"},
    {k:"Entry",v:esc(entry),cls:e.price===0?"free":"paid",note:e.access==="approval"?"Apply to attend":""},
    {k:"When",v:`${esc(day)}<b>${esc(time)}</b>`,cls:"when",span:1}
  ],CAT[e.cat].c,e.id);
  return `<article class="card">
    <button class="cover-link" data-open-event="${e.id}" aria-label="Open ${esc(e.title)}">${mxHTML}</button>
    <div class="card-body">
      <h3><a href="#discover" data-open-event="${e.id}" style="text-decoration:none">${esc(e.title)}</a></h3>
      <div class="meta"><span>${esc(e.area)}</span><span class="sep">/</span><span>${esc(e.org)}</span></div>
      <div class="card-foot">
        <span class="src">via ${esc(e.src)}</span>${saveBtn(e.id)}
      </div>
    </div></article>`;
}
// Posting date on a demo card, e.g. added:"2026-12-22" -> " · 22 Dec 2026". Uses the date part only (IST day).
// dateLabel("2026-12-17") -> "17 Dec 2026"  (used on demo, tutorial, tool and story cards)
function dateLabel(added){
  const [y,m,day]=added.slice(0,10).split("-").map(Number);
  return `${day} ${"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[m-1]} ${y}`;
}
function postedOn(d){ return d.added?` <span class="posted">· ${dateLabel(d.added)}</span>`:""; }
// "New" tag only for demos posted in the last 15 days.
// Example: posted 10 Dec -> "New" until 25 Dec at 12:30 IST, then no tag.
const isNewDemo=d=>!!d.added&&(Date.now()-liveAt(d.added))/864e5<=15;
function demoCard(d){
  const mxHTML=matrix([
    {k:"Category",v:esc([d.cat,...(d.also||[])].join(" · ")),cls:"cat"},
    {k:"Stage",v:esc(d.status),cls:d.status==="Live"?"free":"paid"},
    {k:"Built with",v:esc(d.tools.join(" · ")),cls:"when small",span:1}
  ],CAT[d.cat].c,d.id);
  const pic=d.gif||d.img;
  const coverHTML=pic?`<div class="demo-gif"><img src="${pic}" alt="${esc(d.name)}: ${esc(d.line)}" loading="lazy" width="400" height="250"><span class="play" aria-hidden="true">${d.url?"▶ Try it":"▶ Watch"}</span></div>`:mxHTML;
  return `<article class="card">
    <button class="cover-link" data-open-demo="${d.id}" aria-label="Open ${esc(d.name)}">${coverHTML}</button>
    <div class="card-body">
      <h3><a href="#invent" data-open-demo="${d.id}" style="text-decoration:none">${esc(d.name)}</a></h3>
      <p style="margin:0;color:var(--ink2);font-size:14px">${esc(d.line)}</p>
      <div class="card-foot"><span class="src">${esc(d.makers.join(", "))}${postedOn(d)}</span>${d.inst==="Example"?'<span class="tag sample">Example</span>':isNewDemo(d)?'<span class="tag new">New</span>':''}</div>
    </div></article>`;
}
function articleRow(a){
  const d=new Date(a.date);
  return `<a class="rowitem" href="${a.url}" target="_blank" rel="noopener">
    ${cover(a.tag,ART_CAT[a.tag]||"#C7A36F",a.url,{})}
    <div><div class="label">${esc(a.tag)} · ${d.getDate()} ${ARR_MON[d.getMonth()]} ${d.getFullYear()}</div><h3>${esc(a.title)}</h3></div>
    <span class="arrow">Read on the blog ↗</span></a>`;
}
// Organiser names differ a little between sites (the event says "GrowSphere", the community is
// "GrowSphere Community"), so we compare loosely: equal, or one is the other plus extra words.
const sameOrg=(a,b)=>{ a=(a||"").toLowerCase().trim(); b=(b||"").toLowerCase().trim();
  return !!a && !!b && (a===b || a.startsWith(b+" ") || b.startsWith(a+" ")); };
// ---------------------------------------------------------------- TOP COMMUNITIES (home page)
// Hand-picked design and tech communities in Mumbai. Every number comes from the page in `src`,
// read on the CHECKED date. Don't guess: if a figure can't be verified, leave it out of `stats`.
// Only facts from 2025 onwards: no founding years or events older than that, and drop groups with nothing since.
// The row shows 5 at a time. Which 5 changes every day, and the arrows show the others.
const TOPC_CHECKED = "17 Oct 2026";
const TOP_COMMUNITIES = [
  {name:"AWS User Group Mumbai", cat:"Tech", area:"Cloud", url:"https://www.meetup.com/awsugmum/", src:"https://www.meetup.com/awsugmum/",
   stats:[["9,661","members"],["80","events so far"]], hl:"Runs the yearly AWS Community Day Mumbai; the 2026 edition was on 17 Oct at Nesco, Goregaon."},
  {name:"GDG MAD Mumbai", cat:"Tech", area:"Google developers", url:"https://gdg.community.dev/gdg-mad/", src:"https://sessionize.com/devfest-mumbai-2026",
   stats:[["15,491","members"]], hl:"Co-runs DevFest Mumbai with GDG Cloud Mumbai, the city's big community tech day. DevFest Mumbai 2026: 5 Dec."},
  {name:"Friends of Figma Mumbai", cat:"Design", area:"Product design", url:"https://friends.figma.com/mumbai", src:"https://friends.figma.com/mumbai",
   stats:[["6,070","members"]], hl:"Figma's official Mumbai community. Recent: the Config 2026 watch party (in person and online) and Out of Office #2: The Art Trail (Aug 2026)."},
  {name:"Mumbai Meets AI", cat:"AI", area:"AI builders", url:"https://www.meetup.com/mumbai-meets-ai/", src:"https://luma.com/t7ifye5x",
   stats:[["6","editions"],["83","at the latest"]], hl:"Builders, engineers and founders meet for a talk, a fireside chat and networking."},
  {name:"IxDF Mumbai", cat:"UX", area:"Interaction design", url:"https://ixdf.org/local-group/asia/india/mumbai", src:"https://ixdf.org/local-group/asia/india/mumbai",
   stats:[["#3","IxDF group in India"]], hl:"The Interaction Design Foundation's Mumbai group. Recent: Asia Community Connect (Apr 2026); next: Design Futures, 30 Oct."},
  {name:"FOSS United Mumbai", cat:"Tech", area:"Open source", url:"https://fossunited.org/c/mumbai", src:"https://www.fossunited.org/c/mumbai/mar25",
   stats:[["83","at one 2025 meetup"]], hl:"Monthly free and open-source software meetups, often run with Mumbai's Python community (MumPy)."},
  {name:"Haxnation Mumbai", cat:"Tech", area:"Security", url:"https://luma.com/5cxqmf5p", src:"https://luma.com/ylu7wd2b",
   stats:[], hl:"Free security meetups on attack and defence, co-hosted with Hack The Box Mumbai."},
  {name:"The Operators Collective", cat:"AI", area:"Product leaders", url:"https://luma.com/6igqwui2", src:"https://luma.com/6igqwui2",
   stats:[], hl:"Curated in-person sessions for product leaders and operators."}
];
const TOPC_PER = 5;
let topcPage = null;   // which group of 5 is showing; starts from today's date
function topcPages(){ return Math.ceil(TOP_COMMUNITIES.length/TOPC_PER); }
function topCard(c){
  const col=(CAT[c.cat]||CAT.Tech).c, next=LIVE().filter(e=>sameOrg(e.org,c.name)).sort((a,b)=>a.at-b.at)[0];
  return `<article class="comm topc-card" style="--c:${col}">
    <div><h3>${esc(c.name)}</h3><div class="label">${esc(c.cat)} · ${esc(c.area)}</div></div>
    ${c.stats.length?`<div class="topc-stats">${c.stats.map(([v,l])=>`<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("")}</div>`:""}
    <p>${esc(c.hl)}</p>
    ${next?`<p class="topc-next"><span class="label">Next</span> <a href="#discover" data-open-event="${next.id}">${esc(next.title)}</a> · ${rel(next.day)}</p>`:""}
    <div class="topc-foot"><a class="btn ghost small" href="${c.url}" target="_blank" rel="noopener">Visit ↗</a><a class="topc-src" href="${c.src}" target="_blank" rel="noopener" title="Where these figures come from">Source</a></div>
  </article>`;
}
function topCommunitiesHTML(){
  const n=topcPages();
  if (topcPage===null) topcPage=n?Math.floor(Date.parse(TODAY+"T00:00:00Z")/864e5)%n:0;   // a new group each day
  const list=TOP_COMMUNITIES.slice(topcPage*TOPC_PER, topcPage*TOPC_PER+TOPC_PER);
  return `<div class="topc-row">${list.map(topCard).join("")}</div>
    <div class="topc-bar"><span class="label">Figures from the source linked on each card, checked ${TOPC_CHECKED}</span>
    ${n>1?`<span class="topc-nav"><button type="button" class="topc-btn" data-topc="-1" aria-label="Previous communities">‹</button><span class="label">${topcPage+1} / ${n}</span><button type="button" class="topc-btn" data-topc="1" aria-label="More communities">›</button></span>`:""}</div>`;
}
document.addEventListener("click",ev=>{
  const b=ev.target.closest("[data-topc]"); if(!b) return;
  const n=topcPages(); topcPage=((topcPage+ +b.dataset.topc)%n+n)%n;
  const box=document.getElementById("topc"); if(box) box.innerHTML=topCommunitiesHTML();
});
function commCard(c){
  const col=CAT[c.cats[0]].c;
  const next=LIVE().filter(e=>sameOrg(e.org,c.org)||sameOrg(e.org,c.name)).sort((a,b)=>a.at-b.at)[0];
  return `<article class="comm" style="--c:${col}">
    <div class="comm-top"><div><h3>${esc(c.name)}</h3><div class="label">${esc(c.area)}</div></div></div>
    <p>${esc(c.focus)}</p>
    <dl class="kv"><dt>Topics</dt><dd>${c.cats.map(esc).join(", ")}</dd>
    ${next?`<dt>Next</dt><dd><a href="#discover" data-open-event="${next.id}">${esc(next.title)}</a> · ${rel(next.day)}</dd>`:""}</dl>
    <div style="margin-top:auto"><a class="btn ghost small" href="${c.url}" target="_blank" rel="noopener">Visit their page ↗</a></div>
  </article>`;
}

/* ---------- JUST ARRIVED: a Mumbai-station style board of what's new ----------
   Every demo, tool and tutorial carries an "added" date. The board picks the newest
   item of each type (tool, origami, VR, interview) from the last NEW_DAYS days,
   newest first. Nothing to switch off by hand: old items simply drop off. */
const NEW_DAYS=30;
// Interviews live on the blog. For now they are listed here; later the 3-hourly refresh can read the blog's feed.
const INTERVIEWS=[
 {id:"iv-pushkaran",name:"Pushkaran Vaid",board:"PUSHKARAN VAID",added:"2026-12-12",url:"https://journal.inventndiscover.com/2026/12/12/pushkaran-vaid-decade-of-lutherie/"},
 {id:"iv-namit",name:"Namit Kapoor",board:"NAMIT KAPOOR",added:"2026-11-07",url:"https://journal.inventndiscover.com/2026/11/07/namit-kapoor-chekout-ai-closing-the-intent-gap/"},
 {id:"iv-carlo",name:"Carlo Edoardo Ferraris",board:"CARLO FERRARIS",added:"2026-10-07",url:"https://journal.inventndiscover.com/2026/02/23/ai-agents-in-design-part-3-carlo-edoardo-ferraris-on-ai-that-fits-human-nature/"},
 {id:"iv-patrick",name:"Patrick Henz",board:"PATRICK HENZ",added:"2026-10-07",url:"https://journal.inventndiscover.com/2026/02/05/ai-agents-in-design-part-2-patrick-henz-on-ethics-governance-and-keeping-humans-in-charge/"},
 {id:"iv-kumar",name:"Kumar Gaurav",board:"KUMAR GAURAV",added:"2026-10-07",url:"https://journal.inventndiscover.com/2026/01/31/ai-agents-in-design-part-1-kumar-gaurav-on-designing-for-intent/"}
];
const ARR_TYPES=[["ar","AR","#2EE6C8"],["tool","TOOL","#A58BFF"],["origami","ORIGAMI","#46D69A"],["vr","VR","#3D9BFF"],["sound","SOUND","#FF9F5A"],["story","DISCOVER","#FF7BB8"],["interview","INTERVIEW","#FFB547"]];
function arrivals(){
  const now=Date.now(), fresh=x=>x.added&&(now-liveAt(x.added))/864e5<=NEW_DAYS;
  const pool=[
    ...TOOLS.filter(t=>toolIsLive(t)&&fresh(t)).map(t=>({type:"tool",title:t.board||t.name,added:t.added,href:t.url})),
    ...DEMOS.filter(d=>d.kind==="tutorial"&&fresh(d)).map(d=>({type:"origami",title:d.name,added:d.added,open:d.id})),
    // AR (phone camera) and VR (headset) get separate rows; a demo filed under AR never shows as VR
    ...DEMOS.filter(d=>d.kind!=="tutorial"&&(d.cat==="AR"||(d.also||[]).includes("AR"))&&fresh(d)).map(d=>({type:"ar",title:d.board||d.name,added:d.added,open:d.id})),
    ...DEMOS.filter(d=>d.kind!=="tutorial"&&!(d.cat==="AR"||(d.also||[]).includes("AR"))&&(d.cat==="XR"||(d.also||[]).includes("XR"))&&fresh(d)).map(d=>({type:"vr",title:d.board||d.name,added:d.added,open:d.id})),   // board: short name (15 chars max) for long demo titles
    // Sound demos that are neither AR nor VR get their own row (17 Dec 2026)
    ...DEMOS.filter(d=>d.kind!=="tutorial"&&d.cat==="Sound"&&!(d.also||[]).some(c=>c==="AR"||c==="XR")&&fresh(d)).map(d=>({type:"sound",title:d.board||d.name,added:d.added,open:d.id})),
    // Discover stories took the fourth row (26 Oct 2026). Only stories already live (go-live time passed).
    ...STORIES.filter(x=>Date.parse(x.added)<=now&&fresh(x)).map(x=>({type:"story",title:x.board||x.title,added:x.added,href:x.url})),
    // Interviews are back (7 Nov 2026) as their own row next to Discover; they show for 30 days like everything else
    ...INTERVIEWS.filter(fresh).map(v=>({type:"interview",title:v.board||v.name,added:v.added,href:v.url,ext:1}))
  ];
  // newest of each type, then the rows newest first
  const best={}; for(const it of pool){ if(!best[it.type]||liveAt(it.added)>liveAt(best[it.type].added)) best[it.type]=it; }
  return Object.values(best).sort((a,b)=>liveAt(b.added)-liveAt(a.added));
}
const ARR_MON=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
function arrivalsHTML(){
  const rows=arrivals(); if(!rows.length) return "";
  const W=15; // characters on the flap display (longest name today: PAPER BUTTERFLY)
  return `<div class="arrivals" role="region" aria-label="Just arrived on Invent + Discover">
    <div class="arr-head"><b>JUST ARRIVED</b><span class="arr-live"><i></i>NEW</span></div>
    ${rows.map((it,i)=>{
      const T=ARR_TYPES.find(t=>t[0]===it.type), txt=it.title.toUpperCase().slice(0,W).padEnd(W," "), d=new Date(it.added.length===10?it.added+"T12:00:00":it.added);   // read YYYY-MM-DD as that calendar day everywhere (plain "YYYY-MM-DD" is UTC midnight = previous day in the Americas)
      const attrs=it.open?`href="#" data-open-demo="${it.open}"`:`href="${it.href}"${it.ext?' target="_blank" rel="noopener"':""}`;
      return `<a class="arr-row" ${attrs} style="--c:${T[2]};--i:${i}" aria-label="New ${T[1].toLowerCase()}: ${esc(it.title)}">
        <span class="arr-pf">P${i+1}</span><span class="arr-type">${T[1]}</span>
        <span class="flap" data-final="${esc(txt)}" aria-hidden="true">${[...txt].map(ch=>`<span>${ch===" "?"&nbsp;":esc(ch)}</span>`).join("")}</span>
        <span class="arr-date">${String(d.getDate()).padStart(2,"0")} ${ARR_MON[d.getMonth()]}</span></a>`;
    }).join("")}
    <div class="arr-foot">New on the site in the last ${NEW_DAYS} days · tap a row</div>
  </div>`;
}
// The flip: every character tumbles through random letters, then settles; rows and letters start a little apart.
function flipArrivals(){
  const box=document.querySelector(".arrivals"); if(!box) return;
  if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const POOL="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  box.querySelectorAll(".flap").forEach((f,row)=>{
    const fin=[...f.dataset.final], cells=[...f.children];
    cells.forEach(c=>c.innerHTML="&nbsp;");             // start every tile blank, then flip in
    cells.forEach((c,k)=>{
      if(fin[k]===" ") return;
      let n=5+Math.floor(Math.random()*6)+k;           // how many flips before it lands
      const step=()=>{ c.classList.remove("flip"); void c.offsetWidth; c.classList.add("flip");
        if(--n<=0){ c.textContent=fin[k]; return; }
        c.textContent=POOL[Math.floor(Math.random()*POOL.length)]; setTimeout(step,55); };
      setTimeout(step,250+row*180+k*22);
    });
  });
}

let boardOpen=false;
function boardHTML(){
  const now=Date.now();
  const rows=LIVE().filter(e=>e.time?e.at>now:dayDiff(e.day,TODAY)>=0).sort((a,b)=>a.at-b.at).slice(0,7);
  const first=rows[0];
  return `<div class="board ${boardOpen?"open":""}" role="region" aria-label="Next events in Mumbai">
    <button class="board-toggle" id="boardToggle" aria-expanded="${boardOpen}" aria-controls="boardRows">
      <span class="bt-top"><b>MUMBAI · NEXT UP</b><span id="clock" class="num"></span></span>
      <span class="bt-next">${first?`<span class="t num">${first.time||"TBA"}</span><span class="day">${DOW[dowOf(first.day)].toUpperCase()}</span><span class="ev">${esc(first.title)}</span>`:`<span class="ev">No upcoming events</span>`}
        <span class="bt-more">${rows.length>1?`+${rows.length-1} more`:""}<svg class="chev" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></span></span>
    </button>
    <div class="board-rows" id="boardRows"><div class="board-inner">
    ${rows.map((e,i)=>`<button class="board-row" data-open-event="${e.id}" style="--i:${i}" tabindex="${boardOpen?0:-1}">
      <span class="t num">${e.time||"TBA"}</span><span class="day">${DOW[dowOf(e.day)].toUpperCase()}</span><span class="ev">${esc(e.title)}</span><span class="area">${esc(e.area)}</span></button>`).join("")}
    <div class="board-foot">Updated ${fmtRefreshed()} · tap a row</div></div></div></div>`;
}
function toggleBoard(){
  boardOpen=!boardOpen;
  const bd=document.querySelector(".board");if(!bd)return;
  bd.classList.toggle("open",boardOpen);
  $("#boardToggle").setAttribute("aria-expanded",boardOpen);
  bd.querySelectorAll(".board-row").forEach(r=>r.tabIndex=boardOpen?0:-1);
}
function sealinkSVG(){
  // Bandra–Worli Sea Link, drawn from numbers: two towers with fanned cables.
  const W=1200,deck=150,towers=[[470,24],[790,40]];let p="";
  for(const [x,top] of towers){
    p+=`<path d="M${x-7} ${deck+22}L${x-3} ${top}L${x+3} ${top}L${x+7} ${deck+22}" fill="none" stroke="currentColor" stroke-width="2"/>`;
    for(let i=1;i<=11;i++){const y=top+6+i*3.2,off=i*26;p+=`<path d="M${x} ${y}L${x-off} ${deck}M${x} ${y}L${x+off} ${deck}" stroke="currentColor" stroke-width=".8" opacity=".75"/>`}
  }
  p+=`<path d="M0 ${deck}H${W}" stroke="currentColor" stroke-width="2.5"/>`;
  for(let x=40;x<W;x+=64)p+=`<path d="M${x} ${deck}V${deck+22}" stroke="currentColor" stroke-width="1.5" opacity=".6"/>`;
  for(let i=0;i<3;i++)p+=`<path d="M0 ${deck+30+i*8}H${W}" stroke="currentColor" stroke-width="1" stroke-dasharray="${14+i*6} ${10+i*4}" opacity="${.35-i*.08}"/>`;
  return `<svg class="sealink" viewBox="0 0 ${W} 200" role="img" aria-label="Line drawing of the Bandra–Worli Sea Link">${p}</svg>`;
}

/* ---------- From X: AI & Tech ----------
   signals.json is refreshed once a day. Each post is summarised in our own words
   and links to the original on X; the detail panel shows X's official embed. */
const SIG = (window.__SIGNALS&&Array.isArray(window.__SIGNALS.SIGNALS)) ? window.__SIGNALS : {REFRESHED:null,SIGNALS:[]};
const SIGNALS = SIG.SIGNALS.filter(p=>p&&p.url&&/^https:\/\/(x|twitter)\.com\//.test(p.url)).sort((a,b)=>Date.parse(b.posted)-Date.parse(a.posted));
const XCOL={AI:"#FFB23F",Models:"#9B7BFF","Open models":"#3DDC97",Research:"#4DA3FF",Tech:"#6FA8FF",India:"#FF7B5C",Policy:"#E3B77A",XR:"#9B7BFF",Design:"#FF6B5B"};
const agoShort = iso=>{const m=Math.max(1,Math.round((Date.now()-Date.parse(iso))/6e4));return m<60?`${m}m`:m<1440?`${Math.round(m/60)}h`:`${Math.round(m/1440)}d`};
const xLogo='<svg class="xlogo" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.8 3h3.1l-6.8 7.8L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.6z"/></svg>';
function xCard(p){
  const init=(p.name||p.handle).replace(/[^A-Za-z0-9 ]/g,"").split(" ").filter(Boolean).map(w=>w[0]).join("").slice(0,2).toUpperCase();
  const k=(p.kind||"").toLowerCase();
  return `<button class="xpost" data-open-x="${esc(p.id)}" aria-label="Post by ${esc(p.name)}: ${esc(p.summary)}">
    <span class="xhead"><span class="xav" style="--c:${XCOL[p.topic]||"#6FA8FF"}">${esc(init)}</span><span class="xwho"><b>${esc(p.name)}</b><span>@${esc(p.handle)} · ${agoShort(p.posted)}</span></span>${xLogo}</span>
    <p class="xtext">${esc(p.summary)}</p>
    <span class="xfoot"><span style="display:flex;gap:6px;align-items:center"><span class="xkind ${k}">${esc(p.kind||"Post")}</span><span>${esc(p.topic||"")}</span></span><span>View post ›</span></span>
  </button>`;
}
const xFresh = ()=>SIG.REFRESHED?`<div class="fresh"><span class="live">Updated ${agoShort(SIG.REFRESHED)} ago</span><span>Summaries in our words, linked to the original posts</span><span>Refreshed daily</span></div>`:"";
function xSection(limit){
  if(!SIGNALS.length)return "";
  return `<section class="block"><div class="wrap">
    <div class="sec-head"><div><h2 class="sec-title">From X: AI &amp; Tech</h2><p class="sec-sub">What labs, builders and reporters are posting about right now.</p><div style="margin-top:10px">${xFresh()}</div></div>${limit?`<a class="more" href="#insights" data-go="insights">All posts</a>`:""}</div>
    <div class="xgrid">${SIGNALS.slice(0,limit||SIGNALS.length).map(xCard).join("")}</div>
  </div></section>`;
}
function xSheet(id){
  const p=SIGNALS.find(x=>x.id===id);if(!p)return;
  const tweetUrl=p.url.replace("://x.com/","://twitter.com/");
  openSheet(`<div class="sheet-body" style="padding-top:60px">
    <div class="xhead">${xCard(p).match(/<span class="xav"[\s\S]*?<\/span><\/span>/)[0]}</div>
    <h2 style="font-size:22px;line-height:1.35;letter-spacing:-.02em">${esc(p.summary)}</h2>
    <div class="note">Our summary. The original post is below${p.kind==="Leak"?"; this is an unconfirmed report":""}.</div>
    <div class="xembed" id="xembed"><blockquote class="twitter-tweet" data-theme="dark" data-dnt="true"><a href="${esc(tweetUrl)}">Loading the post from X…</a></blockquote></div>
    <a class="btn taxi" href="${esc(p.url)}" target="_blank" rel="noopener">Open on X ↗</a>
  </div>`,`Post by ${p.name}`);
  // X's official embed script turns the blockquote into the real post
  if(window.twttr&&twttr.widgets){twttr.widgets.load(document.getElementById("xembed"))}
  else if(!document.getElementById("twjs")){const s=document.createElement("script");s.id="twjs";s.async=true;s.src="https://platform.twitter.com/widgets.js";document.body.appendChild(s)}
}

let insightsOpen=false;
let themesOpen=false; // trend themes start folded
document.addEventListener("toggle",e=>{if(e.target.id==="foldThemes")themesOpen=e.target.open},true);
let bayOpen=false; // Bay Area posts start folded; remembered while you move around the site
document.addEventListener("toggle",e=>{if(e.target.id==="foldBayArea")bayOpen=e.target.open},true);
document.addEventListener("toggle",e=>{if(e.target.id==="foldInsights")insightsOpen=e.target.open},true);
function viewHome(){
  const upcoming=LIVE().sort((a,b)=>a.at-b.at);
  const [ws,we]=weekendRange();
  const weekend=upcoming.filter(e=>matchWhen(e,"weekend"));
  const free=upcoming.filter(e=>e.price===0);
  const students=upcoming.filter(e=>e.aud.includes("Student"));
  return `
  <section class="hero"><canvas id="necklace" aria-hidden="true"></canvas>${photoCredit("sealink")}<div class="wrap">
    <div class="hero-grid">
      <div>
        <div class="kicker"><span class="pill">Mumbai · ${TOD_LABEL[PHASE]}</span></div>
        <h1 class="mega hero-title" aria-label="Invent and Discover"><span class="amp-bg" aria-hidden="true">+</span><span>Invent</span><span class="d">Discover</span></h1>
        <p class="hero-copy">See what people in this city are building, and find the meetups, workshops and communities where you can join them.</p>
        <form class="hero-search" data-sentence>
          <label for="heroQ" style="position:absolute;left:-9999px">Search in plain words</label>
          <input id="heroQ" placeholder="Try “free AI events this weekend”" autocomplete="off">
          <button class="btn" type="submit">Search</button>
        </form>
        <div class="examples">${["free AI events this weekend","hackathons for students","events in Andheri","climate volunteering"].map(x=>`<button class="chip" data-example="${x}">${x}</button>`).join("")}</div>
      </div>
      <div class="hero-side">${boardHTML()}${arrivalsHTML()}</div>
    </div>
  </div></section>

  <section class="block" style="padding-top:28px"><div class="wrap split">
    <a class="door inv has-img" href="#invent" data-go="invent"><img class="door-img" src="${img("skyline")}" alt="" loading="lazy" style="object-position:70% 50%"><div><h3>Invent</h3><p>Product demos by students, makers and young startups. Opening with its first real demos: the examples show the format, and yours could be first.</p></div><span class="go">Add the first demo →</span></a>
    <a class="door dis has-img" href="#discover" data-go="discover"><img class="door-img" src="${img("train")}" alt="" loading="lazy"><div><h3>Discover</h3><p>Events and people around the city, sorted by what you care about and when you're free.</p></div><span class="go">${upcoming.length} upcoming events →</span></a>
  </div></section>

  ${storiesBlock("home")}

  <section class="block"><div class="wrap">
    <div class="sec-head"><div><h2 class="sec-title">This weekend</h2><p class="sec-sub">${fmtDay(dayDiff(ws,TODAY)<0?TODAY:ws)} to ${fmtDay(we)}</p></div><a class="more" href="#discover" data-when="weekend">All weekend events</a></div>
    ${weekend.length?`<div class="grid">${weekend.slice(0,4).map(eventCard).join("")}</div>`:`<div class="empty">Nothing listed for this weekend yet. <a href="#discover" data-go="discover">See what's coming up</a>.</div>`}
  </div></section>

  ${xSection(3)}

  <section class="block"><div class="wrap">
    <div class="sec-head"><div><h2 class="sec-title">For students</h2><p class="sec-sub">Hackathons, workshops and meetups open to students.</p></div><a class="more" href="#discover" data-aud="Student">All student events</a></div>
    <div class="grid">${students.slice(0,4).map(eventCard).join("")}</div>
  </div></section>

  <section class="block"><div class="wrap">
    <div class="sec-head"><div><h2 class="sec-title">Free to attend</h2></div><a class="more" href="#discover" data-cost="free">All free events</a></div>
    <div class="grid">${free.slice(0,4).map(eventCard).join("")}</div>
  </div></section>

  <section class="block"><div class="wrap">
    <div class="sec-head"><div><h2 class="sec-title">Top Communities in Mumbai</h2><p class="sec-sub">Design and tech groups worth joining, five at a time.</p></div><a class="more" href="#communities" data-go="communities">All communities</a></div>
    <div id="topc">${topCommunitiesHTML()}</div>
  </div></section>

  <section class="block"><div class="wrap">
    <details class="fold" id="foldInsights" ${insightsOpen?"open":""}>
      <summary class="fold-head" aria-label="Latest insights: show or hide"><h2 class="sec-title">Latest insights</h2><span class="fold-btn" aria-hidden="true"><svg viewBox="0 0 12 8"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></span></summary>
      <div class="fold-body"><p class="sec-sub" style="margin:0 0 18px">From the Invent &amp; Discover archive.</p><div class="rowlist">${ARTICLES.slice(0,3).map(articleRow).join("")}</div>
        <p style="margin:18px 0 0"><a class="more" href="#insights" data-go="insights">All insights</a></p></div>
    </details>
  </div></section>

  <section class="block"><div class="wrap">${digestHTML()}</div></section>`;
}
function digestHTML(){
  return `<div class="digest"><div><h2>What's worth discovering this week?</h2><p>One email every Thursday: a short list of events, demos and communities in Mumbai.</p></div>
    <form data-digest><label for="digestEmail" style="position:absolute;left:-9999px">Email address</label><input id="digestEmail" type="email" required placeholder="you@college.edu"><button class="btn" type="submit">Subscribe</button></form></div>`;
}

/* Photo credits. All four photos are from Unsplash, graded into dawn/day/golden/night versions. */
const PHOTO_CREDIT={
 sealink:{place:"Bandra–Worli Sea Link",name:"Previn Samuel",url:"https://unsplash.com/@samuelprevin?utm_source=inventndiscover&utm_medium=referral"},
 train:{place:"",name:"engin akyurt",url:"https://unsplash.com/@enginakyurt?utm_source=inventndiscover&utm_medium=referral"},
 skyline:{place:"Mumbai skyline",name:"",url:"https://unsplash.com/?utm_source=inventndiscover&utm_medium=referral"},
 marine:{place:"Marine Drive",name:"Satyajeet Mazumdar",url:"https://unsplash.com/@satyajeetm?utm_source=inventndiscover&utm_medium=referral"}
};
function photoCredit(k){const c=PHOTO_CREDIT[k];if(!c)return"";
  return `<span class="photo-credit">${c.place?c.place+" · ":""}Photo${c.name?` by <a href="${c.url}" target="_blank" rel="noopener">${c.name}</a>`:""} on <a href="https://unsplash.com/?utm_source=inventndiscover&utm_medium=referral" target="_blank" rel="noopener">Unsplash</a></span>`}

/* Discover stories — analog stories that explain today's tech through an older one.
   Self-scheduling: "added" is a full date+time (with the IST offset), not just a
   date, and discoverStoryBanner() only shows a story once that moment has passed
   for the visitor loading the page right now — comparing real timestamps, not
   just calendar dates, so a story can be queued for an exact time (e.g. "go live
   at lunchtime on publish day") and nothing needs editing or pushing again when
   that time arrives. To queue a future story: build its page, push it to this
   repo, and add it here with the "added" time you want it to go live — that's
   the whole publish step from then on, no separate scheduled trigger needed.
   Newest-first by "added" for display; if more than one story's time has
   already passed, the latest one wins the banner.
   Display: storiesBlock() shows live stories as a big card (newest) plus small cards on Home
   and Discover. Each also needs img (1280x720 jpg in media/stories/), alt and read. */
const STORIES=[
{id:"dot-by-dot",added:"2027-01-04T12:30:00+05:30",title:"Dot by Dot",board:"DOT BY DOT",
  line:"Pardhan Gond painters of Madhya Pradesh fill every shape with dots and dashes you are meant to see. Newspaper halftone, Mumbai station boards and screen pixels build pictures from dots made to disappear.",
  url:"discover/dot-by-dot/", img:"media/stories/dot-by-dot.jpg",
  alt:"A neon leaf split down its midrib: the left half filled by hand with coral, teal, olive and blue sections of fish scales, dots, lines and dashes along curved veins, the right half built from glowing amber LED dots",
  read:"7 min read"},
{id:"a-fish-of-many-joints",added:"2026-12-28T12:30:00+05:30",title:"A Fish of Many Joints",board:"BRASS FISH BOT",
  line:"In Belaguntha, Odisha, Kansari artisans tie brass rings together with wire until a fish bends like a live one. Snake and fish robots are built the same way: many small links, each turning a little.",
  url:"discover/a-fish-of-many-joints/", img:"media/stories/a-fish-of-many-joints.jpg",
  alt:"A neon brass fish of close-set rings swimming to the left, its body curving up behind its head, with pink wire pins at the top and bottom of each ring and a dashed line showing the path the head took",
  read:"6 min read"},
{id:"the-spot-that-makes-a-drum-sing",added:"2026-12-21T12:30:00+05:30",title:"The Spot That Makes a Drum Sing",board:"TABLA SYAHI",
  line:"Most drums thud. The tabla's black spot, the syahi, loads the skin so its overtones line up like a string's, as C. V. Raman showed in 1920. Engineers now stick small weights on thin skins to block sound.",
  url:"discover/the-spot-that-makes-a-drum-sing/", img:"media/stories/the-spot-that-makes-a-drum-sing.jpg",
  alt:"A neon pair of tabla seen from above, the dayan with its black spot in the middle and five neat overtone bars, beside a grid of thin skins each with a small weight, sound waves arriving",
  read:"6 min read"},
{id:"a-garland-in-a-grid",added:"2026-12-14T12:30:00+05:30",title:"A Garland in a Grid",board:"VARNAMALA GRID",
  line:"The Sanskrit alphabet follows the mouth, from throat to lips, and its 25 main consonants form a five-by-five grid you can read like a table in code. Pāṇini even named whole groups of sounds with two letters, a bit like [a-z].",
  url:"discover/a-garland-in-a-grid/", img:"media/stories/a-garland-in-a-grid.jpg",
  alt:"A neon side view of a head with five glowing points from throat to lips, each with its five Devanagari letters, beside the same 25 letters as a five by five grid",
  read:"5 min read"},
{id:"bidri-and-the-damascene-chip",added:"2026-12-07T12:30:00+05:30",title:"Bidri and the Damascene Chip",board:"BIDRI CHIP",
  line:"In Bidar, artisans cut a pattern into dark metal, hammer silver into the grooves and file it flat. Chipmakers wire copper the same way: etch, fill, polish. They even named it after inlay: damascene.",
  url:"discover/bidri-and-the-damascene-chip/", img:"media/stories/bidri-and-the-damascene-chip.jpg",
  alt:"A round black Bidri plate with a silver rosette, brass lattice and silver flowers, beside a cut-away of a chip with copper wires inlaid in its layers",
  read:"6 min read"},
{id:"two-halves-of-a-secret",added:"2026-11-30T12:30:00+05:30",title:"Two Halves of a Secret",board:"PATOLA SECRET",
  line:"A Patan patola is woven in double ikat: warp and weft are dyed with the design before weaving, and the picture appears only when they line up. Visual cryptography does the same with secrets.",
  url:"discover/two-halves-of-a-secret/", img:"media/stories/two-halves-of-a-secret.jpg",
  alt:"A woven patola square with a red lattice, white elephants and yellow flowers on green, beside two overlapping squares of random black and white dots",
  read:"5 min read"},
{id:"the-doorstep-algorithm",added:"2026-11-24T12:30:00+05:30",title:"The Doorstep Algorithm",board:"KOLAM ALGORITHM",
  line:"Every morning a kolam goes down at the doorstep: dots, then a line that follows strict rules. Rules that strict can be written as a grammar a computer runs, and the same idea now grows plants in computer graphics.",
  url:"discover/the-doorstep-algorithm/", img:"media/stories/the-doorstep-algorithm.jpg",
  alt:"Line drawing of a kolam of five by five dots drawn as one unbroken line, beside the same kolam written as a grid of symbols",
  read:"5 min read"},
{id:"the-hand-you-cant-see",added:"2026-11-16T12:30:00+05:30",title:"The Hand You Can't See",board:"THE UNSEEN HAND",
  line:"How zardozi karigars stitch gold onto silk with one hand hidden under the fabric, and how circuit boards are still bonded the same way today, from below, by a wave of molten solder.",
  url:"discover/the-hand-you-cant-see/", img:"media/stories/the-hand-you-cant-see.jpg",
  alt:"Line drawing of a zardozi adda frame with a gold motif and a hidden needle below, beside a circuit board with a dashed solder wave underneath",
  read:"5 min read"},
{id:"tie-dye-silicon",added:"2026-11-09T12:30:00+05:30",title:"Tie, Dye, Silicon",board:"TIE DYE SILICON",
  line:"How bandhani tie-dye protects a cloth thread by thread — and how the same idea, protect some spots and etch the rest, makes a microchip today.",
  url:"discover/tie-dye-silicon/", img:"media/stories/tie-dye-silicon.jpg",
  alt:"A red bandhani dupatta flowing into a glowing silicon wafer, its white tie-dye dots becoming gold chips",
  read:"5 min read"},
 {id:"ones-zeros-and-zari",added:"2026-11-02T12:30:00+05:30",title:"Ones, Zeros and Zari",board:"ONES ZEROS ZARI",
  line:"How 1800s punch cards told handlooms which threads to lift to weave a Banarasi saree — and how that same idea can hide a secret message inside a photo today.",
  url:"discover/ones-zeros-and-zari/", img:"media/stories/ones-zeros-and-zari.jpg",
  alt:"A Varanasi lane where a long glowing chain of punched cards flows into a weaver's handloom", read:"9 min read"},
 {id:"the-lunch-that-finds-its-own-way",added:"2026-10-26T12:30:00+05:30",title:"The Lunch That Finds Its Own Way",board:"DABBAWALA LUNCH",
  line:"How Mumbai's dabbawalas route 200,000 lunches a day with almost no errors — and what it has in common with how the internet moves a packet.",
  url:"discover/the-lunch-that-finds-its-own-way/", img:"media/stories/the-lunch-that-finds-its-own-way.jpg",
  alt:"A neon stacked tiffin beside a lid marked with the dabbawala code VLP, E, 3, 9, AI, 12", read:"7 min read"}
];
function discoverStoryBanner(){
  const now=Date.now();
  const live=STORIES.filter(x=>Date.parse(x.added)<=now).sort((a,b)=>Date.parse(b.added)-Date.parse(a.added));
  const s=live[0]; if(!s) return "";
  return `<div class="wrap"><div class="banner"><span aria-hidden="true">✦</span><span><b>Story: <a href="${s.url}" style="color:inherit">${esc(s.title)}</a></b> — ${esc(s.line)}</span></div></div>`;
}
// A big story card: thumbnail on the left, words on the right (stacked on phones).
// Newest story = STORIES[0]. A "New" tag shows for 30 days after its `added` date.
function storyFeature(s){
  const day=s.added.slice(0,10), isNew=dayDiff(day,TODAY)>-16 && dayDiff(day,TODAY)<=0;
  return `<a class="story-feat${s.img?"":" no-img"}" href="${s.url}">
    ${s.img?`<div class="story-img"><img src="${s.img}" alt="${esc(s.alt||"")}" loading="lazy" width="1280" height="720"></div>`:""}
    <div class="story-body">
      <div class="story-kick"><span class="label">Discover · Story</span>${isNew?`<span class="story-new">New</span>`:""}</div>
      <h3>${esc(s.title)}</h3>
      <p>${esc(s.line)}</p>
      <div class="story-meta label">${esc(s.read||"")}${s.read?" · ":""}${fmtDay(day)}</div>
      <span class="btn small story-cta">Read the story →</span>
    </div></a>`;
}
// Smaller cards for older stories (shown once there are two or more).
function storyCard(s){
  return `<a class="story-card" href="${s.url}"><div class="story-img"><img src="${s.img}" alt="${esc(s.alt||"")}" loading="lazy" width="1280" height="720"></div>
    <div class="story-body"><span class="label">${esc(s.read||"Story")} · ${dateLabel(s.added)}</span><h3>${esc(s.title)}</h3></div></a>`;
}
// Only stories whose go-live time has passed, newest first (same rule as the banner).
const liveStories=()=>{ const now=Date.now(); return STORIES.filter(x=>Date.parse(x.added)<=now).sort((a,b)=>Date.parse(b.added)-Date.parse(a.added)); };
// Home: every story the same size, three across; only the newest gets a "New" tag (fix, 10 Nov 2026)
function storyTile(s,isNewest){
  const day=s.added.slice(0,10), isNew=isNewest && dayDiff(day,TODAY)>-16 && dayDiff(day,TODAY)<=0;
  return `<a class="story-card story-tile" href="${s.url}"><div class="story-img"><img src="${s.img}" alt="${esc(s.alt||"")}" loading="lazy" width="1280" height="720"></div>
    <div class="story-body"><div class="story-kick"><span class="label">Discover · Story</span>${isNew?`<span class="story-new">New</span>`:""}</div>
      <h3>${esc(s.title)}</h3><p>${esc(s.line)}</p>
      <div class="story-meta label">${esc(s.read||"")}${s.read?" · ":""}${fmtDay(day)}</div></div></a>`;
}
function storiesBlock(where){
  const L=liveStories(); if(!L.length) return "";
  if(where==="home") return `<section class="block stories home"><div class="wrap">
    <div class="sec-head"><div><h2 class="sec-title">Stories</h2><p class="sec-sub">Today's tech, explained through an older Indian craft or system.</p></div>${L.length>3?`<a class="more" href="#discover" data-go="discover">All stories</a>`:""}</div>
    <div class="grid story-grid">${L.slice(0,3).map((s,i)=>storyTile(s,i===0)).join("")}</div></div></section>`;
  const [first,...rest]=L;
  const head= where==="home"
    ? `<div class="sec-head"><div><h2 class="sec-title">Stories</h2><p class="sec-sub">Today's tech, explained through an older Indian craft or system.</p></div>${L.length>1?`<a class="more" href="#discover" data-go="discover">All stories</a>`:""}</div>`
    : `<div class="sec-head" style="margin-bottom:16px"><div><h2 class="sec-title" style="font-size:clamp(26px,3.4vw,38px)">Stories</h2></div></div>`;
  return `<section class="block stories ${where}"><div class="wrap">${head}${storyFeature(first)}
    ${rest.length?`<div class="grid" style="margin-top:18px">${rest.slice(0,where==="home"?3:12).map(storyCard).join("")}</div>`:""}</div></section>`;
}

function viewDiscover(){
  const f=state.f, list=filterEvents();
  const opt=(v,cur,label)=>`<option value="${v}" ${v===cur?"selected":""}>${label??v}</option>`;
  return `
  <div class="page-head has-img"><img class="ph-img" src="${img("train")}" alt="">${photoCredit("train")}<div class="wrap head-row">
    <div><div class="kicker"><span class="pill">Discover</span></div><h1 class="mega">Discover</h1><p>Upcoming events around Mumbai, each checked on its source page. You register on the organiser's own page.</p><div style="margin-top:14px">${freshLine()}</div></div>
  </div></div>
  ${storiesBlock("discover")}
  <div class="filters"><div class="wrap">
    <div class="frow">
      <form class="search-in" data-sentence role="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <label for="dq" style="position:absolute;left:-9999px">Search events</label><input id="dq" value="${esc(f.q)}" placeholder="Type a sentence, e.g. “free AI events this weekend”" autocomplete="off"></form>
      ${[["today","Today"],["tomorrow","Tomorrow"],["weekend","This weekend"],["week","Next 7 days"],["next","Next week"],["all","Any time"]].map(([v,l])=>`<button class="chip" data-when="${v}" aria-pressed="${f.when===v}">${l}</button>`).join("")}
    </div>
    <div class="frow">
      <label for="fCat" style="position:absolute;left:-9999px">Category</label><select class="sel" id="fCat" data-f="cat">${opt("all",f.cat,"All categories")}${CATS().map(c=>opt(c,f.cat)).join("")}</select>
      <label for="fArea" style="position:absolute;left:-9999px">Area</label><select class="sel" id="fArea" data-f="area">${opt("all",f.area,"All of MMR")}${AREAS().map(a=>opt(a,f.area)).join("")}</select>
      <label for="fCost" style="position:absolute;left:-9999px">Cost</label><select class="sel" id="fCost" data-f="cost">${opt("all",f.cost,"Free or paid")}${opt("free",f.cost,"Free")}${opt("paid",f.cost,"Paid")}</select>
      <label for="fAud" style="position:absolute;left:-9999px">Audience</label><select class="sel" id="fAud" data-f="aud">${opt("all",f.aud,"For anyone")}${["Student","Developer","Founder","Professional"].map(x=>opt(x,f.aud,"For "+x.toLowerCase()+"s")).join("")}</select>
    </div>
    ${state.understood.length?`<div class="understood"><span>Understood as</span>${state.understood.map(u=>`<span class="tag">${esc(u)}</span>`).join("")}<button class="chip" data-clear>Clear</button></div>`:""}
  </div></div>
  <div class="wrap">
    <div class="results-bar"><span><b class="num">${list.length}</b> ${list.length===1?"event":"events"}</span>
      <span style="display:flex;gap:8px;align-items:center"><label for="sortSel" class="label">Sort</label><select class="sel" id="sortSel" data-sort>${opt("date",state.sort,"Soonest first")}${opt("free",state.sort,"Free first")}</select></span></div>
    ${list.length?`<div class="grid">${list.map(eventCard).join("")}</div>`:`<div class="empty"><p style="margin:0 0 12px"><b>No events match these filters.</b> Try a wider date range or another area.</p><button class="btn ghost" data-clear>Clear filters</button></div>`}
    <div class="banner"><span aria-hidden="true">↻</span><span><b>${QUEUE.length} more events are waiting for a date.</b> Some Luma pages don't show their date publicly, so they stay off this list until a curator confirms it. Know of an event we're missing? <a href="#submit" data-go="submit">Submit it</a>.</span></div>
    ${communitiesBlock()}
  </div>`;
}

/* ---------- Invent "New: …" banner ----------
   Built from DEMOS, so adding a demo to the list updates the banner too.
   1. Keep real demos only (inst:"Real"); "Example" cards and Learn tutorials are skipped.
   2. Sort by the "added" date, newest first. A demo without a date sorts as the oldest.
   3. The newest 2 become "New: …"; the rest of Mohit's own demos become "Also live: …".
   Example: Fish in a Jar (19 Oct) and Origami Jungle (15 Oct) are the two newest, so
   "New: Fish in a Jar, see the world as a goldfish does… Also new: Origami Jungle, …" */
const BANNER_NEW = 2;               // how many demos count as "new"
const OWNER = "Mohit Bhardwaj";     // "Also live" lists only this maker's demos
const lcFirst = s=>s.charAt(0).toLowerCase()+s.slice(1);       // "A walk" -> "a walk"
const andList = a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" and "+a[a.length-1];  // [A,B,C] -> "A, B and C"
function inventBanner(){
  // Short on purpose: the two newest demos, then two more, then a count. The grid below shows everything.
  const real=DEMOS.filter(d=>d.kind!=="tutorial"&&d.inst==="Real")
    .sort((a,b)=>(b.added||"").localeCompare(a.added||""));   // dates are YYYY-MM-DD, so text order = date order
  const fresh=real.slice(0,BANNER_NEW), more=real.slice(BANNER_NEW,BANNER_NEW+2), left=real.length-fresh.length-more.length;
  const text=`New: ${andList(fresh.map(d=>d.name))}.`+(more.length?` Also live: ${andList(more.map(d=>d.name))}${left>0?`, plus ${left} more below`:""}.`:"");
  return `<div class="banner"><span aria-hidden="true">✦</span><span><b>${esc(text)}</b></span></div>`;
}

function viewInvent(){
  const inv=DEMOS.filter(d=>d.kind!=="tutorial").sort((a,b)=>(b.added||"").localeCompare(a.added||""));  // newest "added" date first; dates are YYYY-MM-DD so text order = date order, same convention as the banner above
  const cats=["all",...new Set(inv.flatMap(d=>[d.cat,...(d.also||[])]))];  // "also": extra categories a demo is filed under
  const list=inv.filter(d=>(state.demoCat==="all"||d.cat===state.demoCat||(d.also||[]).includes(state.demoCat))&&(state.demoStatus==="all"||d.status===state.demoStatus));
  return `
  <div class="page-head has-img"><img class="ph-img" src="${img("skyline")}" alt="" style="object-position:70% 55%">${photoCredit("skyline")}<div class="wrap head-row">
    <div><div class="kicker"><span class="pill">Invent</span></div><h1 class="mega">Invent</h1><p>A gallery of things people in Mumbai are building: student projects, prototypes and early products. Every demo links to something you can try or watch.</p></div>
    <a class="btn taxi" href="#submit" data-go="submit" data-kind="demo">+ Add your demo</a>
  </div></div>
  <div class="wrap">
    ${inventBanner()}
    <div class="results-bar">
      <div class="frow">${cats.map(c=>`<button class="chip" data-dcat="${c}" aria-pressed="${state.demoCat===c}">${c==="all"?"All":c}</button>`).join("")}</div>
      <div class="seg" role="group" aria-label="Stage">${["all","Concept","Prototype","Live"].map(s=>`<button data-dstatus="${s}" aria-pressed="${state.demoStatus===s}">${s==="all"?"Any stage":s}</button>`).join("")}</div>
    </div>
    ${list.length?`<div class="grid">${list.map(demoCard).join("")}</div>`:`<div class="empty">No demos at this stage yet.</div>`}
    <section class="block"><div class="sec-head"><div><h2 class="sec-title">How a demo gets here</h2><p class="sec-sub">Makers submit a demo with a link or video. A curator checks it works, then it's published. Stages tell visitors what to expect.</p></div></div>
      <div class="pipe">${[["Concept","An idea with sketches or a pitch video."],["Prototype","Something you can try, with rough edges."],["Live","In use by real people."]].map(([a,b])=>`<div class="step"><b>${a}</b><span style="color:var(--ink2)">${b}</span></div>`).join("")}</div>
    </section>
  </div>`;
}


/* ---------- AI trends (Insights page) ----------
   trends.json is refreshed once a week by the GitHub workflow (tools/update_trends.py),
   using arXiv's free search. No Claude credits are used. If it fails to load, the
   section is skipped. */
const TR = window.__TRENDS;
const fmtN = n => n.toLocaleString("en-IN");
const wkLabel = iso => { const d=new Date(iso+"T00:00:00"); return d.getDate()+" "+MON[d.getMonth()]; };
function trSpark(vals,weeks,t){
  const W=160,H=40,p=4, lo=Math.min(...vals), hi=Math.max(...vals), mid=(lo+hi)/2, rng=Math.max(hi-lo,2);
  const x=i=>p+i*(W-2*p)/(vals.length-1), y=v=>H/2-(v-mid)/rng*(H-2*p);
  const d=vals.map((v,i)=>(i?"L":"M")+x(i).toFixed(1)+" "+y(v).toFixed(1)).join(" ");
  const n=vals.length-1;
  return `<svg class="tr-spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
    <path d="${d} L${x(n).toFixed(1)} ${H} L${x(0).toFixed(1)} ${H} Z" class="tr-spark-area"/><path d="${d}" class="tr-spark-line"/>
    ${vals.map((v,i)=>`<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${i===n?3:0}" class="tr-spark-end"/>`).join("")}
  </svg>`;
}
function trTotals(weeks){
  const W=480,H=140,pl=8,pr=8,pt=16,pb=22, n=weeks.length, max=Math.max(...weeks.map(w=>w.total))*1.15;
  const x=i=>pl+i*(W-pl-pr)/(n-1), y=v=>pt+(H-pt-pb)*(1-v/max);
  const line=weeks.map((w,i)=>(i?"L":"M")+x(i).toFixed(1)+" "+y(w.total).toFixed(1)).join(" ");
  const grid=[.25,.5,.75,1].map(f=>`<line x1="${pl}" x2="${W-pr}" y1="${y(max*f/1.15)}" y2="${y(max*f/1.15)}" class="tg-grid"/>`).join("");
  return `<svg class="tr-total" viewBox="0 0 ${W} ${H}" role="img" aria-label="New AI papers per week: ${weeks.map(w=>wkLabel(w.start)+" "+w.total).join(", ")}">
    <defs><linearGradient id="trFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--amber);stop-opacity:.32"/><stop offset="1" style="stop-color:var(--amber);stop-opacity:0"/></linearGradient></defs>
    ${grid}<path d="${line} L${x(n-1).toFixed(1)} ${y(0)} L${x(0).toFixed(1)} ${y(0)} Z" fill="url(#trFill)"/><path d="${line}" class="tg-line"/>
    ${weeks.map((w,i)=>`<g class="tg-pt" tabindex="0" data-tip="Week of ${wkLabel(w.start)}: ${fmtN(w.total)} new AI papers">
      <rect x="${(x(i)-(W-pl-pr)/(n-1)/2).toFixed(1)}" y="0" width="${((W-pl-pr)/(n-1)).toFixed(1)}" height="${H-pb}" fill="transparent"/>
      <circle cx="${x(i).toFixed(1)}" cy="${y(w.total).toFixed(1)}" r="${i===n-1?5:3}" class="tg-dot${i===n-1?" end":""}"/>
      ${i%3===(n-1)%3?`<text x="${x(i).toFixed(1)}" y="${H-5}" class="tg-ax" text-anchor="${i===0?"start":i===n-1?"end":"middle"}">${wkLabel(w.start)}</text>`:""}</g>`).join("")}
  </svg>`;
}
function trendsSection(){
  if(!TR||!Array.isArray(TR.THEMES)) return "";
  const W=Array.isArray(TR.WEEKS)?TR.WEEKS.filter(w=>w&&w.total>0&&w.themes):[];
  const head=`<div class="sec-head"><div><h2 class="sec-title" id="trendsTitle">How AI is shaping up</h2>
      <p class="sec-sub">Where AI is heading, week by week, based on the new research papers posted each week. Updated every Monday.</p>
      <div class="tr-src label">Source · <a href="${esc(TR.SOURCE.url)}" target="_blank" rel="noopener">${esc(TR.SOURCE.name)}</a>${W.length?` · last ${W.length} weeks, to ${wkLabel(W[W.length-1].end)}`:""}</div></div></div>`;
  if(W.length<4) return `<div class="wrap"><section class="block trends" aria-labelledby="trendsTitle">${head}
    <div class="tr-panel tr-empty"><p>The first weekly numbers are on their way. They appear here after the next weekly update.</p></div></section></div>`;
  const last=W[W.length-1], prev=W.slice(-5,-1), base=W[W.length-5];
  const avg=prev.reduce((a,w)=>a+w.total,0)/prev.length, dTot=(last.total-avg)/avg*100;
  const share=(w,id)=>w.themes[id]/w.total*100;
  const rows=TR.THEMES.map(t=>{const vals=W.map(w=>share(w,t.id)), now=vals[vals.length-1], then=share(base,t.id);return {t,vals,now,chg:now-then,n:last.themes[t.id]}});
  const riser=rows.reduce((a,r)=>r.chg>a.chg?r:a,rows[0]);
  const chip=c=>{const up=c>=0.05,down=c<=-0.05;return `<span class="tr-chg ${up?"up":down?"down":"flat"}">${up?"▲":down?"▼":"●"} ${Math.abs(c).toFixed(1)} pts</span>`};
  return `<div class="wrap"><section class="block trends" aria-labelledby="trendsTitle">${head}
    <div class="tr-panel">
      <div class="tr-top">
        <div class="tr-hero">
          <div class="label">New AI papers last week</div>
          <div class="tr-big num">${fmtN(last.total)}</div>
          <div class="tr-sub label">${dTot>=0?"▲":"▼"} ${Math.abs(dTot).toFixed(0)}% vs the 4 weeks before</div>
          <p class="tr-note">Week of ${wkLabel(last.start)} to ${wkLabel(last.end)}. Hover the chart for each week.</p>
        </div>
        <div class="tr-chart">${trTotals(W)}</div>
      </div>
      <details class="fold tr-fold" id="foldThemes" ${themesOpen?"open":""}>
      <summary class="fold-head tr-fold-head" aria-label="Themes to watch: show or hide"><div><h3 class="tr-fold-title">Themes to watch</h3><p class="tr-fold-sub">${TR.THEMES.length} themes${riser.chg>0?` · Rising fastest: <b>${esc(riser.t.label)}</b>`:""}</p></div><span class="fold-btn" aria-hidden="true"><svg viewBox="0 0 12 8"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></span></summary>
      <div class="fold-body tr-rows">
        <div class="tr-row tr-rhead label"><span>Theme</span><span>Last ${W.length} weeks</span><span>Share of papers</span><span>vs 4 weeks ago</span></div>
        ${rows.map(r=>`<div class="tr-row${r===riser&&r.chg>0?" rising":""}" tabindex="0" data-tip="${esc(r.t.label)}: ${r.now.toFixed(1)}% of last week's papers (${fmtN(r.n)})">
          <span class="tr-theme"><b>${esc(r.t.label)}</b>${r===riser&&r.chg>0?`<i class="tr-flag">Rising fastest</i>`:""}<small>${esc(r.t.hint)}</small></span>
          ${trSpark(r.vals,W,r.t)}
          <span class="tr-now num">${r.now.toFixed(1)}%</span>
          ${chip(r.chg)}</div>`).join("")}
      </div>
      </details>
      <p class="tr-method">${esc(TR.METHOD||"")}</p>
    </div>
    <div class="tr-tip" id="trTip" role="status" hidden></div>
  </section></div>`;
}
// One shared tooltip for every chart mark (hover or keyboard focus).
(function(){
  const show=e=>{const t=e.target.closest&&e.target.closest("[data-tip]"),tip=document.getElementById("trTip");if(!tip)return;
    if(!t){tip.hidden=true;return}
    tip.textContent=t.getAttribute("data-tip");tip.hidden=false;
    const r=t.getBoundingClientRect();tip.style.left=Math.min(window.innerWidth-tip.offsetWidth-12,Math.max(12,r.left+r.width/2-tip.offsetWidth/2))+"px";tip.style.top=Math.max(8,r.top-tip.offsetHeight-8)+"px";};
  document.addEventListener("pointerover",show);document.addEventListener("focusin",show);
  document.addEventListener("scroll",()=>{const tip=document.getElementById("trTip");if(tip)tip.hidden=true},{passive:true});
})();

function viewInsights(){
  return `
  <div class="page-head has-img"><img class="ph-img" src="${img("marine")}" alt="" style="object-position:50% 30%">${photoCredit("marine")}<div class="wrap head-row">
    <div><div class="kicker"><span class="pill">Insights</span></div><h1 class="mega">Insights</h1><p>Essays, visit notes and event recaps from the Invent &amp; Discover blog.</p></div>
  </div></div>
  ${trendsSection()}
  ${xSection(0)}
  <div class="wrap">
    <section class="block">
      <details class="fold" id="foldBayArea" ${bayOpen?"open":""}>
        <summary class="fold-head" aria-label="Bay Area immersion, 2025: show or hide the ${ARTICLES.length} posts"><div><h2 class="sec-title">Bay Area immersion, 2025</h2><p class="sec-sub" style="margin:10px 0 0">Notes from university visits on AI, XR and design education · ${ARTICLES.length} posts</p></div><span class="fold-btn" aria-hidden="true"><svg viewBox="0 0 12 8"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></span></summary>
        <div class="fold-body"><div class="rowlist">${ARTICLES.map(articleRow).join("")}</div></div>
      </details>
    </section>
  </div>`;
}

function viewLearn(){
  const list=DEMOS.filter(d=>d.kind==="tutorial");
  return `
  <div class="page-head has-img"><img class="ph-img" src="${img("marine")}" alt="" style="object-position:50% 70%">${photoCredit("marine")}<div class="wrap head-row">
    <div><div class="kicker"><span class="pill">Learn</span></div><h1 class="mega">Learn</h1><p>Short tutorials you can follow at your own pace, one step at a time. Each one plays here, and you can download it to watch offline.</p></div>
  </div></div>
  <div class="wrap" style="padding-top:28px">
    <section class="block" style="padding-top:0"><div class="sec-head"><div><h2 class="sec-title">Origami</h2><p class="sec-sub">One square sheet of paper, no glue, a few minutes each.</p></div></div>
      <div class="grid">${list.map(demoCard).join("")}</div>
    </section>
    <div class="banner"><span aria-hidden="true">✦</span><span><b>More tutorials are on the way,</b> starting with music. Have a tutorial to share? <a href="mailto:hello@inventndiscover.com">Write to us</a>.</span></div>
  </div>`;
}

/* Tools: hand-made framework tools, each a standalone page under /toolkit/. */
// A tool shows up at 12:30 IST on its "added" date (see liveAt), so a card can be
// added early with a future date and appear on its own that day, e.g. added:"2026-11-27".
const toolIsLive=t=>!t.added||liveAt(t.added)<=Date.now();
const TOOLS=[
 {id:"christmas-card",added:"2026-12-25",name:"Christmas Card Designer",board:"XMAS CARD",line:"Design a card in the layout of the first Christmas card (London, 1843): a centre picture, two neon side panels and your greeting. Add your own photo or MoB & Gee, then print it on A4 or save it for your phone.",url:"/toolkit/christmas-card/",
  credit:"After the first Christmas card: Henry Cole and John Callcott Horsley, London, 1843",time:"5–10 minutes · nothing uploaded",tag:"Seasonal",visual:"triptych",cta:"Design my card"},
 {id:"fishbone",added:"2027-01-08",name:"Fishbone Diagram",board:"FISHBONE",line:"Put one problem at the head of the fish and hang its causes on six bones you can rename. Drag notes around, star the likely causes, dig into them with 5 Whys, and save a printable A4 sheet.",url:"/toolkit/fishbone/",
  credit:"Kaoru Ishikawa, first used at Kawasaki Steel Works (1943)",time:"15–30 minutes · nothing uploaded",tag:"Root cause",visual:"fishbone",cta:"Open the fishbone"},
 {id:"five-whys",added:"2026-12-18",name:"5 Whys",line:"State a problem, then ask “why?” up to five times, one answer at a time. Branch when there's more than one cause, mark the root cause and write one countermeasure. Then save a printable A4 sheet.",url:"/toolkit/five-whys/",
  credit:"From the Toyota Production System: usually credited to Sakichi Toyoda, made famous by Taiichi Ohno",time:"10 minutes · nothing uploaded",tag:"Root cause",visual:"chain",cta:"Start asking why"},
 {id:"fold",added:"2026-12-11",name:"Fold Viewer",board:"FOLD VIEWER",line:"Load an origami crease pattern and watch it fold in 3D: slide from flat to folded, turn it around, or start with the waterbomb base, Miura-ori or square twist.",url:"/toolkit/fold/",
  credit:"Folding method after Origami Simulator by Amanda Ghassaei (MIT licence)",time:"2–5 minutes · nothing uploaded",tag:"Origami & 3D",visual:"fold",cta:"Open the viewer"},
 {id:"human-mark",added:"2027-01-01T16:00:00+05:30",name:"Your Human Mark",board:"HUMAN MARK",line:"Draw one line with your finger or mouse. The tool reads what only a human hand does (the wobble, the rushes, the pauses, the pressure) and turns it into a glowing neon mark. Then save a printable A4 sheet.",url:"/genuary-2027/day-01/",
  credit:"Genuary 2027, Day 1: prompt “No AI could do this.” by Matthijs Keuper",time:"1–2 minutes · nothing uploaded",tag:"Genuary 2027",visual:"rings",cta:"Draw my mark"},
 {id:"rule-breaker",added:"2027-01-08T16:00:00+05:30",name:"Rule Breaker",board:"RULE BREAKER",line:"Build a drawing rule the way Sol LeWitt wrote his wall drawings, and the machine draws it exactly. Then slide Rebel up and watch the lines wobble, bend, skip, run off the wall and finally say no. Save it as a printable A4 sheet.",url:"/genuary-2027/day-08/",
  credit:"Genuary 2027, Day 8: prompt “Sol LeWitt would NEVER.” by steviep · after Sol LeWitt's wall drawings (from 1968)",time:"2–5 minutes · nothing uploaded",tag:"Genuary 2027",visual:"rebel",cta:"Break the rule"},
 {id:"woop",added:"2027-01-01",name:"WOOP",line:"Turn a New Year wish into a plan in four short steps: Wish, Outcome, Obstacle, Plan. End with an if-then plan for the moment you usually get stuck, for up to three wishes. Then save a printable A4 sheet.",url:"/toolkit/woop/",
  credit:"WOOP by Gabriele Oettingen: mental contrasting (Oettingen) with if-then plans (Peter M. Gollwitzer)",time:"10 minutes · nothing uploaded",tag:"Goals & habits",visual:"steps",cta:"Start my WOOP"},
 {id:"crazy-8s",added:"2026-10-13",name:"Crazy 8s",line:"Sketch eight ideas in eight minutes, one per frame, then caption them and save the sheet.",url:"/toolkit/crazy-8s/",shape:"frames",
  credit:"The Design Sprint, created by Jake Knapp at Google",time:"8 minutes · nothing uploaded",letters:["1","2","3","4","5","6","7","8"],
  colors:["#A58BFF","#8B7BFF","#5A8CFF","#3D9BFF","#2FD1C5","#46D69A","#FF7BB8","#EC4899"],hub:"minutes",cta:"Start sketching"},
 {id:"scamper",added:"2026-10-01",name:"SCAMPER",line:"Seven questions that turn something you already know into new ideas.",url:"/toolkit/scamper/",
  credit:"Bob Eberle (1971), from Alex Osborn's questions in Applied Imagination (1953)",time:"15–30 minutes",letters:["S","C","A","M","P","E","R"],
  colors:["#A58BFF","#7B8CFF","#3D9BFF","#2FD1C5","#46D69A","#FFB23F","#FF7B8A"],hub:"questions"},
 {id:"how-might-we",added:"2026-10-16",name:"How Might We",line:"Turn a problem into “How might we…” questions in three steps, keep the best, and sketch them in Crazy 8s.",url:"/toolkit/how-might-we/",
  credit:"Design thinking (Min Basadur; IDEO), as taught in Google's Design Sprint Kit",time:"5–10 minutes · nothing uploaded",tag:"Problem framing",visual:"funnel",
  letters:["+","−","⇄","◐","?"],colors:["#A58BFF","#EC4899","#3D9BFF","#2FD1C5","#FFB23F"],cta:"Start framing"},
 {id:"pov",added:"2026-10-19",name:"POV Statement",line:"Say who you're designing for, what they need and why, in four short steps. Then turn it into How Might We questions.",url:"/toolkit/pov/",
  credit:"The POV Madlib, Stanford d.school (Hasso Plattner Institute of Design)",time:"5 minutes · nothing uploaded",tag:"Problem framing",visual:"madlib",cta:"Write my POV"},
 {id:"impact-effort",added:"2026-11-27",name:"Impact–Effort Matrix",board:"IMPACT EFFORT",line:"Score each idea by impact and effort, drag it around a 2×2 grid, and see your quick wins first. Solo or with your team, then save a printable A4 sheet.",url:"/toolkit/impact-effort/",
  credit:"No single inventor: it grew out of quality management and 2×2 prioritisation tools",time:"10–20 minutes · solo or team",tag:"Prioritisation",visual:"matrix",cta:"Open the matrix"},
 {id:"value-proposition-canvas",added:"2026-11-20",name:"Value Proposition Canvas",line:"Map what your customer needs (jobs, pains, gains) in a big D, and what you offer in a square. Each fix sits on the same row as the need it answers, so the gaps stand out. Then save a printable A4 sheet.",url:"/toolkit/value-proposition-canvas/",
  credit:"Created by Alexander Osterwalder · Strategyzer (© Strategyzer AG)",time:"30 minutes · solo",tag:"Strategy",visual:"vpc",cta:"Open the canvas"},
 {id:"journey-map",added:"2026-11-13",name:"User Journey Map",line:"Follow one person through a task, stage by stage: touchpoints, actions, thoughts, a neon emotion curve, pain points and opportunities. Then save a printable A4 sheet.",url:"/toolkit/journey-map/",
  credit:"Definition: Emily Stevens, UX Design Institute; layout after the classic customer journey map",time:"30–40 minutes · solo",tag:"User research",visual:"journey",cta:"Open the map"},
 {id:"empathy-map",added:"2026-11-06",name:"Empathy Map",line:"Step into one person's shoes: what they say, think, do and feel, plus their pains and gains, in four neon boxes around them. Then save a printable A4 sheet with your name and date.",url:"/toolkit/empathy-map/",
  credit:"Dave Gray, XPLANE (Gamestorming, 2010); quadrants after Nielsen Norman Group",time:"20–30 minutes · solo",tag:"User research",visual:"empathy",cta:"Open the map"},
 {id:"affinity-map",added:"2026-10-31",name:"Affinity Map",line:"Three columns, solo or live with your team: Generate ideas as sticky notes, Organise copies into clusters, and Prioritise, where clusters line up by everyone's dot votes. Then save a printable A4 sheet.",url:"/toolkit/affinity-map/",
  credit:"The KJ method, Jiro Kawakita (1960s); steps after Nielsen Norman Group",time:"30–40 minutes · solo or team",tag:"Research synthesis",visual:"affinity",cta:"Open the board"},
 {id:"business-model-canvas",added:"2026-10-23",name:"Business Model Canvas",line:"Map a whole business on one page, solo or live with your team: nine blocks of sticky notes, a dot vote and a fit check, then save a printable A4 sheet.",url:"/toolkit/business-model-canvas/",
  credit:"Alexander Osterwalder and Yves Pigneur (Business Model Generation, 2010)",time:"30–45 minutes · solo or team",tag:"Business models",visual:"bmc",cta:"Open the canvas"},
 {id:"pshe",added:"2026-10-02",name:"PSHE",line:"Find where you are on the Problem, Solution, How, Execution career ladder, and what to practise next.",url:"/toolkit/pshe/",shape:"diamond",
  credit:"Shishir Mehrotra, created at Google (YouTube)",time:"5–10 minutes",letters:["P","S","H","E"],
  colors:["#FFB23F","#A58BFF","#2FD1C5","#3D9BFF"],hub:"levels"},
 {id:"stakeholder-map",added:"2026-10-03",name:"Power / Interest",line:"Map everyone your project affects by power and interest, and know who to manage closely, keep satisfied, keep informed or monitor.",url:"/toolkit/stakeholder-map/",
  credit:"Aubrey Mendelow (1981), popularised by Gerry Johnson and Kevan Scholes",time:"10–20 minutes",visual:"grid",tag:"Projects & people",cta:"Start mapping"},
 {id:"glb-studio",added:"2026-10-03",name:"GLB → Three.js Studio",line:"Open a .glb, .gltf, .fbx, .obj or .stl model, see what makes it heavy, and get Three.js code, a shareable web page or a clean .glb.",url:"/toolkit/glb-studio/",
  credit:"Built on three.js by Ricardo Cabello (mrdoob) and contributors",time:"2–5 minutes · nothing uploaded",visual:"cube",tag:"3D & XR",cta:"Open the studio"}
];
function viewTools(){
  const toolsSorted=TOOLS.filter(toolIsLive).sort((a,b)=>(b.added||"").localeCompare(a.added||""));  // newest "added" date first, same convention as viewInvent()
  return `
  <div class="page-head has-img"><img class="ph-img" src="${img("skyline")}" alt="" style="object-position:30% 50%">${photoCredit("skyline")}<div class="wrap head-row">
    <div><div class="kicker"><span class="pill">Tools</span></div><h1 class="mega">Tools</h1><p>Free tools for design thinking, new ideas, career growth and 3D. They work in your browser with nothing to sign up for, and every framework is credited to the people who created it.</p></div>
  </div></div>
  <div class="wrap" style="padding-top:28px">
    ${toolsSorted.map(t=>`<a class="tool-card" href="${t.url}">
      ${t.visual==="chain"?`<div class="tool-chain" aria-hidden="true">${["#A58BFF","#8B7BFF","#5A8CFF","#3D9BFF","#EC4899"].map((c,i)=>`${i?'<i></i>':''}<b style="--c:${c};--i:${i}"${i===4?' class="root"':''}>${i===4?'root cause':'why '+(i+1)}</b>`).join("")}</div>`:t.visual==="madlib"?`<div class="tool-madlib" aria-hidden="true">
        <p><b style="--c:#A58BFF;--i:0;--w:64px">who</b>needs a way to</p><p><b style="--c:#3D9BFF;--i:1;--w:84px">need</b>because</p><p><b style="--c:#FF7BB8;--i:2;--w:112px">insight</b></p></div>`:t.visual==="funnel"?`<div class="tool-funnel" aria-hidden="true"><span class="fn-in">Your problem</span><i class="fn-ln"></i>
        <div class="fn-row">${t.letters.map((l,i)=>`<b style="--c:${t.colors[i]};--i:${i}">${l}</b>`).join("")}</div><em class="fn-cap">5 lenses</em><i class="fn-ln"></i>
        <span class="fn-out">How might we…?</span></div>`:t.visual==="vpc"?`<div class="tool-vpc" aria-hidden="true"><div class="vpc-pair"><i class="vpc-sq"></i><span class="vpc-br">${["#19E3A0","#FF3B6B","#FF3B6B"].map((c,i)=>`<b style="--c:${c};--i:${i}"></b>`).join("")}</span><i class="vpc-d"></i></div><span class="hub">offer ✦ need</span></div>`:t.visual==="journey"?`<div class="tool-jrn" aria-hidden="true"><div class="jrn-row">${[0,1,2,3,4].map(i=>`<b style="--c:hsl(${275-i*26} 95% 64%);--i:${i}"></b>`).join("")}</div><svg viewBox="0 0 150 60"><defs><linearGradient id="jg" x1="0" y1="0" x2="0" y2="60" gradientUnits="userSpaceOnUse"><stop offset=".1" stop-color="#19E3A0"/><stop offset=".5" stop-color="#FFD43B"/><stop offset=".9" stop-color="#FF3B6B"/></linearGradient></defs><path class="jrn-line" d="M15 30 C30 20 40 15 45 16 C60 18 65 50 75 50 C90 50 95 30 105 28 C120 26 128 20 135 16" pathLength="100"/><circle class="jrn-low" cx="75" cy="50" r="5"/></svg><span class="hub">one journey, five stages</span></div>`:t.visual==="empathy"?`<div class="tool-emp" aria-hidden="true"><div class="emp-grid">${[["SAYS","#2EC4FF"],["THINKS","#FF3B6B"],["DOES","#19E3A0"],["FEELS","#FFD43B"]].map(([l,c],i)=>`<b style="--c:${c};--i:${i}"><span>${l}</span></b>`).join("")}<i class="emp-face">You</i></div><span class="hub">one person, four views</span></div>`:t.visual==="affinity"?`<div class="tool-aff" aria-hidden="true">${[["#A58BFF",40,26,22,40,-8],["#EC4899",150,118,88,40,6],["#2FD1C5",96,92,152,40,-5],["#A58BFF",18,128,22,62,7],["#EC4899",128,18,88,62,-6],["#2FD1C5",58,134,152,62,5],["#A58BFF",160,60,22,84,-4],["#EC4899",98,40,88,84,8],["#2FD1C5",34,82,152,84,-7]].map(([c,x0,y0,x1,y1,r],i)=>`<i style="--c:${c};--x0:${x0}px;--y0:${y0}px;--x1:${x1}px;--y1:${y1}px;--r:${r}deg;--i:${i}"></i>`).join("")}${[["#A58BFF",17],["#EC4899",83],["#2FD1C5",147]].map(([c,x])=>`<em style="--c:${c};left:${x}px"></em>`).join("")}<span class="hub">notes → insights</span></div>`:t.visual==="bmc"?`<div class="tool-bmc" aria-hidden="true"><div class="bmc-grid">
        ${[["kp",8,"#A58BFF"],["ka",7,"#8B7BFF"],["kr",6,"#7B8CFF"],["vp",2,"#EC4899"],["cr",4,"#3D9BFF"],["ch",3,"#2FD1C5"],["cs",1,"#FFB23F"],["co",9,"#FF7B8A"],["rs",5,"#46D69A"]].map(([a,n,c])=>`<b style="grid-area:${a};--c:${c};--i:${n-1}"><span>${n}</span></b>`).join("")}</div>
        <span class="hub"><strong style="background-image:linear-gradient(135deg,#FFB23F,#EC4899,#3D9BFF,#46D69A)">9</strong>blocks</span></div>`:t.visual==="fishbone"?`<div class="tool-fish" aria-hidden="true"><svg viewBox="0 0 200 130"><path class="fs-tail" d="M30 65L12 47M30 65L12 83"/><path class="fs-sp" d="M30 65H146"/>${[[62,"#A58BFF",-1],[96,"#3D9BFF",-1],[130,"#2FD1C5",-1],[62,"#FF7BB8",1],[96,"#FFB23F",1],[130,"#46D69A",1]].map(([x,c,d],i)=>`<path class="fs-b" style="--c:${c}" d="M${x} 65L${x-20} ${65+d*42}"/><polygon class="fs-n" style="--c:${c};--i:${i}" points="-3,-5 3,-5 6,0 3,5 -3,5 -6,0" transform="translate(${x-12} ${65+d*25})"/>`).join("")}<path class="fs-hd" d="M146 46Q188 50 190 65Q188 80 146 84Z"/><circle class="fs-eye" cx="172" cy="60" r="2.6"/></svg><em>many causes → one problem</em></div>`:t.visual==="steps"?`<div class="tool-steps" aria-hidden="true"><div class="st-row">${[["W","#A58BFF","wish"],["O","#3D9BFF","outcome"],["O","#2FD1C5","obstacle"],["P","#EC4899","plan"]].map(([l,c,w],i)=>`<b style="--c:${c};--i:${i}"><span>${l}</span><small>${w}</small></b>`).join("")}</div><span class="hub">if… then I will…</span></div>`:t.visual==="fold"?`<div class="tool-fold" aria-hidden="true"><svg class="fd-sheet" viewBox="-52 -52 104 104"><path class="fd-b" d="M-48-48H48V48H-48Z"/><path class="fd-v" d="M-48-48L48 48M48-48L-48 48"/><path class="fd-m" d="M-48 0H48"/></svg><em>flat → folded</em></div>`:t.visual==="rebel"?`<div class="tool-rebel" aria-hidden="true"><svg viewBox="0 0 200 130"><rect class="rb-wall" x="30" y="14" width="140" height="90"/>${[[150,30],[160,70],[120,22],[152,98],[90,18]].map(([x,y],i)=>`<path class="rb-l" style="--i:${i}" d="M32 102L${x} ${y}"/>`).join("")}<path class="rb-bad" d="M32 102C70 96 96 50 128 60S170 40 192 18"/><path class="rb-bad2" d="M32 102C60 70 66 112 98 92"/><text class="rb-no" x="104" y="122">no</text></svg><em>follow the rule → break it</em></div>`:t.visual==="rings"?`<div class="tool-rings" aria-hidden="true"><svg viewBox="0 0 200 130"><defs><path id="hm-line" d="M34 82C50 40 66 34 78 62S100 104 118 74S146 30 166 50"/></defs>${[[46,"#FF4FD8"],[40,"#05060A"],[34,"#3FA9FF"],[28,"#05060A"],[22,"#6A5CFF"],[16,"#05060A"],[10,"#FF4FD8"],[6,"#05060A"]].map(([w,c],i)=>`<use href="#hm-line" class="hm-r" style="--w:${w}px;--c:${c};--i:${i}"/>`).join("")}<use href="#hm-line" class="hm-core"/><circle class="hm-knot" cx="100" cy="98" r="3.6"/></svg><em>your hand → your mark</em></div>`:t.visual==="triptych"?`<div class="tool-trip" aria-hidden="true"><div class="tp-fr"><i class="tp-s"></i><b class="tp-c"><span>✦</span></b><i class="tp-s"></i><em class="tp-g">Merry Christmas</em></div><em>1843 layout</em></div>`:t.visual==="cube"?`<div class="tool-cube" aria-hidden="true"><div class="cube">${["f","b","l","r","t","d"].map(f=>`<span class="${f}"></span>`).join("")}</div><em>.glb → .js</em></div>`:t.visual==="matrix"?`<div class="tool-grid" aria-hidden="true">
        <span class="tq" style="--c:#46D69A">Quick<br>wins</span><span class="tq r" style="--c:#3D9BFF">Major<br>projects</span>
        <span class="tq b" style="--c:#EC4899">Fill-ins</span><span class="tq r b" style="--c:#FFB23F">Thankless<br>tasks</span>
        ${[["#46D69A",24,26,0],["#3D9BFF",74,22,1],["#46D69A",36,38,2],["#EC4899",28,76,3],["#FFB23F",78,74,4]].map(([c,x,y,i])=>`<i style="--c:${c};left:${x}%;top:${y}%;--i:${i}"></i>`).join("")}
        <em class="ax ay">Impact</em><em class="ax axx">Effort</em>
        </div>`:t.visual==="grid"?`<div class="tool-grid" aria-hidden="true">
        <span class="tq" style="--c:#A58BFF">Keep<br>satisfied</span><span class="tq r" style="--c:#FF7B8A">Manage<br>closely</span>
        <span class="tq b" style="--c:#3D9BFF">Monitor</span><span class="tq r b" style="--c:#2FD1C5">Keep<br>informed</span>
        ${[["#FF7B8A",78,22,0],["#A58BFF",26,30,1],["#2FD1C5",80,72,2],["#3D9BFF",30,78,3],["#FF7B8A",62,38,4]].map(([c,x,y,i])=>`<i style="--c:${c};left:${x}%;top:${y}%;--i:${i}"></i>`).join("")}
        <em class="ax ay">Power</em><em class="ax axx">Interest</em>
      </div>`:t.shape?`<div class="tool-tiles ${t.shape}" aria-hidden="true"><div class="tt-board">
        ${t.letters.map((l,i)=>`<b style="--c:${t.colors[i]};--i:${i};--dur:${Math.max(7,t.letters.length)}s"><span>${l}</span></b>`).join("")}</div>
        <span class="hub"><strong style="background-image:linear-gradient(135deg,${t.colors.join(",")})">${t.letters.length}</strong>${t.hub}</span>
      </div>`:`<div class="tool-wheel" aria-hidden="true" style="--n:${t.letters.length}">
        <i class="ring"></i>
        ${t.letters.map((l,i)=>`<b style="--c:${t.colors[i]};--a:${(360/t.letters.length*i-90).toFixed(2)}deg;--i:${i}">${l}</b>`).join("")}
        <span class="hub"><strong style="background-image:linear-gradient(135deg,${t.colors.join(",")})">${t.letters.length}</strong>${t.hub}</span>
      </div>`}
      <div>${isNewDemo(t)?'<span class="tag new" style="margin-right:6px">New</span>':""}<span class="tag">${t.tag||(t.id==="pshe"?"Career growth":"Idea generation")}</span><h3>${esc(t.name)}</h3><p>${esc(t.line)}</p>
      <p class="tool-meta"><span class="label">Credit</span> ${esc(t.credit)}<br><span class="label">Time</span> ${esc(t.time)}${t.added?`<br><span class="label">Posted</span> ${dateLabel(t.added)}`:""}</p></div>
      <span class="tool-cta"><span class="btn-grad">${esc(t.cta||"Start "+t.name)} <span class="arr">→</span></span><small>Free · no sign-up</small></span></a>`).join("")}
    <div class="banner"><span aria-hidden="true">✦</span><span><b>More frameworks are on the way,</b> each credited to the people who created it. Want one sooner? <a href="mailto:hello@inventndiscover.com">Tell us which</a>.</span></div>
  </div>`;
}

function communitiesBlock(){
  return `<section class="block" id="communities"><div class="sec-head"><div><h2 class="sec-title">Communities</h2><p class="sec-sub">Groups behind the events above. Visit their pages to join; their next event shows up here when it's listed.</p></div><a class="btn ghost" href="#submit" data-go="submit" data-kind="community">+ List your community</a></div>
    <div class="grid">${COMMUNITIES.map(commCard).join("")}</div></section>`;
}

function viewSubmit(){
  if(state.submitted){
    const s=state.submitted;
    return `<div class="page-head"><div class="wrap"><h1 class="mega">Thanks</h1></div></div>
    <div class="wrap" style="padding-top:28px"><div class="done">
      <span class="status-pill">Pending review</span>
      <h2 style="font-size:24px;margin:14px 0 6px">“${esc(s.title)}” is with a curator</h2>
      <p style="color:var(--ink2);margin:0 0 16px">Reference <span style="font-family:var(--mono)">${s.ref}</span>. A curator checks the details and the link, usually within two days, and replies to the email you gave if anything is missing.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-again>Submit another</button><a class="btn ghost" href="#discover" data-go="discover">Back to events</a></div>
    </div></div>`;
  }
  const k=state.submitKind, cats=["AI","Design","UX","XR","Startup","Tech","Art","Culture","Climate","Education"];
  const areaList=[...new Set([...AREAS(),"Bandra West","BKC","Colaba","Fort","Navi Mumbai","Online"])].sort();
  const field=(id,label,type="text",opts={})=>`<div class="field ${opts.full?"full":""}"><label for="${id}">${label}${opts.req?' <span style="color:var(--warn)">*</span>':""}</label>
    ${type==="textarea"?`<textarea id="${id}" name="${id}" ${opts.req?"required":""}></textarea>`:type==="select"?`<select id="${id}" name="${id}">${opts.options.map(o=>`<option>${o}</option>`).join("")}</select>`:`<input id="${id}" name="${id}" type="${type}" ${opts.req?"required":""} ${opts.ph?`placeholder="${opts.ph}"`:""}>`}
    ${opts.hint?`<span class="hint">${opts.hint}</span>`:""}</div>`;
  let body="";
  if(k==="event") body=
    field("title","Event title","text",{req:1,full:1})+
    field("desc","Description","textarea",{req:1,full:1,hint:"What will people do or learn? Two or three sentences."})+
    field("date","Date","date",{req:1})+field("start","Start time","time",{req:1})+
    field("venue","Venue","text",{req:1,ph:"Name of the place, or “Online”"})+field("area","Area","select",{options:areaList})+
    field("cat","Category","select",{options:cats})+field("fmt","Format","select",{options:["Offline","Online","Hybrid"]})+
    field("reg","Registration link","url",{req:1,full:1,ph:"https://luma.com/…",hint:"Where people sign up. We send visitors there; we never take registrations ourselves."})+
    field("org","Organiser","text",{req:1})+field("price","Price in ₹","number",{hint:"Leave empty or 0 if free."})+
    `<div class="field full"><span style="font-weight:600;font-size:14px">Who is it for?</span><div class="checks">${["Student","Developer","Founder","Professional","Open to All"].map(a=>`<label><input type="checkbox" name="aud" value="${a}">${a}</label>`).join("")}</div></div>`;
  if(k==="demo") body=
    field("title","Product name","text",{req:1})+field("line","One-line description","text",{req:1})+
    field("desc","What does it do, and for whom?","textarea",{req:1,full:1})+
    field("makers","Makers","text",{req:1,hint:"Names, separated by commas."})+field("inst","College or startup","text")+
    field("cat","Category","select",{options:["AI","XR","UX","Design","Hardware","Games","Civic"]})+field("stage","Stage","select",{options:["Concept","Prototype","Live"]})+
    field("try","Link to try it","url",{ph:"https://…"})+field("video","Demo video link","url",{ph:"YouTube or Vimeo"})+
    field("tools","Tools used","text",{full:1,ph:"Unity, React, ESP32…"});
  if(k==="community") body=
    field("title","Community name","text",{req:1})+field("area","Area","select",{options:areaList})+
    field("desc","Who is it for, and what do you do together?","textarea",{req:1,full:1})+
    field("meets","How often do you meet?","text",{ph:"e.g. First Saturday of the month"})+field("site","Website or social link","url",{ph:"https://…"});
  return `
  <div class="page-head"><div class="wrap head-row"><div><div class="kicker"><span class="pill">Submit</span></div><h1 class="mega">Submit</h1><p>Share an event, a demo or a community. A curator reviews everything before it goes live, usually within two days.</p></div></div></div>
  <div class="wrap" style="padding-top:28px">
    <div class="seg" role="group" aria-label="What are you submitting" style="margin-bottom:24px">${[["event","Event"],["demo","Demo"],["community","Community"]].map(([v,l])=>`<button data-kind="${v}" aria-pressed="${k===v}">${l}</button>`).join("")}</div>
    <form class="form" data-submit novalidate>${body}${field("email","Your email","email",{req:1,ph:"you@example.com",hint:"Only used to reply about this submission."})}
      <input type="text" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
      <div class="field full" style="flex-direction:row;gap:10px;align-items:center"><button class="btn taxi" type="submit">Send for review</button><span class="hint" id="formErr" role="alert"></span></div>
    </form>
    <p class="hint" style="font-size:12.5px;color:var(--ink3);margin-top:16px">Submissions go to ${FORM_INBOX}. Nothing is published until a curator has checked it.</p>
  </div>`;
}

function viewCurator(){
  const found=RUNS.reduce((s,r)=>s+r.found,0), pub=EVENTS.length, dup=RUNS.reduce((s,r)=>s+r.dup,0);
  return `
  <div class="page-head"><div class="wrap head-row"><div><div class="kicker"><span class="pill">Team only</span><span class="label">Sign-in required in the full build</span></div><h1 class="mega">Curator desk</h1><p>Everything the discovery run finds lands here. Events only reach Discover once their date, place and link are confirmed.</p><div style="margin-top:14px">${freshLine()}</div></div></div></div>
  <div class="wrap">
    <section class="block" style="padding-top:28px">
      <div class="sec-head"><div><h2 class="sec-title">Preview time of day</h2><p class="sec-sub">The site changes its colours and photos with Mumbai time. Pick a mood to check how it looks, then use the menu to visit any page. Visitors always see Auto.</p></div></div>
      <div class="tod-note" role="group" aria-label="Time of day">${[["auto","Auto (Mumbai time)"],["dawn","Dawn"],["day","Day"],["golden","Golden hour"],["night","Night"]].map(([k,l])=>`<button data-tod="${k}" aria-pressed="${todMode===k}">${l}</button>`).join("")}</div>
    </section>
    <section class="block" style="padding-top:28px">
      <div class="stats">
        <div><span class="label">Listings checked</span><b class="num">${found}</b></div>
        <div><span class="label">Published</span><b class="num">${pub}</b></div>
        <div><span class="label">Need a date</span><b class="num">${QUEUE.length}</b></div>
        <div><span class="label">Duplicates merged</span><b class="num">${dup}</b></div>
        <div><span class="label">Live now</span><b class="num">${LIVE().length}</b></div>
      </div>
    </section>

    <section class="block">
      <div class="sec-head"><div><h2 class="sec-title">Review queue</h2><p class="sec-sub">These pages didn't show a readable date. Open the source, enter the date and time, then approve. Confidence shows how sure the extraction was about each field.</p></div></div>
      ${QUEUE.length?QUEUE.map(reviewCard).join(""):`<div class="empty">Queue is clear.</div>`}
    </section>

    <section class="block">
      <div class="sec-head"><div><h2 class="sec-title">How events arrive</h2><p class="sec-sub">A scheduled job runs daily. Visitors never wait for a web search; the site reads from the stored list.</p></div></div>
      <div class="pipe">${[["Sources","Luma, Meetup, AllEvents, the submit form","c","System"],["Discovery","Find candidate event pages","s","Web search"],["Extraction","Read title, date, venue, price into fields; blank if unsure","g","AI"],["Classification","Category, tags, audience","g","AI"],["Duplicates","Same event on two sites?","g","AI + rules"],["Review","Approve, add a date, merge or reject","h","Curator"],["Published","Shown on the site until the event ends","c","System"]].map(([a,b,cls,w])=>`<div class="step"><span class="who ${cls}">${w}</span><b>${a}</b><span style="color:var(--ink2)">${b}</span></div>`).join("")}</div>
    </section>

    <section class="block">
      <div class="sec-head"><div><h2 class="sec-title">Latest discovery run</h2><p class="sec-sub">${fmtRefreshed()}</p></div></div>
      <div class="tbl-wrap"><table><thead><tr><th>Source</th><th>What was checked</th><th>Found</th><th>Published</th><th>Need review</th><th>Duplicates</th><th>Skipped</th><th>Why skipped</th></tr></thead>
      <tbody>${RUNS.map(r=>`<tr><td>${esc(r.src)}</td><td>${esc(r.what)}</td><td class="num">${r.found}</td><td class="num">${r.pub}</td><td class="num">${r.review}</td><td class="num">${r.dup}</td><td class="num">${r.skip}</td><td>${esc(r.note)}</td></tr>`).join("")}</tbody></table></div>
    </section>
  </div>`;
}
function reviewCard(q){
  const confRow=(k,v)=>v==null?`<div class="conf-row"><span class="label">${k}</span><span style="font-size:12px;color:var(--ink3)">Entered by organiser</span><span></span></div>`:`<div class="conf-row"><span class="label">${k}</span><span class="bar"><i class="${v<75?"lo":""}" style="width:${Math.max(v,3)}%"></i></span><span class="num">${v}%</span></div>`;
  const needsDate=!q.day;
  return `<article class="review">
    <div>
      <div class="label">${esc(q.cat)} · ${esc(q.area)} · via ${esc(q.src)}</div>
      <h3>${esc(q.title)}</h3>
      ${q.why?`<p style="margin:8px 0 0;font-size:13px;color:var(--warn)">${esc(q.why)}</p>`:""}
      ${q.url?`<p style="margin:8px 0 0;font-size:13px"><a href="${esc(q.url)}" target="_blank" rel="noopener">Open source page ↗</a></p>`:""}
      ${needsDate?`<div class="pick"><label for="d-${q.qid}">Date<input type="date" id="d-${q.qid}" value="${q.hint||""}"></label><label for="t-${q.qid}">Start<input type="time" id="t-${q.qid}"></label></div>`:`<p style="margin:8px 0 0;font-size:13px">${fmtDay(q.day)}${q.time?", "+t12(q.time):""}</p>`}
      <div class="review-actions">
        <button class="btn small" data-approve="${q.qid}">Approve</button>
        <button class="btn ghost small" data-reject="${q.qid}">Reject</button>
      </div>
    </div>
    <div class="conf"><span class="label">Extraction confidence</span>${confRow("Date",q.conf?.date)}${confRow("Place",q.conf?.place)}${confRow("Category",q.conf?.category)}</div>
  </article>`;
}

/* Event and demo detail sheets */
function openSheet(html,label){
  closeSheet();
  const s=document.createElement("div");s.className="scrim";s.id="scrim";
  s.innerHTML=`<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}" style="position:relative"><button class="icon-btn close" data-close aria-label="Close">✕</button>${html}</div>`;
  document.body.appendChild(s);document.body.style.overflow="hidden";
  s.querySelector("[data-close]").focus();
}
function closeSheet(){const s=$("#scrim");if(s){s.remove();document.body.style.overflow=""}}
function eventSheet(id){
  const e=EVENTS.find(x=>x.id===id);if(!e)return;
  // Each published event has its own page with a proper link preview; share that page.
  const page=/^[a-z0-9-]+$/.test(e.id)&&EVENTS_RAW.some(x=>x.id===e.id)?`https://inventndiscover.com/events/${e.id}/`:(e.url||"");
  // Links shared from our own buttons carry ?utm_source=..., so GoatCounter shows where visits came from (canonical keeps the path clean).
  const tag=(u,src)=>u.startsWith("https://inventndiscover.com/")?u+(u.includes("?")?"&":"?")+"utm_source="+src:u;
  const text=encodeURIComponent(`${e.title} · ${fmtDay(e.day)}${e.time?", "+t12(e.time):""} · ${e.area}\n${tag(page,"whatsapp")}`);
  const dateLine=e.lastDay!==e.day?`${fmtDay(e.day)} to ${fmtDay(e.lastDay)}`:fmtDay(e.day);
  openSheet(`${cover(e.cat,CAT[e.cat].c,e.id,{tag:e.cat})}
  <div class="sheet-body">
    <div><div class="label">${esc(e.org)}</div><h2>${esc(e.title)}</h2></div>
    <div class="facts">
      <div><span class="label">When</span><b>${dateLine}</b>${esc(whenText(e))}</div>
      <div><span class="label">Where</span><b>${esc(e.area)}</b>${esc(e.venue)}</div>
      <div><span class="label">Entry</span><b>${esc(e.priceNote||priceShort(e))}</b></div>
      <div><span class="label">For</span><b>${esc(e.aud.join(", "))}</b></div>
    </div>
    <p style="margin:0;font-size:16px">${esc(e.desc)}</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap">${e.tags.map(t=>`<span class="tag">${esc(t)}</span>`).join("")}</div>
    ${e.url?`<a class="btn taxi" href="${esc(e.url)}" target="_blank" rel="noopener">${e.access==="approval"?"Apply":"Register"} on ${esc(e.src)} ↗</a>`:`<button class="btn taxi" disabled>No registration link yet</button>`}
    <div class="note">Source: ${esc(e.src)}${e.also?` (also listed on ${esc(e.also)})`:""} · ${esc(e.verified)} · updated ${fmtRefreshed()}. Details can change, so confirm on the organiser's page before you go.</div>
    <div><div class="label" style="margin-bottom:8px">Share</div>
      <div class="share"><a class="btn ghost small" href="https://wa.me/?text=${text}" target="_blank" rel="noopener">WhatsApp</a>${e.url?`<a class="btn ghost small" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(tag(page,"linkedin"))}" target="_blank" rel="noopener">LinkedIn</a><button class="btn ghost small" data-copy="${esc(page)}">Copy link</button>`:""}${saveBtn(e.id)}</div>
      ${e.url?`<p class="url" style="margin:10px 0 0">${esc(e.url)}</p>`:""}</div>
  </div>`,e.title);
}
function demoSheet(id){
  const d=DEMOS.find(x=>x.id===id);if(!d)return;
  const real=d.inst!=="Example";
  const top=d.video?`<video class="demo-video" src="${d.video}" poster="${d.poster||""}" controls playsinline preload="metadata"></video>`:d.sheetImg?`<img class="demo-video" src="${d.sheetImg}" alt="${esc(d.name)}">`:cover(d.name.split(" ")[0],CAT[d.cat].c,d.id+"x",{tag:d.cat,stamp:d.status});
  openSheet(`${top}
  <div class="sheet-body">
    <div><div class="label">${d.kind==="tutorial"?"Origami tutorial":real?esc([d.cat,...(d.also||[])].join(" · "))+" demo":"Example demo"}</div><h2>${esc(d.name)}</h2><p style="margin:6px 0 0;color:var(--ink2);font-size:17px">${esc(d.line)}</p></div>
    <p style="margin:0;font-size:16px">${esc(d.desc)}</p>
    ${d.credit?`<div class="credit-box">${d.credit}</div>`:""}
    <div class="facts"><div><span class="label">Stage</span><b>${esc(d.status)}</b></div><div><span class="label">Made by</span><b>${esc(d.makers.join(", "))}</b></div><div style="grid-column:1/-1"><span class="label">Built with</span><b>${esc(d.tools.join(" · "))}</b></div></div>
    ${real?(d.url?`<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn taxi" href="${d.url}" target="_blank" rel="noopener">${d.cta||"Open the simulation"} ↗</a></div>${d.vr?`<div class="note"><b>Experience it in VR.</b> Put on your Meta Quest, open the Meta Quest browser, go to <b style="overflow-wrap:anywhere">${esc(d.vr)}</b> and tap <b>Enter VR</b>.</div>`:""}${d.needs?`<div class="note">${esc(d.needs)}</div>`:""}`:d.video?`<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="${d.video}" download>Download the video</a></div>`:""):`<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn taxi" disabled>Try the demo ↗</button><button class="btn ghost" disabled>Watch video</button></div>
    <div class="note"><b>Example.</b> This shows the format of a demo page. Real demos open the maker's live link or video.</div>`}
  ${d.thanks?`<p style="margin:0;padding:14px 16px;border-radius:14px;border:1px solid rgba(142,123,255,.6);background:rgba(142,123,255,.08);box-shadow:0 0 18px rgba(142,123,255,.35),inset 0 0 14px rgba(255,178,63,.08);color:var(--acc-hi);font-size:16px;font-weight:600;text-shadow:0 0 8px rgba(255,178,63,.75),0 0 18px rgba(255,123,92,.45)">${esc(d.thanks)}</p>`:""}
  </div>`,d.name);
}

/* Hero: the Sea Link photograph drawn on a canvas, with its lamps lit and traffic
   moving along the deck. Deck points are in photo coordinates (0–1), so the lights
   stay on the bridge at any screen size. */
/* Time of day in Mumbai decides the accent colour and which photo grade is shown.
   Dawn 5:00–8:00 · Day 8:00–16:30 · Golden hour 16:30–19:30 · Night 19:30–5:00 */
const TOD_LABEL={dawn:"Dawn",day:"Day",golden:"Golden hour",night:"Night"};
// How lit the city is in each phase: bridge lamps, traffic lights, how much to darken for text
const TOD_LIGHT={dawn:{lamp:.35,car:.5,shade:.84,haze:"255,150,170"},day:{lamp:0,car:.18,shade:.8,haze:"160,200,255"},golden:{lamp:.55,car:.75,shade:.84,haze:"255,150,70"},night:{lamp:1,car:1,shade:.86,haze:"150,120,255"}};
function phaseNow(){
  const [h,m]=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date()).split(":").map(Number);
  const t=h*60+m;
  return t>=300&&t<480?"dawn":t>=480&&t<990?"day":t>=990&&t<1170?"golden":"night";
}
let todMode="auto", PHASE=phaseNow();
const img=n=>PHOTOS[n][PHASE];
const heroPhotos={};for(const ph of ["dawn","day","golden","night"]){const i=new Image();i.src=PHOTOS.sealink[ph];heroPhotos[ph]=i}
function applyPhase(ph,rerender){
  const changed=ph!==PHASE; PHASE=ph;
  document.documentElement.setAttribute("data-tod",ph);
  document.querySelectorAll(".tod-note button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.tod===todMode));
  if(changed&&rerender)render();
}
setInterval(()=>{if(todMode==="auto")applyPhase(phaseNow(),true)},60000);
let neckRAF=0;
const DECK=[[0,.748],[.147,.692],[.294,.648],[.441,.603],[.588,.558],[.706,.518],[.794,.480],[.868,.442],[.919,.410],[.949,.382]];
function deckAt(t){ // point and depth along the deck, t from 0 (near, left) to 1 (far, right)
  const f=t*(DECK.length-1), i=Math.min(DECK.length-2,Math.floor(f)), k=f-i;
  return [DECK[i][0]+(DECK[i+1][0]-DECK[i][0])*k, DECK[i][1]+(DECK[i+1][1]-DECK[i][1])*k];
}
/* Depth parallax for the hero photo.
   images/sealink-depth.png is a grey "depth map": white = near (trees, near deck), black = far (sky, skyline).
   When the pointer moves (or the phone tilts), each pixel shifts by an amount set by its depth,
   so near things slide more than far things and the flat photo feels 3D. */
const heroDepth=new Image();heroDepth.src="images/sealink-depth.png";
function heroGL(cv){
  let c=document.getElementById("neckgl");
  if(!c){c=document.createElement("canvas");c.id="neckgl";c.setAttribute("aria-hidden","true");
    c.style.cssText="position:absolute;inset:0;width:100%;height:100%;z-index:-3;display:block;pointer-events:none";
    cv.parentElement.insertBefore(c,cv)}
  const gl=c.getContext("webgl",{antialias:false,alpha:false}); if(!gl)return null;
  const sh=(t,src)=>{const o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);return o};
  const pr=gl.createProgram();
  gl.attachShader(pr,sh(gl.VERTEX_SHADER,"attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"));
  gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,`precision mediump float;
    uniform sampler2D img,dep; uniform vec2 res,orig,size,base,off; uniform float time;
    void main(){
      vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);
      vec2 uv=(px-orig)/size;
      float d=texture2D(dep,clamp(uv,0.,1.)).r;          // depth here (0 far .. 1 near)
      uv=(px-orig-(base+off*d))/size;                    // shift by depth
      d=texture2D(dep,clamp(uv,0.,1.)).r;                 // look again at the shifted spot
      uv=(px-orig-(base+off*d))/size;
      // gentle ripple, only where the water mask (green channel) says "sea";
      // ripples get smaller toward the horizon, like real perspective
      float w=texture2D(dep,clamp(uv,0.,1.)).g, near=clamp((uv.y-.38)*1.6,0.,1.);
      float ph=7./max(uv.y-.34,.03)+uv.x*3.+time*.7;      // slow swells
      uv+=w*near*vec2(.0045*sin(ph),.006*cos(ph*.7));
      vec4 c=texture2D(img,clamp(uv,0.,1.));
      float band=sin(uv.x*22.-uv.y*40.+time*.9)*.5+.5; band*=band*band;  // soft drifting light on the water
      gl_FragColor=vec4(c.rgb*(1.+w*near*(.07*sin(ph*1.3-time)+.22*band)),1.);
    }`));
  gl.linkProgram(pr); if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return null; gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(pr,"p");gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  const tex=(unit,im)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im);return t};
  const U=n=>gl.getUniformLocation(pr,n);
  gl.uniform1i(U("img"),0);gl.uniform1i(U("dep"),1);
  let imgTex=null,shown=null;
  return {canvas:c,draw(photo,W,H,dpr,dx,dy,s,bx,by,ox,oy,t){
    if(c.width!==Math.round(W*dpr)||c.height!==Math.round(H*dpr)){c.width=Math.round(W*dpr);c.height=Math.round(H*dpr)}
    if(shown!==photo){if(imgTex)gl.deleteTexture(imgTex);imgTex=tex(0,photo);if(!shown)tex(1,heroDepth);shown=photo}
    gl.viewport(0,0,c.width,c.height);
    gl.uniform2f(U("res"),c.width,c.height);gl.uniform2f(U("orig"),dx*dpr,dy*dpr);
    gl.uniform2f(U("size"),photo.width*s*dpr,photo.height*s*dpr);
    gl.uniform2f(U("base"),bx*dpr,by*dpr);gl.uniform2f(U("off"),ox*dpr,oy*dpr);gl.uniform1f(U("time"),t||0);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }};
}
let heroGLx;
function startNecklace(){
  cancelAnimationFrame(neckRAF);
  const cv=document.getElementById("necklace"); if(!cv)return;
  const heroPhoto=heroPhotos[PHASE], LT=TOD_LIGHT[PHASE];
  if(!heroPhoto.complete){heroPhoto.onload=startNecklace;return}
  if(!heroDepth.complete){heroDepth.onload=startNecklace;return}
  const ctx=cv.getContext("2d"), reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W=0,H=0,s=1,dx=0,dy=0,mx=0,my=0,tx=0,ty=0;
  const rnd=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
  const lamps=[...Array(46)].map((_,i)=>({t:i/45,ph:rnd(i)*6.28}));
  const cars=[...Array(18)].map((_,i)=>({t:rnd(i+40),dir:i%2?1:-1,v:.018+rnd(i+80)*.02}));
  function layout(){
    const r=cv.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
    W=r.width;H=r.height;cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);
    const iw=heroPhoto.width,ih=heroPhoto.height; s=Math.max(W/iw,H/ih)*1.04;
    const fx=W<700?.78:.62; dx=(W-iw*s)*fx; dy=(H-ih*s)*.55;
  }
  // Parallax amounts in CSS pixels: far things (depth 0) move 4 px, near things (depth 1) move 4+28 px.
  const BX=-4,BY=-2,OX=-28,OY=-14;
  const P=(u,v,d=.5)=>[dx+u*heroPhoto.width*s+tx*(BX+OX*d), dy+v*heroPhoto.height*s+ty*(BY+OY*d)];
  if(heroGLx===undefined||(heroGLx&&!heroGLx.canvas.isConnected))heroGLx=heroGL(cv); // remake after leaving Home and coming back
  let lastMove=-1e9,tilt=false;
  let last=0;
  function frame(ts){
    const time=(ts||0)/1000, dt=Math.min(.05,time-last); last=time;
    // no mouse or tilt for 4 s: a slow sway, so phones without tilt still see the depth
    if(!reduce&&!tilt&&ts-lastMove>4000){mx=.32*Math.sin(time*.23);my=.16*Math.sin(time*.17)}
    tx+=(mx-tx)*.05;ty+=(my-ty)*.05;
    ctx.clearRect(0,0,W,H);
    if(heroGLx)heroGLx.draw(heroPhoto,W,H,Math.min(devicePixelRatio||1,2),dx,dy,s,tx*BX,ty*BY,tx*OX,ty*OY,reduce?0:time);
    else ctx.drawImage(heroPhoto,dx+tx*-12,dy+ty*-6,heroPhoto.width*s,heroPhoto.height*s);
    // warm city haze behind the skyline
    let g=ctx.createRadialGradient(W*.55,H*.42,0,W*.55,H*.42,W*.6);
    g.addColorStop(0,`rgba(${LT.haze},.14)`);g.addColorStop(1,`rgba(${LT.haze},0)`);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    ctx.save();ctx.globalCompositeOperation="lighter";
    // lamps along the deck, smaller as the bridge recedes
    if(LT.lamp>0)for(const L of lamps){
      const [u,v]=deckAt(L.t), [x,y]=P(u,v-.012,.7-.4*L.t), depth=1-L.t*.7;
      const tw=(reduce?1:.8+.2*Math.sin(time*2.2+L.ph))*LT.lamp, r=(2.2*depth+.6)*tw*Math.max(.7,s*1.2);
      const gl=ctx.createRadialGradient(x,y,0,x,y,r*6);
      gl.addColorStop(0,"rgba(255,220,150,.95)");gl.addColorStop(.3,"rgba(255,170,70,.35)");gl.addColorStop(1,"rgba(255,140,40,0)");
      ctx.fillStyle=gl;ctx.beginPath();ctx.arc(x,y,r*6,0,6.283);ctx.fill();
      // reflection in the water below the deck
      const [,wy]=P(u,v+.06,.7-.4*L.t);const rg=ctx.createLinearGradient(0,wy,0,wy+50*depth);
      rg.addColorStop(0,`rgba(255,170,70,${.22*LT.lamp})`);rg.addColorStop(1,"rgba(255,170,70,0)");
      ctx.fillStyle=rg;ctx.fillRect(x-1+(reduce?0:Math.sin(time*1.5+L.ph)),wy,2,50*depth);
    }
    // traffic: white headlights one way, red tail lights the other
    for(const c of cars){
      if(!reduce){c.t+=c.dir*c.v*dt*(1.2-c.t*.6);if(c.t>1)c.t=0;if(c.t<0)c.t=1}
      const [u,v]=deckAt(c.t),[x,y]=P(u,v+(c.dir>0?.012:.02),.7-.4*c.t),depth=1-c.t*.7,r=1.6*depth+.5;
      const col=c.dir>0?"255,70,60":"235,240,255";
      const gl=ctx.createRadialGradient(x,y,0,x,y,r*5);gl.addColorStop(0,`rgba(${col},${.95*LT.car})`);gl.addColorStop(1,`rgba(${col},0)`);
      ctx.fillStyle=gl;ctx.beginPath();ctx.arc(x,y,r*5,0,6.283);ctx.fill();
    }
    ctx.restore();
    // keep the headline readable on the left
    g=ctx.createLinearGradient(0,0,W,0);g.addColorStop(0,`rgba(5,6,10,${LT.shade})`);g.addColorStop(.5,`rgba(5,6,10,${LT.shade*.45})`);g.addColorStop(1,"rgba(5,6,10,0)");
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,"rgba(5,6,10,.55)");g.addColorStop(.25,"rgba(5,6,10,0)");ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    if(!reduce&&document.getElementById("necklace")===cv)neckRAF=requestAnimationFrame(frame);
  }
  layout();frame(0);
  cv.parentElement.onpointermove=e=>{const r=cv.getBoundingClientRect();mx=(e.clientX-r.left)/r.width-.5;my=(e.clientY-r.top)/r.height-.5;lastMove=performance.now()};
  // phone tilt (works on Android; iPhone asks for permission, so it keeps the slow sway)
  window.__heroTilt=e=>{if(e.gamma==null)return;tilt=true;mx=Math.max(-.5,Math.min(.5,e.gamma/40));my=Math.max(-.5,Math.min(.5,(e.beta-45)/50))};
  if(!window.__tiltOn){window.__tiltOn=1;addEventListener("deviceorientation",e=>window.__heroTilt&&window.__heroTilt(e))}
  if(!window.__neckResize){window.__neckResize=1;addEventListener("resize",()=>{if(document.getElementById("necklace"))startNecklace()})}
}

/* Global search overlay: live results across everything */
function resultsHTML(raw){
  const q=raw.trim().toLowerCase();
  if(!q)return `<p class="label" style="margin:6px 10px">Type a word, or a sentence like “free AI events this weekend”, then press Enter</p>`;
  // match the start of words, so "ai" finds "AI Meetup" but not "Mumbai"
  const re=new RegExp("(^|[^a-z0-9])"+q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
  const m=s=>re.test(s.toLowerCase());
  const ev=LIVE().filter(e=>m(e.title+" "+e.cat+" "+e.area+" "+e.org+" "+e.tags.join(" "))).slice(0,5);
  const co=COMMUNITIES.filter(c=>m(c.name+" "+c.focus)).slice(0,3);
  const ar=ARTICLES.filter(a=>m(a.title+" "+a.tag)).slice(0,3);
  const de=DEMOS.filter(d=>m(d.name+" "+d.line+" "+d.cat)).slice(0,3);
  const grp=(t,items)=>items.length?`<h4 class="label">${t}</h4>${items.join("")}`:"";
  return grp("Events",ev.map(e=>`<button type="button" data-open-event="${e.id}"><span>${esc(e.title)}</span><span class="src">${rel(e.day)}</span></button>`))
    +grp("Communities",co.map(c=>`<button type="button" data-go="communities"><span>${esc(c.name)}</span><span class="src">${esc(c.area)}</span></button>`))
    +grp("Insights",ar.map(a=>`<button type="button" data-ext="${a.url}"><span>${esc(a.title)}</span><span class="src">↗</span></button>`))
    +grp("Demos",de.map(d=>`<button type="button" data-open-demo="${d.id}"><span>${esc(d.name)}</span><span class="src">${esc(d.cat)}</span></button>`))
    || `<p style="margin:10px;color:var(--ink2)">Nothing matches “${esc(raw)}”. Press Enter to search events by meaning instead.</p>`;
}
const hq=document.getElementById("hq"), hres=document.getElementById("hres");
function showH(){hres.innerHTML=resultsHTML(hq.value);hres.hidden=false}
function hideH(){hres.hidden=true}
hq.addEventListener("focus",showH);
hq.addEventListener("input",showH);
hq.addEventListener("keydown",e=>{if(e.key==="Escape"){hq.value="";hideH();hq.blur()}});
document.addEventListener("pointerdown",e=>{if(!e.target.closest(".hsearch"))hideH()});
document.addEventListener("keydown",e=>{if(e.key==="/"&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();hq.focus()}});
function openSearch(){
  closeSheet();
  const o=document.createElement("div");o.className="overlay";o.id="searchOv";
  o.innerHTML=`<div class="spanel" role="dialog" aria-modal="true" aria-label="Search">
    <form class="search-in" data-sentence><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><label for="gq" style="position:absolute;left:-9999px">Search everything</label><input id="gq" placeholder="Events, communities, articles…" autocomplete="off"></form>
    <div class="sres" id="sres"><p class="label" style="margin:4px 10px">Press Enter to turn a sentence into event filters</p></div></div>`;
  document.body.appendChild(o);
  const inp=$("#gq");inp.focus();
  inp.addEventListener("input",()=>{
    const q=inp.value.trim().toLowerCase(), box=$("#sres");
    if(!q){box.innerHTML=`<p class="label" style="margin:4px 10px">Press Enter to turn a sentence into event filters</p>`;return}
    const m=s=>s.toLowerCase().includes(q);
    const ev=LIVE().filter(e=>m(e.title+" "+e.cat+" "+e.area+" "+e.org+" "+e.tags.join(" "))).slice(0,5);
    const co=COMMUNITIES.filter(c=>m(c.name+" "+c.focus)).slice(0,3);
    const ar=ARTICLES.filter(a=>m(a.title+" "+a.tag)).slice(0,3);
    const de=DEMOS.filter(d=>m(d.name+" "+d.line+" "+d.cat)).slice(0,3);
    const grp=(t,items)=>items.length?`<h4 class="label">${t}</h4>${items.join("")}`:"";
    box.innerHTML=grp("Events",ev.map(e=>`<button data-open-event="${e.id}"><span>${esc(e.title)}</span><span class="src">${rel(e.day)}</span></button>`))
      +grp("Communities",co.map(c=>`<button data-go="communities"><span>${esc(c.name)}</span><span class="src">${esc(c.area)}</span></button>`))
      +grp("Insights",ar.map(a=>`<button data-ext="${a.url}"><span>${esc(a.title)}</span><span class="src">↗</span></button>`))
      +grp("Demos",de.map(d=>`<button data-open-demo="${d.id}"><span>${esc(d.name)}</span><span class="src">${esc(d.cat)}</span></button>`))
      || `<p style="margin:10px;color:var(--ink2)">Nothing matches “${esc(inp.value)}”. Press Enter to search events by meaning instead.</p>`;
  });
}
function closeSearch(){$("#searchOv")?.remove()}

/* =========================================================
   6. ROUTER + INTERACTIONS
   ========================================================= */
const VIEWS={home:viewHome,discover:viewDiscover,invent:viewInvent,learn:viewLearn,tools:viewTools,insights:viewInsights,submit:viewSubmit};
/* The curator desk is not linked anywhere. It opens only at this unlisted address. */
const DESK="desk-hnljwj364a";
VIEWS[DESK]=viewCurator;
const blankF=()=>({when:"all",area:"all",cat:"all",fmt:"all",cost:"all",aud:"all",q:""});
function render(){
  $("#main").innerHTML=VIEWS[state.view]();
  document.querySelectorAll(".nav a").forEach(a=>a.getAttribute("data-go")===state.view?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current"));
  const c=$("#savedCount");c.hidden=saved.size===0;c.textContent=saved.size;
  tick();
  startNecklace();
  flipArrivals();
}
// Count each section as its own page in GoatCounter (the private desk is never counted)
function countView(v){try{if(window.goatcounter&&window.goatcounter.count&&v!==DESK)window.goatcounter.count({path:"/#"+v,title:v})}catch(e){}}
function go(v){
  // Communities now sits inside Discover: old #communities links land on that section.
  const toComm=v==="communities";if(toComm)v="discover";
  state.view=VIEWS[v]?v:"home";
  if(location.hash!=="#"+state.view)history.replaceState(null,"","#"+state.view);
  render();countView(toComm?"communities":state.view);
  const sec=toComm&&$("#communities");
  if(sec)sec.scrollIntoView();else window.scrollTo({top:0});
}
function tick(){const c=$("#clock");if(c)c.textContent=new Intl.DateTimeFormat("en-IN",{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false,timeZone:"Asia/Kolkata"}).format(new Date())+" IST"}
setInterval(tick,1000);

document.addEventListener("click",ev=>{
  const t=ev.target.closest("button,a");if(!t)return;
  const d=t.dataset;
  if(d.close!==undefined){closeSheet();return}
  if(t.id==="boardToggle"){toggleBoard();return}
  if(d.tod){todMode=d.tod;applyPhase(d.tod==="auto"?phaseNow():d.tod,true);toast(d.tod==="auto"?`Following Mumbai time: ${TOD_LABEL[PHASE]}`:`Previewing ${TOD_LABEL[d.tod].toLowerCase()}`);return}
  if(t.closest(".hres")){hideH();hq.blur()}
  if(d.openX){ev.preventDefault();closeSearch();xSheet(d.openX);return}
  if(d.openEvent){ev.preventDefault();closeSearch();eventSheet(d.openEvent);return}
  if(d.openDemo){ev.preventDefault();closeSearch();demoSheet(d.openDemo);return}
  if(d.ext){const a=document.createElement("a");a.href=d.ext;a.target="_blank";a.rel="noopener";a.click();return}
  if(d.save){ev.preventDefault();const id=d.save;saved.has(id)?saved.delete(id):saved.add(id);persistSaved();
    document.querySelectorAll(`[data-save="${id}"]`).forEach(b=>{b.setAttribute("aria-pressed",saved.has(id));b.setAttribute("aria-label",saved.has(id)?"Remove from saved":"Save event")});
    const c=$("#savedCount");c.hidden=saved.size===0;c.textContent=saved.size;toast(saved.has(id)?"Saved in this browser":"Removed from saved");return}
  if(d.copy){navigator.clipboard?.writeText(d.copy).then(()=>toast("Link copied")).catch(()=>toast("Copy didn't work here. Select the link below and copy it."));return}
  if(d.example){runSentence(d.example);return}
  if(d.when&&t.tagName==="A"){ev.preventDefault();state.f={...blankF(),when:d.when};state.understood=[];go("discover");return}
  if(d.when){state.f.when=d.when;state.understood=[];render();return}
  if(d.cost){ev.preventDefault();state.f={...blankF(),cost:d.cost};state.understood=[];go("discover");return}
  if(d.aud){ev.preventDefault();state.f={...blankF(),aud:d.aud};state.understood=[];go("discover");return}
  if(d.clear!==undefined){state.f=blankF();state.understood=[];render();return}
  if(d.dcat){state.demoCat=d.dcat;render();return}
  if(d.dstatus){state.demoStatus=d.dstatus;render();return}
  if(d.kind&&t.tagName==="BUTTON"){state.submitKind=d.kind;render();return}
  if(d.again!==undefined){state.submitted=null;render();return}
  if(d.approve||d.reject){curate(d);return}
  if(d.go){ev.preventDefault();closeSheet();closeSearch();$("#cityMenu").hidden=true;
    if(d.kind){state.submitKind=d.kind;state.submitted=null}
    if(d.go==="submit"&&!d.kind)state.submitted=null;
    go(d.go);return}
});
document.addEventListener("click",ev=>{
  if(ev.target.id==="scrim")closeSheet();
  if(ev.target.id==="searchOv")closeSearch();
  const menu=$("#cityMenu"),btn=$("#cityBtn");
  if(btn.contains(ev.target)){menu.hidden=!menu.hidden;btn.setAttribute("aria-expanded",!menu.hidden)}
  else if(!menu.contains(ev.target)){menu.hidden=true;btn.setAttribute("aria-expanded","false")}
  if(ev.target.closest("[data-city]")){menu.hidden=true;toast("Mumbai MMR is the only live city for now")}
});
document.addEventListener("keydown",ev=>{if(ev.key==="Escape"){closeSheet();closeSearch();$("#cityMenu").hidden=true}});
$("#savedBtn").addEventListener("click",()=>{
  const list=EVENTS.filter(e=>saved.has(e.id)).sort((a,b)=>a.at-b.at);
  openSheet(`<div class="sheet-body" style="padding-top:56px"><h2>Saved events</h2>${list.length?`<div class="grid" style="grid-template-columns:1fr">${list.map(eventCard).join("")}</div>`:`<p style="color:var(--ink2)">Nothing saved yet. Tap the bookmark on any event to keep it here. Saved events stay in this browser.</p>`}</div>`,"Saved events");
});
document.addEventListener("change",ev=>{
  const t=ev.target;
  if(t.dataset.f){state.f[t.dataset.f]=t.value;state.understood=[];render()}
  if(t.dataset.sort!==undefined){state.sort=t.value;render()}
});
document.addEventListener("submit",ev=>{
  const form=ev.target;ev.preventDefault();
  if(form.dataset.sentence!==undefined){const v=form.querySelector("input").value.trim();closeSearch();if(form.classList.contains("hsearch")){hideH();hq.blur()}if(v)runSentence(v);return}
  if(form.dataset.digest!==undefined){const i=form.querySelector("input");if(!i.checkValidity()){toast("Enter a valid email address");return}
    const b=form.querySelector("button");b.disabled=true;b.textContent="Adding…";
    sendForm({_subject:"Newsletter sign-up",email:i.value.trim(),list:"Weekly digest"})
      .then(()=>{form.innerHTML=`<p style="margin:0;font-weight:600">You're on the list. The first edition will land in your inbox.</p>`})
      .catch(()=>{b.disabled=false;b.textContent="Subscribe";toast("Couldn't sign you up just now. Please try again, or email "+FORM_INBOX)});
    return}
  if(form.dataset.submit!==undefined){
    const missing=[...form.querySelectorAll("[required]")].filter(x=>!x.value.trim()||!x.checkValidity());
    form.querySelectorAll(".err").forEach(e=>e.remove());
    if(missing.length){
      missing.forEach(x=>{const e=document.createElement("span");e.className="err";e.textContent=x.type==="url"?"Enter a full link starting with https://":"This is needed";x.closest(".field").appendChild(e)});
      $("#formErr").textContent=`${missing.length} ${missing.length===1?"field needs":"fields need"} attention`;
      missing[0].focus();return;
    }
    const fd=new FormData(form), title=fd.get("title");
    if(fd.get("_honey"))return;
    const ref="ID-"+String(hash(title+Date.now())%100000).padStart(5,"0");
    const kind=state.submitKind, data={_subject:`New ${kind} submission: ${title} (${ref})`,type:kind,reference:ref};
    for(const [k,v] of fd.entries()){if(k==="_honey")continue;data[k]=data[k]?data[k]+", "+v:v}
    const btn=form.querySelector('button[type="submit"]');btn.disabled=true;btn.textContent="Sending…";$("#formErr").textContent="";
    sendForm(data).then(()=>{state.submitted={title,ref};render();window.scrollTo({top:0})})
      .catch(()=>{btn.disabled=false;btn.textContent="Send for review";$("#formErr").innerHTML=`Couldn't send just now. Please try again, or email <a href="mailto:${FORM_INBOX}">${FORM_INBOX}</a>.`});
  }
});

/* Curator actions: approving moves a candidate into the live list */
function curate(d){
  const id=d.approve||d.reject, i=QUEUE.findIndex(q=>q.qid===id);if(i<0)return;
  const q=QUEUE[i];
  if(d.reject){QUEUE.splice(i,1);toast("Rejected. It won't be suggested again.");render();return}
  const day=q.day||$(`#d-${q.qid}`)?.value, time=q.time||$(`#t-${q.qid}`)?.value;
  if(!day){toast("Add the date from the source page first");$(`#d-${q.qid}`)?.focus();return}
  QUEUE.splice(i,1);
  const f=q.full||{};
  EVENTS.push(buildEvent({id:q.qid+"-"+day,title:q.title,cat:CAT[q.cat]?q.cat:"Tech",tags:[q.cat],area:q.area,venue:f.venue||"Venue on the event page",start:time?`${day}T${time}`:day,end:null,timeNote:time?null:"Time on the event page",fmt:f.fmt||"Offline",
    price:f.price??0,priceNote:q.access==="approval"?"Free · approval required":(f.price?`₹${f.price}`:"Free"),aud:f.aud?.length?f.aud:["Open to All"],src:q.src,url:q.url,org:f.org||q.title.split(":")[0],access:q.access,desc:f.desc||"Details checked on the source page by a curator.",verified:"Confirmed by curator"}));
  toast("Approved. It's now live in Discover.");
  render();
}

function fromHash(){const h=location.hash.replace("#","");if(h==="communities"){go(h);return}if(VIEWS[h]&&h!==state.view){state.view=h;render();window.scrollTo({top:0})}}
window.addEventListener("hashchange",fromHash);
applyPhase(PHASE,false);
state.view=VIEWS[location.hash.replace("#","")]?location.hash.replace("#",""):"home";
render();
if(location.hash==="#communities")go("communities");
