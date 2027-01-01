/** Everything anyone says on the raid. Twelve words or fewer, and nobody is joking. */
export const MUSCLE = {
  start: ['Only me, loves. I have come to rob you.', 'Morning. Is this the queue for robbing?', 'Wipe your feet, petal. We are breaking in.', 'I did forty years of dinners. This is a tower.'],
  resume: ['Where were we, loves? Ah yes. Trespassing.', 'Back again. I left my manners in here.', 'Second helpings. Form a line, please.'],
  compliment: ['Lovely bow tie, dear.', 'You have very kind rivets.', 'What a polite young appliance.', 'Beautiful posture. Was.', 'Your mother must be so proud.', 'Ever so shiny, petal.', 'You stand up straight. Well, you did.', 'That colour suits you flat.', 'Good manners cost nothing, love.', 'Mind your head. Too late.', 'I do like your hat.', 'You were very helpful.'],
  offices: ['Forty desks and not one proper lunch.', 'Nobody in this office has had a hot dinner.', 'Elbows off the desks, please.'],
  turret: ['That is a very rude machine.', 'Who let him play with his food?', 'Point that somewhere else, young man.'],
  turretWon: ['There. Now nobody has to share.', 'I have turned it off. And over.', 'You may leave the table, love.'],
  asleep: ['Bless him. Nobody finishes nine portions.', 'Shh. Best behaviour I have seen all day.', 'Sleeping on a full stomach. Textbook.'],
  tip: ['Night night, petal.', 'There we are. Recovery position. Ish.', 'Mind the sauce, love.'],
  boss: ['You will be the manager, then.', 'I would like to make a compliment.', 'Somebody has been skipping their vegetables, dear.'],
  beaten: ['You have been ever so helpful. Hold still.', 'Thank you, dear. This is the last of it.'],
  win: ['Thank you ever so much, everyone. Lovely tower.', 'That was delicious. My compliments to the floor.', 'Thank you for having me, loves. I let myself out.'],
  low: ['I am losing my patience, loves.', 'I need a sit down and a pudding.', 'My knees are filing a complaint.'],
  dinner: ['Ooh. Mash.', 'That is a proper dinner.', 'Two scoops. As nature intended.', 'Eat up, girl. Growing tower.'],
} as const;

export const ROBOT = {
  greet: ['Welcome to Glaze Tower! How may I detain you?', 'Good evening, madam! Please be arrested!', 'Hello! Are you a guest, or an incident?', 'Welcome! Your crime is important to us.', 'Lovely to see you. Kindly stop.', 'Do you have an appointment to rob us?'],
  hug: ['Complimentary hug!', 'May I hold you? Firmly?', 'Opening arms now, madam!', 'A hug is company policy!', 'Embracing the customer!'],
  stamp: ['Just a signature here, madam!', 'This may be stamped!', 'Approving you forcefully!', 'Kindly hold still for admin!', 'One copy for your records!'],
  shove: ['After you, madam!', 'Mind the tray, please!', 'Allow me to get the door!', 'Silver service, coming through!'],
  hit: ['Thank you for your feedback!', 'Ow. With respect, ow.', 'Is this gravy? How generous!', 'I have been seasoned!', 'Please do not apologise!', 'Delicious. I have no mouth.'],
  tray: ['My good tray!', 'That was a wedding gift!', 'Sorry for being behind it!'],
  flat: ['Do come again!', 'Apologies for the floor space!', 'Have a pleasant evening!', 'Thank you for choosing me!', 'I regret any inconvenience!', 'Please rate this flattening!', 'So sorry to have been tall!', 'I shall lie here, if convenient!'],
  quiet: ['Shh. He had nine portions, madam.', 'We are whispering. House rules.'],
  turret: ['TARGET ACQUIRED. TERRIBLY SORRY.', 'FIRING. DO FORGIVE THE NOISE.', 'RELOADING. YOUR CALL IS IMPORTANT TO US.'],
  lift: ['Going up. Please enjoy this silence.', 'Doors closing. Kindly mind your elbows.', 'Next floor: regret, and soft furnishings.', 'This lift has never judged anyone. Until now.'],
  door: ['This door is heavy. Thank you for noticing.', 'Please wait to be shot at.'],
} as const;

export const BOSS = {
  intro: ['Good evening! I am Head of Guest Relations.', 'Madam! Welcome to your complaint.'],
  two: ['I see. I shall fetch the forms.', 'My armour was rented, madam.'],
  three: ['Madam is now a valued emergency!', 'I must insist on insisting!'],
  charge: ['Coming through! So sorry!', 'Rushing to assist you!'],
  fan: ['Please complete all forms!', 'A short survey, madam!'],
  slam: ['Allow me to drop in!', 'Landing at your convenience!'],
  dizzy: ['One moment. The room is upselling.', 'I seem to have met the decor.'],
  beaten: ['Would madam like to speak to my manager?', 'It has been a privilege to lose to you.'],
  flat: ['Five stars.', 'Exceptional service, madam.'],
} as const;

export const OUT = {
  carry: ['This way, madam! Mind your dignity!', 'We have called you a pavement!', 'Out we go! Lovely to have had you!'],
  ask: ['How was your eviction today?', 'Kindly rate being thrown out!', 'One quick question before you fume!'],
  byStars: { 1: 'One star! We shall remove you harder next time!', 2: 'Two stars! Was it the carrying?', 3: 'Three stars! We are adequately devastated!', 4: 'Four stars! What is the fifth one hiding?', 5: 'Five stars! We will treasure your removal!', 0: 'No rating! We respect your silence, madam!' } as Record<number, string>,
  lose: { headlines: ['Politely removed', 'Shown the door', 'Out on your apron', 'Escorted with kindness'], quips: ['They held the door. Then they closed it.', 'Nobody has ever been ejected so warmly.', 'The pavement was very welcoming.', 'You left with a leaflet and a bruise.', 'Management thanks you for your visit.'] },
} as const;
export const WON = { headlines: ['Tower flattened', 'Everybody had seconds', 'Service with a wallop', 'Lunch is served'], quips: ['She thanked every one of them. Individually.', 'The carpets will never lie flat again. The robots will.', 'Nobody leaves the table until it is flat.', 'Guest Relations is now a rug.'] } as const;
export const PROMPTS = { move: 'Left thumb: walk', look: 'Right thumb: look around', fire: 'Point at a robot. The ladle does the rest.', pan: 'Big robot, big tray. Tap the pan.', ladle: 'Far away? Back to the ladle.', dodge: 'It glows amber? Step sideways.', dinner: 'School dinners restore your patience', finish: 'Walk up and thank him', hide: 'Hide behind the strongboxes when it glows', sleep: 'He is asleep. Stroll past.' } as const;
