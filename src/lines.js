// What the commentators say. Everything here is recorded (tools/gen_commentary.mjs, public/commentary), so it is written to be
// put together from pieces: a name, a score or "one for four" in braces is a recording of its own, always followed by a comma, a
// full stop, dots or an exclamation mark, where somebody who talks would pause too. {n:3-7} is different: the whole sentence is
// recorded once for each of those numbers. {a}: who did it, {b}: the other one, {p}: who passed, {t}: a team, {s}: the score,
// {q}: how many of how many, {move}: a dribble move. caller.js picks the lines so that none comes back before the others of its kind.

// how it is said: the mood of each kind, for the recording. What is not named here is said calmly
export const MOOD = {
  shouting: ['dunk', 'windmill', 'spin360', 'tomahawk', 'frog', 'two', 'three', 'and1', 'block', 'ankles', 'over', 'fastbreak', 'assisted3'],
  excited: ['tip', 'layup', 'euro', 'reverse', 'tipin', 'mid', 'fade', 'step', 'hook', 'floater', 'putback', 'assisted', 'steal', 'shook', 'blowby', 'tie', 'lead', 'run', 'close', 'late', 'heave', 'buzzer', 'charge', 'fire', 'hot', 'relief', 'long', 'power'],
  annoyed: ['heave1', 'far1', 'smothered1', 'steal2', 'cold', 'lane', 'open2', 'turnover'], angry: ['heave2', 'far2', 'smothered2'],
};

// the one who calls the play: short, and at once
export const CALL = {
  tip: ['Welcome to Cameron Indoor! And we are under way!', 'The Crazies are on their feet. Here we go!', 'What a night for basketball! Let\u2019s get it started!'],
  dunk: ['{a}! Throws it down!', 'With authority! {a}!', 'Look out below!', 'Oh my! What a slam! {a}!', '{a}! Hammers it home!', 'He rises up... and slams it!', 'Boom! Get out of the way!'],
  windmill: ['The windmill! Are you kidding me?'], spin360: ['A three sixty! He is putting on a show!'], tomahawk: ['Tomahawk! He nearly tore the rim off!'], frog: ['He took off from another zip code! {a}!'], two: ['Two hands! No doubt about it!'],
  layup: ['{a}... lays it in.', '{a}. Off the glass, and in!', '{a}! All the way to the rim, and it\u2019s good!', 'All the way to the rim, and it\u2019s good!', 'Off the glass, and in!', 'Nice finish! {a}!'],
  euro: ['Left, right, and in! What a euro step!'], reverse: ['Up the other side! The reverse! Beautiful!'], tipin: ['Tipped in! {a}!'],
  three: ['{a}! From downtown! Bang!', 'Three ball... it\u2019s good!', 'Splash! From way out there!', 'Bottom of the net! {a}!', '{a}! For three... yes! He got it!', '{a}! Three ball... it\u2019s good!', 'Splash! {a}!', 'For three... yes! He got it!'],
  mid: ['{a}... knocks it down.', '{a}... pulls up... got it!', '{a}. Nothing but net!', 'Pulls up... got it!', 'Nothing but net!'], fade: ['The fadeaway... and it falls!'], step: ['The step back... he hits it!'], hook: ['Old school! The hook shot is good!'], floater: ['Floats it up... and in!'],
  putback: ['The put back! {a}!', 'Nobody boxed him out, and he cleans it up!'], assisted: ['{p}. Great look... and it\u2019s good!', '{p}. Finds his man... he scores! {a}!'], assisted3: ['{p}. Kicks it out... for three! Good!'], fastbreak: ['Straight from the steal to the basket! {a}!'], and1: ['And one! He scores through the foul!', 'It counts, and the foul! {a}!'],
  block: ['{a}! Get that out of here!', 'Rejected! What a block!', '{a}! Rejected! What a block!', '{a}! No, no, no! Not in his house!', 'Swatted away!', 'Denied! {a}!', 'No, no, no! Not in his house!'],
  steal: ['Stolen! {a}!', '{a}! He reads it, and takes it away!', 'Turnover! {a}!', '{a}! Picks his pocket!', 'He reads it, and takes it away!', 'Turnover! He never saw him coming!'],
  ankles: ['Oh! He broke his ankles! {a}!', 'He is on the floor! What a move!', 'Down he goes! {b}!', 'Somebody help him up! {a}!', '{a}! Oh! He broke his ankles!'], shook: ['{b}. Bites on the fake!', 'And he goes the wrong way!', '{b}. And he goes the wrong way!', '{a}! Shakes him off!'], blowby: ['{a}! Blows right by him!', '{a}! Wide open lane!', 'He is beaten! Wide open lane!'],
  rebound: ['{a}. With the rebound.', 'Off the rim. {a}. Has it.', 'No good. {a}. Has it.'], second: ['Keeps it alive! {a}!', 'Second chance!'],
  long: ['{a}... from deep...', 'Lets it fly...', 'For three...', '{a}... lets it fly...', '{a}... for three...', 'Launches from outside...', '{a}... launches from outside...', 'He is going to try the long one...'], up: ['{a}... pulls up...', '{a}... from the elbow...'], heave: ['From half court? Really?', 'He heaves it from another county!'], buzzer: ['Clock running out... he has to throw it up...', '{a}... it\u2019s now or never...', 'Beats the clock...'],
  loose: ['Loose ball! {a}. Comes up with it.'], astray: ['Oh, that pass gets away!', 'Bad pass!'], pass: ['Swings it to... {a}.', '{p}... over to... {a}.'],
  late: ['Shot clock winding down!', 'Four seconds on the shot clock!', 'Hurry up, hurry up!', 'Somebody has to shoot this!'], clock: ['Shot clock violation!', 'Too late! They ran out of time!', 'There\u2019s the horn, and no shot!'], out: ['Out of bounds.', 'That one is out.', 'It goes out.'], inbound: ['{a}. To throw it in.'], slow: ['Five seconds! They could not get it in!'],
  foul: ['The whistle blows. Foul on... {a}.', 'He is called for the foul.'], shooting: ['He is fouled on the shot! {b}. Goes to the line.'], charge: ['Offensive foul! He ran right over him!'], bonus: ['And they are in the bonus. {b}. Will shoot two.'], ftgood: ['Got it, from the line.', 'The free throw is good.'],
  tie: ['And we are all tied up! {s}!'], lead: ['{t}! Takes the lead! {s}!'], run: ['They are on a run!'], score: ['{s}.'], close: ['One basket could win it!'], over: ['That\u2019s it! It is all over! {t}! What a game!'],
};

