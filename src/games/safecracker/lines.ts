/** Everything said inside the safe. Twelve words or fewer each. The Safecracker believes this is whispering. */
export const LINES = {
  /** First safe of a new run. */
  hello: ['SHHH! FOLLOW MY LEAD! COMPLETE SILENCE!', 'I AM WHISPERING! LIGHT UP EVERY LOCK!', 'SOFT HANDS! SOFT VOICE! LASER!'],
  /** Coming back to a safe already started. */
  back: ['THERE YOU ARE! I KEPT THE LASER WARM!', 'WHERE WERE WE? IN A SAFE! RIGHT!', 'I TOUCHED NOTHING! I TOUCHED ONE THING!'],
  /** The cover comes off. One per safe, in order. */
  open: [
    'ONE MIRROR! ONE LOCK! NOT ONE SOUND!',
    'A SAFE IN A SAFE! VERY NORMAL!',
    'SPARE MIRRORS! THEY GO IN THE BRASS HOLES!',
    'THE PINK ONE SPLITS THE BEAM! LIKE A SANDWICH!',
    'THOSE CLOCKS ARE ASLEEP! NOBODY SHOUT!',
    'THREE LOCKS! MY FAVOURITE NUMBER OF LOCKS!',
    'THIS SAFE IS TINY! I AM BREATHING IN!',
    'LAST SAFE! I CAN FEEL IT! MY KNEES!',
  ],
  /** A lock lights, but not the last. */
  lock: ['CLICK! DID YOU HEAR IT? I FELT IT!', 'ONE DOWN! KEEP IT DOWN!', 'THAT LOCK LIKES YOU!', 'OOH! WARM! WARM LOCK!', 'LOVELY CLICK! TEXTBOOK CLICK!', 'YES! I MEAN, SHH, YES!'],
  /** A lock goes dark again. */
  dark: ['IT WENT OUT! IT IS FINE! PROBABLY!', 'WE HAD THAT ONE! WE HAD IT!', 'GOODBYE, LITTLE LOCK!'],
  /** The safe opens. */
  solved: ['IT OPENED! NOBODY HEARD A THING!', 'CLICK! THE BEST WORD IN ENGLISH!', 'I OPENED IT WITH MY FACE!', 'THAT DOOR HIT ME! WORTH IT!', 'THE NEIGHBOURS CLAPPED! THEY HEARD EVERYTHING!', 'TEXTBOOK! I WROTE THE TEXTBOOK! IN CAPITALS!'],
  /** And inside is another safe. */
  another: ['IT IS A SMALLER SAFE!', 'INSIDE! ANOTHER SAFE! I KNEW IT!', 'OH LOOK! A SAFE! BUT LESS!', 'GUESS WHAT! IT IS A SAFE!', 'WHO KEEPS DOING THIS? I LOVE THEM!', 'SMALLER! AGAIN! WHERE DOES IT END?'],
  /** The alarm. Apologies, at volume. */
  alarm: [
    'SORRY! SORRY! THAT WAS ME! SORRY!', 'FALSE ALARM! REAL ALARM! FALSE FEELINGS!', 'I AM SO SORRY! GO BACK TO SLEEP!', 'SORRY, CLOCK! YOU LOOKED SO PEACEFUL!',
    'APOLOGIES TO EVERYONE ON THIS FLOOR!', 'NOBODY PANIC! I AM PANICKING FOR US!', 'SORRY! WE ARE THE CLEANERS! LOUD CLEANERS!', 'PRETEND TO BE A SAFE! SORRY!',
    'THAT WAS A PRACTICE ALARM! SORRY!', 'MY FAULT! OR THE LASER! MAINLY THE LASER!', 'SORRY! DID WE WAKE YOU? OBVIOUSLY!', 'I WILL WRITE THEM A CARD!',
  ],
  /** Real hints, one list for each kind of move. */
  hintTurn: ['TAP THE WOBBLY ONE! TURN IT!', 'THAT ONE IS FACING THE WRONG WAY!', 'TURN THE ONE THAT IS WIGGLING!', 'SECRET HINT! TURN THAT ONE!'],
  hintPlace: ['DRAG THE WOBBLY ONE TO THE GLOWING HOLE!', 'THAT MIRROR WANTS TO LIVE OVER THERE!', 'PUT IT IN THE HOLE THAT IS GLOWING!', 'PSST! WOBBLY ONE! GLOWING HOLE!'],
  hintLift: ['TAKE THE WOBBLY ONE OUT! IT IS BLOCKING!', 'LESS OF THAT ONE! BACK IN THE TRAY!', 'THAT ONE IS IN THE WAY! EVICT IT!', 'MOVE THE WOBBLY ONE! LET THE LIGHT PAST!'],
  /** Dragging something that is bolted down. */
  bolted: ['THAT ONE IS BOLTED DOWN! IT ONLY TURNS!', 'IT DOES NOT COME OFF! I TRIED! TEETH!'],
  /** Prodding the Safecracker. */
  poke: ['DO NOT POKE ME! I AM BEING QUIET!', 'YES? WHAT? SORRY! YES?', 'I AM LISTENING TO THE SAFE! IT SAYS CLUNK!'],
  /** The last safe has no safe in it. */
  finale: ['IT IS A GARAGE REMOTE! THE SMALLEST SAFE OF ALL!', 'EIGHT SAFES! ONE BUTTON! BEST DAY EVER!', 'A BUTTON! IN A SAFE! FOR A DOOR!'],
  /** The Muscle, by radio, when a hard safe has to be done the long way. */
  muscleLong: ["Suit yourself, petal. It can be done. Slowly.", "Right you are, love. I'll keep a face warm."],
} satisfies Record<string, readonly string[]>;

