import { isWoman } from './crowd.js';

// Who says what. Each entry is [voice line, words]. The voices are recorded with an open source speech model, none of them a real person
const T = (id, text) => ({ id, text });
const S = (name, hello, ...choices) => ({ name, hello, choices: choices.map(([say, reply, does]) => ({ say, reply, does })) });

const MENS = [
  S(
    'A fan',
    T('m1', "Hang on. You're Maddox Cole! I've got you in my fantasy team."),
    ['Good choice.', T('m1a', 'It had better pay off. I left out Maas for you.')],
    ["How's your weekend?", T('m1b', "Brilliant. Haven't slept. Sold my car to pay for the hotel.")],
    ['Any tips?', T('m1c', "Stay off the walls. That's all I've got."), 'bye'],
  ),
  S(
    'A tourist',
    T('m2', 'First time in Monaco. A sandwich just cost me forty euros.'),
    ['Where was that?', T('m2a', 'Somewhere with a view. I think I paid for the view.')],
    ['Enjoying it?', T('m2b', "I can't see a thing from my seat, and I'm having the time of my life.")],
    ['Take care.', T('m2c', 'You too, man. Good luck out there.'), 'bye'],
  ),
  S(
    'An Italian fan',
    T('m3', 'Ciao! My grandfather watched this race from that balcony, in nineteen fifty five.'),
    ['What did he say about it?', T('m3a', 'He says the cars were louder, and the wine was cheaper.')],
    ['Who do you support?', T('m3b', 'The red car. Always the red car. It is not a choice. It is a disease.')],
    ['Ciao.', T('m3c', 'Ciao, ciao. Forza!'), 'bye'],
  ),
  S(
    'Somebody waiting',
    T('m4', 'Sorry, are you in the queue, or just standing about?'),
    ['Just looking around.', T('m4a', "Fair enough. Best view's up by the casino, if your legs can take it.")],
    ['Queue for what?', T('m4b', 'The big wheel? Go at sunset. Trust me.')],
    ['See you.', T('m4c', 'Right you are. Enjoy yourself.'), 'bye'],
  ),
  S(
    'A deckhand',
    T('m5', "Dude. That yacht over there? My boss's. I'm not even allowed on it."),
    ['What do you do?', T('m5a', 'Officially, logistics. Really, I buy ice. So much ice.')],
    ['Can you get me on it?', T('m5b', "I can't get me on, man.")],
    ['Later.', T('m5c', 'Later. Win it for the little guys.'), 'bye'],
  ),
  S(
    'A Spanish fan',
    T('m6', 'The hairpin is the slowest corner of the whole season. You have to see it.'),
    ['How slow?', T('m6a', 'Like parking a car. But when you park, nobody is trying to pass you.')],
    ['Best corner?', T('m6b', 'Everybody says the tunnel. Everybody is wrong. It is the swimming pool.')],
    ['Thanks.', T('m6c', 'Suerte, my friend!'), 'bye'],
  ),
  S(
    'A local',
    T('m7', "I've lived here thirty years. You never get used to the noise. Or the prices."),
    ['What brought you here?', T('m7a', 'My wife. She was in the boat next door. Forty years ago, that was a small boat.')],
    ["When's the best time to come?", T('m7b', 'Monday morning. When you all go home.')],
    ['Good afternoon.', T('m7c', 'Good afternoon to you.'), 'bye'],
  ),
];
const WOMENS = [
  S(
    'A fan',
    T('f1', "Oh my days, it's you! Would you mind? My brother will never believe this."),
    ['Of course. Photo?', T('f1a', "Thank you! Okay, smile. Perfect. He's going to be so jealous."), 'photo'],
    ['Which car do you like?', T('f1c', "Red one. Obviously. You're standing right there.")],
    ['Sorry, in a rush.', T('f1b', 'No, of course. Good luck on Sunday!'), 'bye'],
  ),
  S(
    'A Parisian',
    T('f2', 'Bonjour! You are looking for something?'),
    ['Which way to the casino?', T('f2a', 'The casino is up the hill, the harbour is down. You cannot get lost.')],
    ['Bonjour, madame.', T('f2b', 'Ah, a polite driver. That is rare.')],
    ['Au revoir.', T('f2c', 'Au revoir!'), 'bye'],
  ),
  S(
    'A shopper',
    T('f3', "I came for the race, and I've spent the whole day looking at shoes."),
    ['Where should I go?', T('f3a', "Vauclair, by the casino. Don't look at the tags. Just hand over the card.")],
    ['Looking forward to Sunday?', T('f3b', "There's a race? I'm kidding. I'm kidding.")],
    ['Bye.', T('f3c', 'Bye! Buy something nice.'), 'bye'],
  ),
  S(
    'An Italian visitor',
    T('f4', 'Is it true you go through that tunnel flat out?'),
    ['Every lap.', T('f4a', 'You are completely mad. I love it.')],
    ['I close my eyes.', T('f4b', 'Ha! I hope that is a joke.')],
    ['Ciao.', T('f4c', 'Ciao, bello. Be careful!'), 'bye'],
  ),
  S(
    'A resident',
    T('f5', 'Careful on that crossing. There are scooters coming from every direction today.'),
    ['What do you drive?', T('f5a', "Oh, a little yellow one. It's older than I am, and faster than the bus.")],
    ['Where should I eat?', T('f5b', 'Le Grand Salon, on the square. Ask for the window.')],
    ['Thanks.', T('f5c', 'Mind how you go.'), 'bye'],
  ),
  S(
    'A bored girlfriend',
    T('f6', "My boyfriend's been explaining tyre strategy for an hour. Please, talk about anything else."),
    ['Lovely weather.', T('f6a', 'Thank you. Yes. Beautiful weather. God, that felt good.')],
    ['Well, the softs are quicker...', T('f6b', 'Oh no. Not you as well.')],
    ['I have to go.', T('f6c', 'No, take me with you!'), 'bye'],
  ),
  S(
    'A hungry tourist',
    T('f7', 'Excuse me, do you know where the good ice cream is?'),
    ['By the big wheel.', T('f7a', 'By the big wheel. Of course it is. Thank you!')],
    ['No idea.', T('f7b', "Fine. I'll do the research myself. Somebody has to.")],
    ['Bye.', T('f7c', 'Bye now!'), 'bye'],
  ),
];
export const ROLES = {
  engineer: S(
    'Your race engineer',
    T('eng', "Car's looking good, Maddox. Soft tyres, and a touch more front wing. Say the word, and we'll take you to the grid."),
    ["Let's go racing.", T('eng_go', "Right then. Helmet on. Let's go racing."), 'race'],
    ["How's the car?", T('eng_car', 'Quick. Quicker than you deserve.')],
    ['Any advice?', T('eng_tip', "Brake early for the hairpin, trust the tunnel, and don't touch anything painted white.")],
    ['Not yet.', T('eng_bye', 'Fine. Go and enjoy yourself. Be back by Sunday.'), 'bye'],
  ),
  mechanic: S(
    'A mechanic',
    T('mech', "Mind the floor, that's carbon. One kick, and it's a hundred grand."),
    ['When did you finish last night?', T('mech_a', "Four in the morning. We're a team. We share the tiredness out equally.")],
    ['Look after her.', T('mech_b', 'Will do. Bring it back in one piece, this time.'), 'bye'],
  ),
  guard: S(
    'The doorman',
    T('guard', 'Good evening, Mister Cole. Go right in.'),
    ['Busy night?', T('guard_a', 'Quiet. I like quiet.')],
    ['Thank you.', T('guard_b', 'Sir.'), 'bye'],
  ),
  police: S(
    'A police officer',
    T('cop', 'Please use the crossings, monsieur. On Sunday you drive. Today, you walk.'),
    ['Any trouble this weekend?', T('cop_a', 'Every year, one man tries to do a lap in his rental car. Every year.')],
    ['Understood.', T('cop_b', 'Bon courage.'), 'bye'],
  ),
  vauclair: S('Vauclair', T('vau', 'Welcome to Vauclair. Take your time. Everything here will fit you. We made sure of it.'), [
    'Thank you. I’ll look around.',
    T('vau_bye', 'We will see you very soon.'),
    'bye',
  ]),
  delacour: S('Delacour', T('del_', 'Good afternoon, Mister Cole. Shall we look at something that ticks?'), [
    'I’ll look around.',
    T('del_bye', 'Goodbye. Do be on time for things.'),
    'bye',
  ]),
  lysandre: S('Lysandre', T('lys', "Hi! Welcome to Lysandre. The new bags came in this morning, and we've sold nearly all of them."), [
    'I’ll look around.',
    T('lys_bye', 'Have a gorgeous weekend!'),
    'bye',
  ]),
  rossa: S(
    'Rossa Corse',
    T('ros', "Ah, Mister Cole. I was rather hoping you'd walk in. She does three hundred and forty, and she's impractical in every possible way."),
    ['Let me think about it.', T('ros_bye', "She'll still be here tomorrow. Probably."), 'bye'],
  ),
  aldwych: S('Aldwych', T('ald', 'Good afternoon, sir. The Aldwych does not hurry. It arrives.'), [
    'Good day.',
    T('ald_bye', 'Good day, sir.'),
    'bye',
  ]),
  salon: S(
    'The head waiter',
    T('din', 'Good evening! A table for you, of course. The chef saw you on television. He is very nervous.'),
    ['A table, please.', T('din_buy', 'Right away. You will not regret this.'), 'table'],
    ['Just looking.', T('din_bye', 'Come back when you are hungry. Or when you are not.'), 'bye'],
  ),
  hotel: S(
    'Reception',
    T('hotel', "Welcome back, Mister Cole. Your suite's ready. Shall I wake you in the morning, or on race day?"),
    ['In the morning.', T('hotel_a', 'Sleep well.'), 'sleep'],
    ['On race day.', T('hotel_a', 'Sleep well.'), 'raceday'],
    ['Not tired yet.', T('hotel_b', "Of course. The bar's open, if you change your mind."), 'bye'],
  ),
  bikes: S(
    'Bike rental',
    T('bike', "Bikes are twenty five for the day. Helmet's free. Dignity's extra."),
    ["I'll take one. (€25)", T('bike_go', 'Keep right, ring the bell, and watch out for the hills. They go up.'), 'bike'],
    ['Maybe later.', T('bike_bye', "No worries. They'll be here."), 'bye'],
  ),
  boats: S(
    'The harbor master',
    T('boat', "She's fuelled, she's clean, and she's yours till sundown. Mind the big ones. They don't move for anybody."),
    ['The speedboat. (€900)', T('boat_go', 'Out past the jetty, you can open her up. Inside the harbour, take it slow. Please.'), 'speedboat'],
    ['The yacht. (€12,000)', T('boat_go', 'Out past the jetty, you can open her up. Inside the harbour, take it slow. Please.'), 'yacht'],
    ['Another day.', T('boat_bye', 'Suit yourself. Lovely day for it.'), 'bye'],
  ),
  medic: S(
    'The medic',
    T('medic', "You took a proper knock there. Hold still for me. There. You're all right. Try not to do that again before Sunday."),
    ['How bad is it?', T('medic_a', "Bruised, not broken. No boats, no bikes, for an hour. I know you won't listen.")],
    ['Thank you.', null, 'bye'],
  ),
  rival: S(
    'Viktor Maas',
    T('maas', "Enjoy the view this weekend, Cole. On Sunday, you'll be looking at my gearbox."),
    ["We'll see.", T('maas_a', 'Yeah. We will.'), 'bye'],
    ["I'll be waiting at the finish.", T('maas_b', "That's what you said last year. I've still got your front wing in my garage."), 'bye'],
  ),
};
export const YELLS = { m: ['y1', 'y2', 'y5', 'y7'], f: ['y3', 'y4', 'y6', 'y8'] };
export const HAILS = { m: ['h3', 'h4', 'h7', 'h8', 'h10'], f: ['h1', 'h2', 'h5', 'h6', 'h9'] };
export const HAIL_TEXT = {
  h1: "That's Maddox Cole!",
  h2: 'Good luck on Sunday!',
  h3: 'Go on, Cole!',
  h4: 'Give them hell on Sunday!',
  h5: 'Allez, Maddox!',
  h6: 'Bonjour!',
  h7: 'Forza, Maddox!',
  h8: 'Grande!',
  h9: 'Wait, was that him?',
  h10: 'Big fan, man!',
};