// the one who explains it: why it worked
export const WHY = {
  ankles: ['He sells it with the shoulder, and his man ends up on the floor.', 'He will see that one in his dreams.', 'Never look at the ball. Look at the hips.'],
  shook: ['{move}. One hard fake, and his man is gone.', '{move}. See how the defender leans the wrong way? That\u2019s all he needs.'],
  move: ['{move}. He used it to get right to his spot.'],
  steal: ['It all starts at the other end. {p}. No steal, no basket.', 'That is defense turning into offense.', 'You give the ball away, you pay for it. Just like that.'], steal1: ['He steals it, and he scores it. Nobody helped him there.'],
  pass: ['That is unselfish basketball. {p}. What a teammate.', 'But look at the pass. {p}. He saw him before he was open.'],
  second: ['Somebody forgot to box out. That is on the defense.', 'That is pure effort. You have to box out, or you get punished just like that.'],
  covered: ['A hand right in his face, and it didn\u2019t matter.', 'You can\u2019t guard it any better. That\u2019s just a tough shot.', 'I don\u2019t like the shot. I love the result.'],
  open: ['You cannot leave him that open.', 'Where was the defense? I could have made that one.', 'He set his feet, and took his time. That\u2019s how you do it.'],
  power: ['That is power. Nobody wants to be in that picture.', 'He goes up strong, and everybody else gets out of the way.', 'You need two men and a truck to stop that.'], quick: ['That first step beats everybody.', 'By the time they turned around, he was gone.'], foul: ['Strong enough to take the hit, and still finish.'], plain: ['Simple, and well done.', 'Good patience. He waited for his moment.', 'Not pretty, but it counts the same.', 'He took what the defense gave him.'], lucky: ['It went in, but please, don\u2019t take that as advice.'],
};