/** The faceplate, still attached to its manners. */
export const ROBOT = {
  hello: ['Good evening. I appear to be a mirror now.', 'Hello. Please mind my face. It is most of me.'],
  lift: ['Oh. We are travelling. How pleasant.', 'Thank you for holding my face.', 'Up we go. Splendid.'],
  drop: ['A lovely hole. Thank you.', 'I shall reflect on this.', 'Very snug. Five stars.', 'I do enjoy being useful.'],
  turn: ['My good side. My other good side.', 'Left cheek. Certainly.', 'As you wish.'],
  beam: ['That tickles. Please continue.', 'Warm. Very warm. No complaints.', 'I can see my house from here.'],
  alarm: ['On behalf of the alarm, do forgive me.', 'I did not see a thing.'],
  solved: ['Congratulations on your burglary.', 'Delightful. Shall I tell security?'],
} satisfies Record<string, readonly string[]>;

/** Sign on the front of each safe, as they shrink. */
export const SIGNS = ['SAFE', 'SMALLER SAFE', 'SAFE, MINI', 'SAFE (TRAVEL SIZE)', 'NOT A SAFE', 'FINE, A SAFE', 'SAFE FOR ANTS', 'LAST ONE. HONEST.'] as const;

/** Painted on the shutter, for anyone walking past. */
export const SHUTTER = ['NOTHING TO HEAR HERE', 'STILL NOTHING', 'CLOSED FOR LUNCH', 'THIS IS A WALL'] as const;

export const RESULT = {
  headline: ['Eight safes, one button', 'Cracked, quietly', 'Safe and unsound', 'Nobody heard a thing'],
  quip: ['INSIDE THE SAFE WAS A SAFE! REPEAT SEVEN TIMES!', 'THE NEIGHBOURS SENT A NOTE! IT SAYS SHHH!', 'I WHISPERED THE WHOLE WAY THROUGH!', 'ONE GARAGE REMOTE! ZERO INDOOR VOICES!'],
  /** With no alarms at all. */
  clean: ['NOT ONE ALARM! EXCEPT MY VOICE!', 'THE CLOCKS SLEPT! I DID NOT!'],
} satisfies Record<string, readonly string[]>;