let nextM = 0,
  nextF = 3;
export function scriptFor(p) {
  if (p.role && ROLES[p.role]) return ROLES[p.role];
  if (p.who === 'police') return ROLES.police;
  if (p.who === 'guard') return ROLES.guard;
  if (!p.script) p.script = isWoman(p.who) ? WOMENS[nextF++ % WOMENS.length] : MENS[nextM++ % MENS.length];
  return p.script;
}

// The words at the bottom of the screen, and your answers
export class Talk {
  constructor(sound, input, crowd) {
    Object.assign(this, { sound, input, crowd });
    this.el = document.getElementById('talk');
    this.el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) this.pick(+b.dataset.i);
    });
    addEventListener('keydown', (e) => {
      if (!this.who) return;
      if (/^Digit[1-4]$/.test(e.code)) this.pick(+e.code.slice(5) - 1);
      else if (e.code === 'Escape') this.close();
    });
  }
  open(p, on) {
    this.who = p;
    this.on = on;
    this.s = scriptFor(p);
    this.used = new Set();
    p.busy = true;
    if (p.mate) p.mate.busy = true;
    if (p.with) p.with.busy = true;
    if (p.chat) p.chat.people.forEach((q) => q !== p && q.rig.play(q.female ? 'flisten' : 'listen', 0.5));
    this.say(this.s.hello);
  }
  say(line) {
    const p = this.who;
    this.line = line;
    this.sound.hush();
    if (line) this.sound.voice(line.id, { at: p, gain: 1.5, solo: true });
    const sits = p.seat || p.sits;
    if (!sits) p.rig.play(p.female ? 'ftalk' : 'talk', 0.35);
    this.t = 0;
    this.draw();
  }
  draw() {
    const s = this.s;
    this.el.innerHTML = `<b>${s.name}</b><p>${this.line ? this.line.text : ''}</p><div>${s.choices.map((c, i) => (this.used.has(i) && c.does !== 'bye' ? '' : `<button data-i="${i}"><kbd>${i + 1}</kbd>${c.say}</button>`)).join('')}</div>`;
    this.el.classList.add('show');
    this.input.free = true;
    if (document.pointerLockElement) document.exitPointerLock();
  }
  pick(i) {
    const c = this.s && this.s.choices[i];
    if (!c || !this.who || (this.used.has(i) && c.does !== 'bye')) return;
    this.used.add(i);
    if (c.does && c.does !== 'photo') {
      const p = this.who,
        on = this.on;
      if (c.reply) (this.sound.hush(), this.sound.voice(c.reply.id, { at: p, gain: 1.5, solo: true }));
      this.close(c.reply);
      if (c.does !== 'bye' && on) on(c.does, p);
      return;
    }
    if (c.does === 'photo' && this.on) this.on('photo', this.who);
    this.say(c.reply);
  }
  close(last) {
    const p = this.who;
    if (!p) return;
    this.who = null;
    for (const q of [p, p.mate, p.with]) if (q) q.busy = false;
    if (p.fixed && !p.chat && p.rest) p.rig.play(p.rest, 0.6);
    if (p.pause) p.pause = null;
    if (last) {
      // let the last words stay up a moment without holding you there
      this.el.innerHTML = `<b>${this.s.name}</b><p>${last.text}</p>`;
      clearTimeout(this.tt);
      this.tt = setTimeout(() => !this.who && this.el.classList.remove('show'), 2600);
    } else this.el.classList.remove('show');
    this.input.free = false;
    this.input.lock();
  }
  update(dt, player) {
    const p = this.who;
    if (!p) return;
    this.t += dt;
    if (Math.hypot(p.x - player.x, p.z - player.z) > 4.5) return this.close();
    if (this.t > 0.6 && !this.sound.speaking() && !p.seat && !p.sits && !this.quiet) p.rig.play(p.female ? 'flisten' : 'listen', 0.5);
  }
}
