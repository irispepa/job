/** Everything said in the kitchen. Twelve words or fewer, and he means every one. */
export const CHEF = {
  start: ['Right. Let us cook like management is watching. It is.', 'I am a chef. I have always been a chef.', 'Today I plate for promotion.', 'Good morning, team. The team is me.'],
  second: ['Second shift. I have been noticed. By me.', 'Lasagna today. I see it as a ladder.', 'Let us take this lasagna offline. Into the oven.'],
  third: ['Final shift. I have ironed my ambition.', 'Flaming pudding. This is my five year plan.', 'If this goes well, I get a lanyard.'],
  perfect: ['Exceeds expectations.', 'Put that in my annual review.', 'That plate has leadership potential.', 'Chef\'s kiss. Self-awarded.', 'Document that.', 'I would promote that plate.', 'I will be citing that plate.', 'Somebody fetch HR. Good news for once.'],
  combo: ['I am basically middle management now.', 'My performance is trending upward.', 'This is a career-defining doughnut.', 'I can smell the corner office.'],
  served: ['Actioned.', 'Delivered. On brand.', 'Adequate. I will not be sleeping.', 'Next item on the agenda.'],
  burnt: ['That is not burnt. That is a bold direction.', 'Let us reframe the smoke.', 'I will take that learning to my grave.', 'It is charcoal-forward.'],
  late: ['They left? Before the vision landed?', 'I will circle back to that guest. Forever.', 'Time is a soft deadline.', 'He was not a culture fit.'],
  wrong: ['They did not order it. They needed it.', 'I was being proactive.', 'Customer feedback is a gift. I return gifts.'],
  plates: ['We are pivoting to bowls.', 'Those plates were a stretch goal.', 'Crockery is a mindset.'],
  ratlost: ['That rat outranks me. How?', 'The rat filed in triplicate.', 'Beaten to middle management by a rat.'],
  rat: ['Is that rat from Compliance?', 'He has a clipboard. I want a clipboard.', 'Sir, this is a clean kitchen. Shoo.'],
  ratgone: ['Out. And take your findings with you.', 'Meeting adjourned, rodent.', 'I shall escalate you, sir. Outside.'],
  fire: ['Small fire. Big opportunity.', 'We have a hot new initiative.', 'Nobody tell my manager. I am my manager.'],
  fireout: ['Fire closed. Ticket resolved.', 'Put out. Like me, in the reorganisation.', 'I have extinguished bigger careers.'],
  firelost: ['The fire had more drive than I did.', 'In fairness, it was very committed.'],
  power: ['Who cut the power? Not us. What us?', 'Dark. Ideal for a hei... high-end dinner.', 'Nobody panic. I trained in the dark.'],
  powerback: ['Light restored. I accept the applause.', 'And we are back in the black.'],
  glaze: ['Mr Glaze! Here is a taste of my potential.', 'Sir! You are inside your own portrait. Inspired.', 'Act natural. I am natural. I am a chef.'],
  slips: ['When we rob... robustly season the soup.', 'I am here for the vault. The VAULT of flavour.', 'The crew will... the crew of cooks. Obviously.', 'Nobody suspects the chef. Of being excellent.', 'What was I sent here for? Ah yes. Excellence.', 'My contact said steal hearts. I think. Hearts?'],
  mercy: ['He saw nothing. I also saw nothing. Teamwork.', 'The inspector and I have an understanding. I do not.', 'Was that a shrug? I am being mentored.'],
  win: ['I would like to thank myself, for believing in me.', 'I came here to do a job. This one.', 'Mother said I would never be Assistant to anything.'],
  turret: ['And I am to cater the turret room. Finally, responsibility.', 'The turret room wants lasagna. Then lasagna shall it fear.'],
  lost: ['I prefer to call it a leadership opportunity.'],
} as const;
export const INSPECTOR = {
  burnt: ['Carbon. Undeclared.', 'That was food. Was.'], late: ['A guest has expired. His patience, I mean.', 'Slow. I have noted how slow. Slowly.'], wrong: ['Unsolicited dinner.', 'Nobody asked. I asked. Nobody.'],
  plates: ['Crockery. Everywhere. Deliberate?', 'That stack was a cry for help.'], rat: ['My colleague has shown me his findings.', 'The rat was very thorough.'], fire: ['Fire. In a kitchen. Unheard of.', 'That is hotter than regulation warm.'],
  favor: ['I saw nothing. I am on level nine.', 'Saw what? There is a Sogglet on my screen.', 'We are even, tell your friend. He cheats.', 'Not now. I am evolving something.'],
} as const;
export const BARNABY = { want: ['I am tasting! Feed the portrait!', 'Is that for me? Everything is for me!', 'Spoon! In! Now!'], good: ['Magnificent! I made that!', 'Tastes like me! Well done, me!', 'Glorious! Everybody wait politely!'], huff: ['I shall chew nothing, then.', 'My portrait is very disappointed.'] } as const;
export const DINER = { wrong: ['How generous! I shall not.', 'A surprise! Do take it away!'], late: ['I have filled up on waiting. Thank you!', 'Lovely wait! Goodbye!'] } as const;
export const SHIFTS = [
  { title: 'Shift one', line: 'Breakfast, for people who own breakfast.' },
  { title: 'Shift two', line: 'New on the menu. Nobody asked me.' },
  { title: 'Shift three', line: 'Three stars or three violations.' },
] as const;
export const PROMPTS = {
  dough: 'Tap the dough', fry: 'Wait for gold on the clock…', gold: 'Gold! Tap it out!', glaze: 'Glazed. Tap it to send it to the pass.', drag: 'You can drag food too', order: 'Match the ticket: tap its crate', soup: 'Green ticket: tap the vegetables', chopped: 'Chopped. Tap it into the pot.', sink: 'Plates are piling up. Tap the sink!',
  rat: 'A rat with a clipboard! Tap him!', fire: 'Fire! Tap it!', power: 'Power cut! Tap the red switch!', glaze2: 'Mr Glaze wants a taste. Tap him!', lasagna: 'Blue ticket: tap the pasta', pudding: 'Yellow ticket: tap the pudding',
} as const;
export const PHOTOS = {
  burnt: { tower: 'DOUGHNUT: DECEASED', soup: 'SOUP: NOW A SOLID', lasagna: 'LASAGNA NOIR', pudding: 'PUDDING, CREMATED' }, late: 'STILL WAITING (1974)', wrong: 'NOBODY ORDERED THIS', plates: 'PLATES: LOAD-BEARING', rat: 'RAT FILED FIRST', fire: 'FIRE: NOT ON MENU',
  soup: 'SOUP ON SOUP', beard: 'BEARD IN PUDDING', hat: 'HAT FOUND IN TOWER', nap: 'CHEF ASLEEP IN LASAGNA', juggle: 'UNLICENSED JUGGLING',
} as const;
export const END = {
  win: { headlines: ['Promoted, somehow', 'Assistant to the Pass', 'Employee of the minute', 'Leadership has been plated'], quips: ['The disguise now has a pension.', 'He has asked us to book an appointment.', 'The mission is going well. He has no idea.', 'The badge has its own weather.'] },
  lose: { headlines: ['Closed by clipboard', 'Three strikes, one chef', 'Closed until further soup', 'Shut, with photographs'], quips: ['He has asked for the photos. For his portfolio.', 'The inspector described it as "a lot".', 'The soup of the day is evidence.', 'The rat has been promoted instead.'] },
} as const;
