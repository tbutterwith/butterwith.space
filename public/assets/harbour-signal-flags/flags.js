'use strict';

const colours = {
  white: '#f8f1d8', red: '#bd392d', blue: '#235995', yellow: '#efba31', black: '#243337',
};
const patterns = {
  A: ['swallow', 'vertical', 'white', 'blue'],
  B: ['swallow', 'solid', 'red'],
  C: ['square', 'horizontal', 'blue', 'white', 'red', 'white', 'blue'],
  D: ['square', 'horizontal', 'yellow', 'blue', 'yellow'],
  E: ['square', 'horizontal', 'blue', 'red'],
  F: ['square', 'diamond', 'white', 'red'],
  G: ['square', 'vertical', 'yellow', 'blue', 'yellow', 'blue', 'yellow', 'blue'],
  H: ['square', 'vertical', 'white', 'red'],
  I: ['square', 'dot', 'yellow', 'black'],
  J: ['square', 'horizontal', 'blue', 'white', 'blue'],
  K: ['square', 'vertical', 'yellow', 'blue'],
  L: ['square', 'check', 'yellow', 'black', 2],
  M: ['square', 'saltire', 'blue', 'white'],
  N: ['square', 'check', 'blue', 'white', 4],
  O: ['square', 'diagonal', 'yellow', 'red'],
  P: ['square', 'inset', 'blue', 'white'],
  Q: ['square', 'solid', 'yellow'],
  R: ['square', 'cross', 'red', 'yellow'],
  S: ['square', 'inset', 'white', 'blue'],
  T: ['square', 'vertical', 'red', 'white', 'blue'],
  U: ['square', 'check', 'red', 'white', 2],
  V: ['square', 'saltire', 'white', 'red'],
  W: ['square', 'inset', 'blue', 'white', 'red'],
  X: ['square', 'cross', 'white', 'blue'],
  Y: ['square', 'slant', 'yellow', 'red'],
  Z: ['square', 'triangles', 'yellow', 'blue', 'red', 'black'],
  1: ['pennant', 'dot', 'white', 'red'],
  2: ['pennant', 'dot', 'blue', 'white'],
  3: ['pennant', 'vertical', 'red', 'white', 'blue'],
  answer: ['pennant', 'vertical', 'red', 'white', 'red', 'white', 'red'],
};
const callsigns = 'Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu'.split(' ');
const numeralNames = { 1: 'one', 2: 'two', 3: 'three' };
const availableFlags = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...Object.keys(numeralNames)];
const nameOf = (code) => numeralNames[code] ? `Numeral ${numeralNames[code]}` : callsigns[code.charCodeAt(0) - 65];
// Signal meanings follow the International Code of Signals (NGA Pub. 102).
const guide = [
  {
    hoist: ['U', 'W'], label: 'Have a pleasant voyage', reply: ['U', 'W', '1'],
    captions: [
      'Thank you, and a pleasant voyage to you.',
      'Much obliged. Fair winds to you, too.',
      'We’ll carry your good wishes out to sea.',
      'A kind send-off. Fair weather to you.',
      'Thanks from all aboard. Smooth sailing to you.',
      'And calm waters wherever you’re bound.',
      'Your flags made us smile. Safe travels.',
      'Good of you to see us off. Fair winds.',
      'A pleasant passage to you as well.',
      'Thank you kindly. Here’s to easy seas.',
      'We saw your farewell. All the best from the crew.',
      'Till we pass this way again. Safe travels.',
    ],
  },
  {
    hoist: ['U', 'W', '2'], label: 'Welcome to the harbour', reply: ['answer'],
    captions: [
      'Thank you for the welcome.',
      'Good to see a friendly shore.',
      'What a lovely bay to come into.',
      'A warm welcome from the hill. Thank you.',
      'Much obliged. It’s good to be in harbour.',
      'Everyone on deck saw your welcome.',
      'Thank you. We’ve been looking forward to this shore.',
      'Your flags were a cheering sight from the water.',
      'We’re glad to be here. Thanks from the crew.',
      'It’s a pleasure to come in under your flags.',
      'Our thanks to whoever’s up on the hill.',
      'That’s a fine welcome after time at sea.',
    ],
  },
  {
    hoist: ['U', 'W', '3'], label: 'Welcome home', reply: ['answer'],
    captions: [
      'Thank you. It’s good to be home.',
      'We’ve missed this view of the hills.',
      'We knew that roofline the moment we saw it.',
      'There’s no bay quite like home.',
      'Good to see your flags again.',
      'Those familiar hills are a sight for sore eyes.',
      'We’ve been waiting to see this shore again.',
      'There’ll be smiles on deck all the way in.',
      'The whole crew’s glad to be back.',
      'After all that sea, here we are again.',
      'Seeing your flags makes it feel like home.',
      'Thank you for looking out for us.',
    ],
  },
  {
    hoist: ['K'], label: 'I wish to communicate', reply: ['answer'],
    captions: [
      'Signal understood.',
      'Go ahead, shore station.',
      'We’re listening. Send when ready.',
      'We have your attention signal.',
      'Ready to receive your message.',
      'Your hoist is clear. Please continue.',
      'You have our attention.',
      'We’re standing by for your next hoist.',
      'We see you. Go ahead with your message.',
      'The watch is ready to read your flags.',
      'We’re watching the line from the bridge.',
      'Send your message when you’re ready.',
    ],
  },
  {
    hoist: ['C', 'Q'], label: 'Calling all stations', reply: ['answer'],
    captions: [
      'We see your signal, shore station.',
      'Passing vessel here. We have your call.',
      'Your general call is seen from the bay.',
      'Shore station, this vessel acknowledges.',
      'We’ve picked up your call from the water.',
      'This ship is standing by.',
      'We saw the call go up on the hill.',
      'A vessel in the bay answering your call.',
      'Your call has reached us out here.',
      'We’re in sight of your station and receiving.',
      'The watch has read your call to all stations.',
      'We’re answering from out in the channel.',
    ],
  },
  {
    hoist: ['Y', 'U'], label: 'I’ll signal using the international code', reply: ['answer'],
    captions: [
      'We’re ready to read your flags.',
      'International code understood.',
      'Go ahead with your code groups.',
      'We’ll read the next hoist by the code.',
      'We have the signal book open.',
      'Understood. We’ll read by the international code.',
      'Ready for your first code group.',
      'We’re watching for your coded message.',
      'We’ll take your next message in code.',
      'The watch is ready to read the code.',
      'Send the code groups when you’re ready.',
      'Your choice of code is understood.',
    ],
  },
  {
    hoist: ['S', 'F'], label: 'Are you under way?', reply: ['S', 'C'],
    captions: [
      'We’re under way.',
      'Yes, we’re making our way across.',
      'We’re moving through the bay now.',
      'We’re on our way past the headland.',
      'Yes. We’re making steady way.',
      'We’re under way and holding course.',
      'You’ll see us making way in the channel.',
      'We’re proceeding through the harbour.',
      'Yes. We’ve got way on.',
      'We’re crossing at an easy pace.',
      'We’re on the move, shore station.',
      'Making our way along the channel.',
    ],
  },
  {
    hoist: ['L', 'Z', '2'], label: 'Is the channel navigable?', reply: ['L', 'Z'],
    captions: [
      'The channel is clear for passage.',
      'Yes, vessels can use the channel.',
      'The fairway is open.',
      'There’s a clear run through the channel.',
      'We’re finding the channel passable.',
      'Yes. The fairway is navigable.',
      'The marked channel is open for passage.',
      'We have a clear passage through.',
      'The channel is open to traffic.',
      'There’s a navigable route through the fairway.',
      'We’ve found clear passage in the channel.',
      'Ships can make their way through.',
    ],
  },
  {
    hoist: ['R', 'Y'], label: 'Please pass at slow speed', reply: ['answer'],
    captions: [
      'Understood. We’ll pass slowly.',
      'We’ll keep our speed down as we pass.',
      'We’ll go by easy.',
      'Message received. We’ll keep the wash down.',
      'We’ll hold to a slow passage.',
      'We’ll take our time passing you.',
      'A slow crossing from here. Understood.',
      'We’ll ease past at low speed.',
      'We see your flags. We’ll go by slowly.',
      'We’ll come past at a gentle pace.',
      'Slow speed as we pass. Understood.',
      'We’ll keep the bay quiet as we go by.',
    ],
  },
];
// ZL acknowledges a hoist whose meaning the receiving ship could not read.
const unrecognisedSignal = {
  reply: ['Z', 'L'],
  captions: [
    'I see your flags. Hello from the bay.',
    'We saw your flags go up. A wave from the deck.',
    'Your colours caught our eye. Hello from the crew.',
    'We see you up on the hill.',
    'Your flags reached us all the way out here.',
    'We can see your flags from the channel.',
    'Hello, shore station. We’ve spotted your flags.',
    'A friendly wave back from the water.',
    'We saw your hoist. Good to see you.',
    'Thanks for the wave. Here’s one from all aboard.',
    'We caught sight of your colours as we passed.',
    'Your flags made us look up. Hello from the deck.',
  ],
};
const matches = (flags, signal) => flags.join('') === signal.hoist.join('');
const flagImages = new Map();