// what he is known for, and what he is not
export const STRONG = {
  speed: ['{a}. One of the quickest players on this floor.'], three: ['{a}. A real sniper. Give him a foot of space, and it\u2019s three points.'], mid: ['{a}. The mid-range is where he makes his living.'], inside: ['{a}. Nobody finishes in traffic like him.'], pass: ['{a}. He sees the floor better than anybody.'], handle: ['{a}. That ball is on a string.'], steal: ['{a}. Quickest hands in the building.'], rebound: ['{a}. He thinks every miss belongs to him.'], block: ['{a}. He makes you think twice about coming inside.'], strength: ['{a}. You could park a truck on him, and he wouldn\u2019t move.'],
};
export const WEAK = {
  speed: ['{a}. He won\u2019t outrun anybody. Get him moving.'], three: ['{a}. No threat from out there. Leave him alone.'], inside: ['{a}. He doesn\u2019t like it in there with the big ones.'], handle: ['{a}. I would not want him dribbling against pressure.'], rebound: ['{a}. Just not built for rebounding.'], strength: ['{a}. Too light. They should go right at him.'], block: ['{a}. He won\u2019t bother many shots.'],
};

// a shot nobody should take: the first time, again, and when he still has not learned
export const BAD = {
  heave: [['What was that? There was no reason to shoot from there.', '{a}. All that time on the clock. You have to get closer than that.'], ['Again? That is not confidence. That is careless.', 'I said it before. That is not a shot. {a}. Run the offense!'], ['That\u2019s {n:3-5} of those now! Put him on the bench!', 'Unbelievable. He has learned nothing!']],
  far: [['Too deep. Take two steps in first.'], ['Way out there again. That\u2019s hoping, not shooting.'], ['He is shooting them right out of this game!']],
  smothered: [['He had a defender all over him. Make a move first, or a pump fake.', 'That is a forced shot. Get open, then shoot.'], ['Forced again! A crossover, a pass, anything but that.'], ['Terrible decision, and not the first one! {a}. Wake up!']],
  tired: [['He has nothing left in his legs. Stop sprinting, and catch your breath.'], ['Tired legs again. You can\u2019t sprint all the time.']],
};

// how the game is going for somebody
export const FORM = {
  fire: ['He is on fire! That\u2019s {n:2-5} threes in a row!', 'Somebody get a hand up! {a}. He is on fire!'], hot: ['He cannot miss! That\u2019s {n:3-6} in a row.', '{a}. He is feeling it now.'],
  relief: ['Finally! He really needed that one.', 'There it is! After {n:3-6} straight misses.'], redeemed: ['Better! Much better shot. Do that every time.'],
  cold: ['{a}. That\u2019s {n:3-6} misses in a row. Get something easy at the rim.', '{a}. Nothing is falling. He is pressing now, he has to slow down.'],
  threeBad: ['{a}. {q}, from three. He should be driving.', '{a}. {q}, from behind the arc. Not the numbers you want.'], threeOne: ['{a}. He has only made one of his threes in this game.'], threeNone: ['{a}. {q}, from three. Maybe step inside the arc.'], threeGood: ['{a}. {q}, from three. You have to run him off that line.'],
  rimBad: ['{a}. He is having trouble finishing at the rim. {q}, in there.'], rimGood: ['{a}. {q}, at the rim. Nobody is stopping him.'], fgBad: ['{a}. {q}, from the field. It has been a rough night.'], fgGood: ['{a}. {q}, from the field. Very, very good.'],
  beatenSpeed: ['{b}. He has been struggling to defend that speed. {a}. He is just too quick for him.'], beatenStrength: ['{b}. He has no answer for that strength. {a}. He just moves him out of the way.'], beatenHandle: ['{b}. He keeps falling for those moves. {a}. He is toying with him.'],
  lane: ['{a}. He keeps giving up the lane. Get down in your stance, and stay in front.', 'Too easy. Move your feet, not your hands.'], open: ['{a}. He keeps losing his man. Find him, and stay with him.', 'Another open shot. Somebody has to guard somebody.'],
  lock: ['{a}. That is terrific defense tonight.'], leaky: ['{a}. Everybody he guards is scoring. Get those hands up.'], reach: ['{a}. He keeps reaching, and gets nothing for it. Stay down.'], turnover: ['{a}. That\u2019s {n:3-6} turnovers. Take care of the ball!'],
  points: ['{a}. {n:5-10} points already. He is carrying them.'], rebounds: ['{a}. {n:4-7} rebounds. He owns the glass.'], assists: ['{a}. {n:2-4} assists. He is running the show.'], steals: ['{a}. {n:2-4} steals. You can\u2019t get the ball past him.'], blocks: ['{a}. {n:2-4} blocks. Nothing comes easy in the paint.'], fouls: ['{a}. {n:2-4} fouls on him. He has to be careful.'], ft: ['{a}. {q}, at the line.'], quietOne: ['{a}. We haven\u2019t seen much of him. He has to get involved.'],
  ahead: ['{t}. Up by {n:5-9}, and looking comfortable.'], even: ['This one could go either way.'], limit: ['{t}. Over the foul limit. Every foul is two free throws now.'], air: ['These fans never sit down.', 'I have been coming here for thirty years, and it still gets me.'],
};
export const MISTAKE = {
  steal: ['Careless. Protect the ball, or pass it earlier.', 'Lazy with the ball. That gets punished at this level.'], steal2: ['He gave it away again! Stop dribbling into traffic.'], pass: ['Nobody was there. Look first, then pass.'], block: ['He brought it right to him. A pump fake would have helped.', 'He never saw him. Look before you jump.', 'Too soft. Go up strong, or don\u2019t go up at all.'], clock: ['That is a wasted trip. Start your move earlier.', 'Somebody has to make a decision out there.', 'Nobody wanted to shoot it. That\u2019s a problem.', 'Good defense, but no plan at all.'], charge: ['Out of control. Go around him, not through him.'], foul: ['Silly foul. Move your feet, and keep your hands back.'], bonus: ['And that is why you don\u2019t keep fouling. It costs free throws now.'],
};
// while a foul is shown again
export const FOULED = {
  shooting: ['Watch the arm. He gets him right on the shot.', 'He is late, and he hits him on the way up.'], reach: ['Look at that. All hand, no ball.'], charge: ['The defender is set. That is a charge, every time.'], block: ['He never got his feet set. Good call.'], push: ['You can\u2019t just run through people.'],
};
// after the last basket
export const END = { heave: ['And please, no more shots from half court next time.'], bad: ['Next time, get open first, and then shoot.'], defense: ['The defense has to get better. Stay in front of your man.'], threes: ['Fewer threes, and more drives, would help him.'], turnovers: ['He has to look after the ball better.'], good: ['{a}. A fine performance. He should be proud of that.'], nothing: ['There is a lot of work to do.'], some: ['Not bad. Something to build on.'] };
// the two of them, when nothing happens: one says something, the other answers
export const BANTER = [
  ['I could watch dunks all night.', 'I could watch one good box out. Nobody asks me.'],
  ['What would you do out there?', 'Sit down. My knees are older than this building.'],
  ['Listen to this crowd!', 'I can\u2019t hear anything else. Not even you, luckily.'],
];

