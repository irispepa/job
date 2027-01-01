/** Every word in the getaway. Twelve words or fewer each. */
export const DRIVER = {
  start: ['Mirrors, signal, neither. Off we go.', "I've driven this route in my head. We were airborne.", 'Seatbelts are for passengers who doubt me.', 'Eleven examiners said no. The road says maybe.'],
  night: ['Headlights are a crutch. Fine, they are on.', "It's dark. That's what horns are for.", 'I drive better at night. Nobody can see it.', 'Docks. Lovely. Plenty of things to miss.'],
  drift: ['That was parallel parking, at speed.', 'I meant all of that.', 'The back is overtaking the front. Normal.', 'Sideways is still a direction.', 'Corners are just roads with opinions.'],
  stand: ['Somebody left a doughnut stand in my lane.', 'I have a sprinkle in my ear. Worth it.', 'Breakfast. Handled.', 'That stand came out of nowhere. Again.', "I'll write them a lovely note."],
  wall: ['That wall was indicating left.', 'Tight squeeze. For the wall.', "It's a dent. Dents are aerodynamic.", "Who puts a city here?"],
  car: ['He should have been somewhere else. We agree now.', 'I had right of way. And left.', 'Exchanged details. At speed.', 'That one goes to dispute number ten.'],
  jump: ['Technically I passed the flying part.', 'The van is now a plane. Act natural.', 'Nothing in the Highway Code about this.', 'Wheels are optional. I have always said so.'],
  near: ['Missed. You are welcome.', 'I could read his newspaper. Good crossword.', 'That is called a courtesy gap.', 'Plenty of room. Negative room.'],
  recover: ['Three-point turn. I counted one point.', 'And we are back. Nobody saw.', 'That was a tactical pause.', 'The van wanted a rest.'],
  free: ['Shook them. Did anyone film that?', 'They drive like people with licences.', 'Goodbye, officers. Nice hats.', 'See? Ignore a problem at speed and it shrinks.'],
  boxed: ['They are very close. Rude, but very close.', 'I have them surrounded, from the inside.', "Sideways! Sideways is my best direction!", 'Nobody panic. I have a plan. Panic.'],
  dispute: ['Dispute! That wall was a judge.', 'A two? The landing alone was a seven!', 'I dispute all three. And gravity.', 'Number ten. I am disputing number ten.', "You marked me down for the moon?", 'The wedding loved it!'],
  park: ['Parallel. Textbook. Write it down.', 'That is a pass. That is a PASS.', 'Parked. On purpose. Ask anyone.', 'And THAT is how you reverse. Forwards.'],
} as const;
/** The rest of the crew, sliding about in the back. */
export const BACK: Array<['muscle' | 'safecracker' | 'lookout' | 'insideman', string]> = [
  ['muscle', 'My soup is on the ceiling, dear.'], ['safecracker', 'I CANNOT HEAR MYSELF SHOUT BACK HERE!'], ['lookout', 'Is this the lift?'], ['insideman', 'I have a shift at six, you know.'],
  ['muscle', 'Slow down, petal. There are robots crossing.'], ['safecracker', 'I AM SITTING ON SOMETHING WARM!'], ['lookout', "Could we crash somewhere with signal?"], ['insideman', 'Chef will ask about these tyre marks.'],
  ['muscle', 'Who needs the toilet? Too late.'], ['safecracker', 'WE HAVE PASSED THE SAME FLAMINGO TWICE!'], ['lookout', 'Bumpy map. Two stars.'], ['insideman', 'Mr. Glaze would never corner like this.'],
  ['muscle', "I've known trifles hold together better than this van."], ['safecracker', 'I COUNTED THE DOORS! IT DID NOT TAKE LONG!'],
];
export const DOORLESS: Array<['muscle' | 'safecracker' | 'lookout' | 'insideman', string]> = [
  ['muscle', 'Bit of a draught, dear.'], ['safecracker', 'WE HAVE LOST A DOOR! I LIKED THAT DOOR!'], ['insideman', 'Hello. We are not in here.'], ['lookout', 'Did someone open a window?'],
];
/** Glaze Security, through a loudhailer. Always polite. */
export const LAW = {
  start: ['Good evening. Kindly be arrested at your earliest convenience.', 'You are being pursued. Please rate your pursuit so far.', 'Do pull over. We have brought biscuits.', 'This is a chase. Apologies for any chase caused.'],
  chase: ['Kindly explode at your convenience.', 'Your driving is important to us.', 'Please stop. Or carry on. But please stop.', 'We admire the van. Regretfully, freeze.', 'Would sir prefer the large handcuffs?', 'You dropped a cone. We have kept it safe.', 'Mind the pavement. It minds you.', 'Forgive the siren. It is his first day.'],
  lunge: ['Excuse me. Coming through. Beg pardon.', 'May I ram you? Thank you.', 'So sorry. This will be a small nudge.', 'Pardon my bumper.'],
  shunt: ['Thank you for the lift.', 'I withdraw the nudge.', 'Entirely my fault. Lovely drifting.', 'Spinning. How refreshing.'],
  box: ['You are surrounded. Please enjoy our proximity.', 'Kindly fold yourself into custody.', 'We do hope we are not crowding you.', 'Almost arrested. Do hold still.'],
  detour: ['We know a nicer way round. See you shortly.', 'The long way. An excellent choice, for us.', 'Do take the corners slowly. We are catching up.', 'That gate is ours. So is this street.'],
  lost: ['We appear to have misplaced you. Our apologies.', 'If found, kindly return yourself.', 'Your escape is important to us.'],
  bridge: ['After you.', 'No, no. After you.', 'I simply could not.', 'I insist.', 'Age before beauty.', 'You are too kind. After you.'],
  sea: ['We regret the splash.', 'Man overboard. Correctly, and in order.', 'The doughnut has chosen freedom.'],
} as const;
export const OWNER = ['Thank you for your custom.', 'Thank you for your custom. Do come through again.', 'That will be four hundred and twelve doughnuts.', 'No charge. I needed the sit down.'] as const;
export const GATE = {
  shut: ["GATE'S SHUT! I KNOW A REMOTE! IT IS IN A SAFE!", 'SHUT! THAT GATE IS SHUT! I SAID IT QUIETLY!'],
  long: ['FINE! THE LONG WAY! IT IS LONGER!', 'GO ROUND! I WILL SHOUT DIRECTIONS! ROUND!', 'SCENIC! LOVELY! HURRY UP!'],
  through: ['GATE OPEN! DUCKS! SO MANY DUCKS!', 'IN WE GO! MIND THE STATUES! DO NOT MIND THE STATUES!'],
} as const;
export const JUDGES = { names: ['Style', 'Landing', 'Regret'], sets: [['2.1', '1.4', 'NO'], ['3.8', '2.0', 'WHY'], ['4.4', '0.5', 'MY CAR']], bests: ['9.9', '9.8', 'LEGAL'] } as const;
/** What the van goes through when it all goes wrong. Each loss gets a longer list. */
export const CRASHES = [
  ['Fruit', 'Glass', 'Washing', 'More fruit', 'A greenhouse'],
  ['Fruit', 'A wedding', 'Glass', 'A piano', 'A different wedding', 'The driving test centre'],
  ['Glass', 'Another wedding', 'A bouncy castle', 'A dinosaur', 'The same dinosaur', 'A fireworks shop', 'The moon'],
] as const;
export const PROMPTS = { steer: 'Slide a thumb to steer', drift: 'Hold the other thumb to drift', release: 'Let go for a boost', box: 'Drift to shake them off', stand: 'Doughnuts are good luck. Hit them.' } as const;
export const RESULT = {
  win: ['Parked. Perfectly. By accident.', 'Twelfth time lucky', 'Lost the law entirely', 'A pass, if you squint'],
  winQuip: ['The van is now legally a fountain. Great Wi-Fi.', 'No witnesses. Several thousand doughnuts.', 'The examiner has asked us never to call again.', 'Everything that fell off was optional.'],
  lose: ['Ten disputed. One dented.', 'The wall had right of way', 'Everyone out, very politely', 'Not technically a stop'],
  loseQuip: ['The judges were unmoved. The van was not.', 'He is disputing the scores. And the moon.', 'Security have waved us off with a leaflet.', 'The van will be fine. The van is fine. Is it?'],
} as const;
/** Shop fronts: name, strapline. Front boards, then the signs that stick out over the pavement. */
export const SHOPS = [
  [['Crumbs & Daughters', 'solicitors'], ['Second-Hand Firsts', 'almost new'], ['The Ethical Burglar', 'locks, mostly'], ['Hats Before Lunch', 'no refunds, no lunch'], ['Gregory', 'just Gregory'], ['Ladders Underfoot', 'one step at a time'], ['Discount Opera', 'loud by the metre'], ['Soup & Regret', 'open late'], ['Left Shoes Only', 'try next door'], ['Right Shoes Only', 'try next door'], ['Mostly Lamps', 'one chair'], ['The Quiet Drum Shop', 'please do not'], ['Aunt Agony', 'answers while you wait'], ['Fresh Yesterday', 'bakery'], ['Umbrella Hospital', 'walk-ins welcome'], ['Cheese, Probably', 'do not ask']],
  [['Rope & Hope', 'ship supplies'], ['The Damp Anchor', 'a pub, legally'], ['Nets, No Questions', 'wholesale'], ['Lost Parcels Found', 'finders keepers'], ['All-Night Dentist', 'you chew, we do'], ['Glaze Spares', 'holes sold separately'], ['Karaoke Court', 'sing or appeal'], ['Tattoos, Erasable', 'for the undecided'], ['Hot Towels', 'cold towels also'], ['Noodles at Dawn', 'bring a second'], ['The Last Arcade', 'this one is the last'], ['Midnight Haberdasher', 'urgent buttons'], ['Cod Almighty', 'fish, reverently'], ['Barge Storage', 'large storage'], ['Casino of Chance', 'the other one cheats'], ['Sleep Rentals', 'by the wink']],
] as const;
export const BLADES = [
  ['NO\nENTRY\nPLEASE', 'FREE\nADVICE\n$4', 'WIGS\nON\nTICK', 'OPEN\nISH', 'TEA\nAND\nSYMPATHY', 'PIANOS\nLIFTED', 'SLOW\nROBOTS', 'YOU\nARE\nTHERE', 'MOUSTACHE\nMOT', 'KEYS\nCUT\nLOOSE', 'POSH\nCHIPS', 'GIANT\nTEASPOONS', 'CLOCKS\nMORE OR\nLESS', 'NAPS\n50c', 'EXACT\nCHANGE\nONLY', 'LOST?\nGOOD'],
  ['EELS\n24 HRS', 'GOOD\nLUCK', 'LIVE\nBINGO', 'NO\nDIVING\nVANS', 'GLAZE\nIT', 'SOCKS\nSOCKS\nSOCKS', 'WARM\nDOOR', 'HOTEL\nMINUS', 'PIES\nOR\nELSE', 'EXIT\n(NOT\nYOURS)', 'BOATS\nFOR\nSOME', 'DANCE\nAT OWN\nRISK', 'DUMPLING\nCOURT', 'FOG\nSOLD\nHERE', 'PAWN\nTHE\nMOON', 'HONK IF\nGLAZED'],
] as const;
export const POSTERS = ['Obey. Kindly.', 'A hole new city', 'I am behind you', 'Smile. I insist.'] as const;
/** Overhead gantries on the ring road, and the plates round the garage. */
export const ROADSIGNS = ['ALL ROUTES\nEVENTUALLY', 'DOCKS  1\nREGRET  2', 'SLOW DOWN\nFOR THE VIEW', 'SHORTCUT', 'GARAGE\nPRIVATE', 'LONG WAY', 'FREE WI-FI', 'MARKET\nNO VANS', 'TEST CENTRE\nCLOSED BY VAN', 'ROAD CLOSED\nSORRY', 'JUST MARRIED\nMIND OUT', 'ONE LANE\nAFTER YOU'] as const;
export const ALL_LINES: string[] = [...Object.values(DRIVER).flat(), ...BACK.map((b) => b[1]), ...DOORLESS.map((b) => b[1]), ...Object.values(LAW).flat(), ...OWNER, ...Object.values(GATE).flat(), ...RESULT.winQuip, ...RESULT.loseQuip, ...Object.values(PROMPTS), ...POSTERS];