function drawFlagPattern(code) {
  const canvas = document.createElement('canvas');
  const [shape, type, a, b, c, d] = patterns[code];
  const w = shape === 'pennant' ? 132 : 112;
  const h = shape === 'pennant' ? 75 : 94;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const fill = (colour, x = 0, y = 0, width = w, height = h) => {
    ctx.fillStyle = colours[colour];
    ctx.fillRect(x, y, width, height);
  };
  const polygon = (colour, points) => {
    ctx.fillStyle = colours[colour];
    ctx.beginPath();
    points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fill();
  };
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, shape === 'pennant' ? h * .38 : 0);
  if (shape === 'swallow') ctx.lineTo(w * .73, h / 2);
  ctx.lineTo(w, shape === 'pennant' ? h * .62 : h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.clip();
  fill(a);
  switch (type) {
    case 'vertical':
    case 'horizontal': {
      const bands = patterns[code].slice(2);
      bands.forEach((colour, i) => {
        if (type === 'vertical') fill(colour, i * w / bands.length, 0, w / bands.length + 1, h);
        else fill(colour, 0, i * h / bands.length, w, h / bands.length + 1);
      });
      break;
    }
    case 'check': {
      for (let y = 0; y < c; y++) {
        for (let x = (y + 1) % 2; x < c; x += 2) fill(b, x * w / c, y * h / c, w / c, h / c);
      }
      break;
    }
    case 'inset':
      fill(b, w * .24, h * .23, w * .52, h * .54);
      if (c) fill(c, w * .37, h * .36, w * .26, h * .28);
      break;
    case 'cross':
      fill(b, w * .42, 0, w * .16, h);
      fill(b, 0, h * .41, w, h * .18);
      break;
    case 'dot':
      ctx.fillStyle = colours[b];
      ctx.beginPath();
      ctx.arc(w * (shape === 'pennant' ? .37 : .5), h * .5, h * .24, 0, 2 * Math.PI);
      ctx.fill();
      break;
    case 'diamond':
      polygon(b, [[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]);
      break;
    case 'diagonal':
      polygon(b, [[0, 0], [w, 0], [w, h]]);
      break;
    case 'triangles':
      polygon(b, [[w, 0], [w, h], [w / 2, h / 2]]);
      polygon(c, [[0, h], [w, h], [w / 2, h / 2]]);
      polygon(d, [[0, 0], [0, h], [w / 2, h / 2]]);
      break;
    case 'saltire':
      ctx.strokeStyle = colours[b];
      ctx.lineWidth = h * .2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, h);
      ctx.moveTo(w, 0);
      ctx.lineTo(0, h);
      ctx.stroke();
      break;
    case 'slant':
      ctx.strokeStyle = colours[b];
      ctx.lineWidth = h * .115;
      for (let x = -h; x < w; x += w * .25) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + h, h);
        ctx.stroke();
      }
      break;
  }
  return canvas;
}

Object.keys(patterns).forEach((code) => flagImages.set(code, drawFlagPattern(code)));

function flagThumbnail(code) {
  const img = document.createElement('img');
  img.className = 'flag-thumbnail';
  img.alt = '';
  img.src = flagImages.get(code).toDataURL();
  return img;
}

function flagRow(flags) {
  const row = document.createElement('span');
  row.className = 'flag-row';
  row.setAttribute('aria-hidden', 'true');
  row.append(...flags.map(flagThumbnail));
  return row;
}