export const MOVES = { cross: 'The crossover', behind: 'Behind the back', spin: 'The spin move', back: 'The step back', legs: 'Between the legs', hesi: 'The hesitation', inout: 'In and out' };
const NUMBER = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four'];
export const num = (n) => NUMBER[n] ?? String(n);
export const cap = (s) => s.replace(/(^|[.!?] )([a-z])/g, (x) => x.toUpperCase());

// A line as it is read, and the recordings it is made of. o: what goes into the braces; numbers are numbers, {s} and {q} are two of them
export function fill(template, o = {}) {
  const clips = []; let text = '', plain = '', loud = false; const flush = () => { const t = plain.trim(); if (/\w/.test(t)) clips.push(cap(t)); plain = ''; };
  for (const x of template.split(/(\{\w+\}(?:\.\.\.|[.,!])|\{n:\d+-\d+\})/)) {
    const slot = /^\{(\w+)(?::[\d-]+)?\}(.*)$/.exec(x); if (!slot) { plain += x; text += x; continue; } const [, k, end] = slot, v = o[k];
    if (x.includes(':')) { plain += num(v); text += num(v); continue; }
    flush(); loud = end === '!'; if (k === 's') { clips.push(cap(num(v[0])), `to ${num(v[1])}`); text += `${num(v[0])} to ${num(v[1])}${end}`; } else if (k === 'q') { clips.push(cap(`${num(v[0])} for ${num(v[1])}`)); text += `${num(v[0])} for ${num(v[1])}${end}`; } else { clips.push(`${v}${loud ? '!' : '.'}`); text += `${v}${end}`; }
  }
  flush(); if (/\{n:/.test(template)) { const cut = clips.flatMap((c) => c.split(/(?<=[.!?]) (?=[A-Z])/)); clips.splice(0, clips.length, ...cut); } /* only the sentence with the number is recorded for each of them */ return { text: text.trim().replace(/(^|[!?] |[^.]\. )([a-z])/g, (x) => x.toUpperCase()), clips };
}
