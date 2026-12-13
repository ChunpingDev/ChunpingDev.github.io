// Vector scenery, drawn for a wide harbor at sunset. Each lane has its own silhouette.
const Paint = (() => {
  const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  function coast() {
    const windows = [];
    let seed = 707;
    const rnd = (n) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return (seed >>> 8) % n;
    };
    const tree = (x, y, h, fill) =>
      `<path fill="${fill}" transform="translate(${x} ${y}) scale(${h / 100})" d="M-4 0v-20h-20l12-20h-7l10-19h-5L0-100l13 41H9l10 19h-6l11 20H4V0Z"/>`;
    const ridge = (y, a, color, p) => {
      let d = 'M0 650';
      for (let x = 0; x <= 1650; x += 15)
        d +=
          'L' +
          x +
          ' ' +
          Math.round(
            y +
              a * (Math.sin(x * 0.006 + p) + 0.31 * Math.cos(x * 0.02) + 0.26 * Math.cos(x * 0.037 + p)) +
              rnd(11),
          );
      return `<path d="${d}V660H0Z" fill="${color}"/>`;
    };
    const buildings = times(29, (i) => {
      let x = i < 13 ? i * 27 : 1210 + (i - 13) * 26,
        y = 574 - rnd(32) - (i < 13 ? Math.max(0, 70 - i * 7) : Math.max(0, (i - 18) * 4));
      for (let j = 0; j < 6; j++) windows.push('M'+(x+4+j%3*9)+' '+(y+6+15*Math.floor(j/3))+'h5v8h-5Z');
      return `<g transform="translate(${x} ${y})"><path d="M0 0l16-12 16 12v65H0" fill="${['#355971', '#376977', '#307783', '#305365'][rnd(4)]}"/><path d="M-3 1l19-16L35 1" fill="none" stroke="#19384c" stroke-width="5"/><path d="M19 -11v-13h5v17" fill="#213e54"/>${times(6, (j) => `<rect x="${4 + (j % 3) * 9}" y="${6 + 15 * Math.floor(j / 3)}" width="5" height="8" class="window" fill="${rnd(3) ? '#142f44' : '#ffc276'}"/>`)}</g>`;
    });
    const scenery = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 1600 950" preserveAspectRatio="xMidYMid slice">
 <defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#244e69"/><stop offset=".32" stop-color="#658999"/><stop offset=".62" stop-color="#f49c7d"/><stop offset="1" stop-color="#ffe0a4"/></linearGradient>
 <linearGradient id="water" x2=".15" y2="1"><stop stop-color="#4c9a9b"/><stop offset=".29" stop-color="#176073"/><stop offset="1" stop-color="#09263c"/></linearGradient>
 <radialGradient id="halo"><stop stop-color="#ffc984" stop-opacity=".83"/><stop offset="1" stop-color="#ffaf6a" stop-opacity="0"/></radialGradient>
 <linearGradient id="ray"><stop stop-color="#fff9bf" stop-opacity=".72"/><stop offset="1" stop-color="#ffedad" stop-opacity="0"/></linearGradient>
 </defs>
 <path d="M0 0H1600V650H0Z" fill="url(#sky)"/>
 <circle cx="287" cy="407" r="338" fill="url(#halo)"/><circle cx="287" cy="407" r="105" fill="#ffedb1"/>
 ${times(38, (i) => `<ellipse cx="${rnd(1600)}" cy="${rnd(390) + 62}" rx="${rnd(169) + 29}" ry="${rnd(4) + 1}" fill="#ffe1b0" opacity=".18"/>`)}
 ${times(9, (i) => `<path transform="translate(${rnd(1750) - 150} ${rnd(280) + 125}) scale(${0.44 + rnd(84) * 0.01})" fill="#ffccaa" opacity=".44" d="M0 0h278C249-5 220-4 207-10Q193-30 167-21Q141-66 111-39Q90-45 75-21Q48-23 37-8Z"/>`)}
 ${ridge(461, 53, '#bc8078', 2)}${ridge(495, 65, '#836679', 4)}${ridge(543, 55, '#405873', 1)}
 <path fill="url(#water)" d="M0 585H1600V950H0Z"/>
 ${times(280, (i) => {
   let y = 586 + rnd(352),
     x = rnd(1650);
   return `<path d="M${x} ${y}h${rnd(70) + 9}l-18 3h-${rnd(20)}Z" fill="${Math.abs(x - 275) < 65 + (y - 590) * 0.32 ? '#fff1ab' : rnd(2) ? '#6ac9c0' : '#102f4b'}" opacity="${0.1 + rnd(30) * 0.01}"/>`;
 })}
 ${times(52, (i) => `<ellipse cx="${270 + rnd(150) - 75}" cy="${590 + rnd(130)}" rx="${rnd(69) + 7}" ry="1.9" fill="#ffc68a" opacity=".57"/>`)}
 ${buildings}
 <path fill="#132f41" d="M0 479l73 42 75 69 142 8 111 26-70 15-331 10ZM1600 510l-65 38-165 52-200 23 430 36Z"/>
 ${times(27, (i) => tree(1320 + rnd(295), 582 + rnd(26), 50 + rnd(105), '#183748'))}
 <g transform="translate(133 298)">
 <path d="M-4 8L688-185V50L0 35Z" fill="url(#ray)"/>
 <path d="M-27 43H29L54 285H-54Z" fill="#ffe3ac"/>
 <path d="M-27 43H3L-7 285H-54Z" fill="#b28b7e"/>
 <path d="M-31 81H33L38 124H-36ZM-41 175H42L47 219H-46Z" fill="#ce5144"/>
 <path d="M-48 31H48V41L31 51H-30L-48 42Z" fill="#0d2e42"/>
 <path d="M-30-10H30V31H-30Z" fill="#ffdb85" stroke="#163649" stroke-width="6"/>
 <path d="M-42-11Q0-72 42-11Z" fill="#a94739" stroke="#1a3546" stroke-width="6"/>
 <path d="M0-43v-32M-45 31V15H45V31M-3 86V67M0 152v15M0 232v39" stroke="#133449" stroke-width="6"/>
 <circle cx="10" cy="7" r="70" fill="url(#halo)"/><circle cx="9" cy="9" r="14" fill="#fffbc7"/>
 <path d="M-83 285l12-42 35-24 30 22v48Z" fill="#272f41"/><path d="M-94 256l55-42 44 32" fill="none" stroke="#963b31" stroke-width="10"/>
 <rect x="-50" y="244" width="12" height="19" fill="#ffa65c"/></g>
 <path d="M0 560l46-17 84 11 54 19 32 31 49 10 54 42-319 59ZM1600 873l-112-64-118 21-180 140h410Z" fill="#123448"/>
 ${times(10, (i) => tree(rnd(70), 569, rnd(132) + 64, '#102d40'))}
 <g fill="none" stroke="#2d4351" stroke-linecap="round" stroke-width="3">
 ${[
   [240, 267, 1],
   [284, 280, 0.62],
   [309, 249, 0.54],
   [1391, 301, 1.1],
   [1431, 275, 0.75],
   [1370, 267, 0.4],
 ]
   .map(
     ([x, y, k]) =>
       `<path transform="translate(${x} ${y}) scale(${k})" d="M-18 -4Q-9-7 0 2Q9-11 19-10"/>`,
   )
   .join('')}</g>
 <g transform="translate(236 758)" class="boat"><path d="M-65 0L54-6 33 13H-43Z" fill="#0a283e"/><path d="M-13-99V0" stroke="#132c40" stroke-width="4"/><path d="M-19-90l-40 78 40-1Z" fill="#ffb374"/><path d="M-8-101Q23-66 41-18L-8-12Z" fill="#fff0ba"/><path d="M-8-91v-24l36 12Z" fill="#f87352"/></g>
 <path d="M0 840l72-12 37 47 62 6 64 42 86 30H0Z" fill="#081e2f"/>
 ${times(12, (i) => tree(rnd(137), 928, rnd(163) + 80, '#081e2f'))}
 </svg>`;
    const boat = scenery.match(/<g [^>]*class="boat"[^>]*>.*?<\/g>/)[0];
    const still = scenery.replace(boat, '').replace(/class="window" fill="[^"]*"/g, 'fill="#123341"');
    const markup = '<svg width="100%" height="100%" viewBox="0 0 1600 950" preserveAspectRatio="xMidYMid slice"><path id="windows" fill="#fff3ab"/>'+boat+'</svg>';
    return { still, windows, markup };
  }
  const paths = {
    A: '<path d="M20 38q8 9 16 0t16 0 16 0q6-6 12-3M20 58q8 9 16 0t16 0 16 0q6-6 12-3" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>',
    B: '<path fill="currentColor" fill-rule="evenodd" d="M50 14 83 47 50 80 17 47ZM50 36 39 47 50 58 61 47Z"/>',
    C:
      '<g fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"><circle cx="50" cy="47" r="12"/>' +
      times(8, (i) => '<path transform="rotate(' + 45 * i + ' 50 47)" d="M50 17v2"/>') +
      '</g>',
    D: '<path fill="currentColor" d="M50 14C55 35 62 42 84 47 62 53 54 61 50 80 44 60 39 53 16 47 39 41 44 33 50 14Z"/>',
    X: '<path d="M55 17 27 51h18l-3 26 30-39H53Z" fill="#123943"/>',
    '#': '<path d="M10 68 19 37 36 23 58 19 79 36 88 64 75 77 27 81Z" fill="#516673"/><path d="M10 68 40 59 58 19 31 28 19 37Z" fill="#7f949c"/><path d="M40 59 67 53 79 36 88 64 75 77 27 81Z" fill="#304857"/><path d="M19 37 36 23 58 19 47 28 32 32Z" fill="#aec1bd"/>',
  };
  const tiles = {
    A: ['#52c5ae','M6 24Q6 6 23 6L82 4Q94 5 95 21L93 77Q94 93 75 94L19 92Q4 91 5 73Z',
      '<path d="M16 31L32 40Q62 10 86 45Q60 78 33 54L17 66 20 48Z"/><path d="M56 32Q46 47 56 60M33 41l10 5-11 7" fill="none"/><circle cx="68" cy="42" r="3" fill="#123341" stroke="none"/>'],
    B: ['#f47e59','M5 19Q7 4 25 4L79 7Q95 7 94 27L95 75Q92 94 78 93L17 95Q4 93 6 76Z',
      '<path d="M38 78L15 46Q10 31 24 32Q26 19 39 23Q50 9 62 24Q78 19 77 34Q91 35 83 49L61 77Z"/><path d="M50 68L49 29M40 66L27 37M59 67L72 38" fill="none"/>'],
    C: ['#ffc34c','M4 27Q6 5 18 6L76 4Q94 3 93 19L96 78Q95 92 81 94L22 92Q4 94 5 78Z',
      '<path d="M40 27Q37 9 50 10Q64 11 60 27M32 33V72H68L67 33M24 74H76M26 33L49 20 74 33Z"/><path fill="#913d2d" stroke="none" d="M51 39Q51 47 58 55A9 9 0 1 1 40 56Q40 48 51 39"/>'],
    D: ['#b6dbdc','M5 18Q5 3 23 5L77 5Q96 7 94 22L92 81Q93 95 76 95L22 92Q5 92 6 77Z',
      '<circle cx="49" cy="25" r="10"/><path fill="none" d="M49 35V78M31 41H66M17 54Q28 78 49 78Q74 73 81 52M15 63L16 51 28 56M70 55L81 51 82 62"/>']
  };
  function tile(c, classic = false) {
    const svg = body => '<svg class="cut" viewBox="0 0 100 100" aria-hidden="true" stroke="#123341" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">' + body + '</svg>';
    if (c === '*') return svg('<path fill="#f69d52" d="M9 85 18 32 41 45 75 29 92 85Z"/><ellipse cx="32" cy="35" rx="15" ry="11" fill="#fff3d5"/><ellipse cx="69" cy="31" rx="15" ry="11" fill="#fff3d5"/><path d="M26 35h11M63 31h11M37 63l-3 12M63 54l4 18"/>');
    if (c === '#') return svg('<path d="M8 83L18 40 35 31 45 13 66 18 75 45 86 48 94 84Z" fill="#78a4a5"/><path d="M22 44l14-7 12-18 16 4-18 21-12 24" fill="#b6dbdc" stroke="none"/>');
    if ('XY'.includes(c)) return svg(
      '<circle cx="50" cy="51" r="46" fill="#fff3d5"/><circle cx="50" cy="47" r="38" fill="'+(c==='X'?'#ffc34c':'#78bdd0')+'"/><path d="M20 39Q26 19 44 18" stroke="#fff3d5" fill="none"/><g stroke="none">'+
      (c==='X'?paths.X:'<path d="M50 17L76 47 50 78 24 47ZM50 36L41 47 50 58 59 47Z" fill-rule="evenodd" fill="#123341"/>')+'</g>');
    if (!tiles[c]) return '';
    const [ink,cut,object] = tiles[c];
    return svg('<path fill="'+ink+'" d="'+cut+'"/><path d="M11 71Q14 85 26 84L86 82 91 65Q96 93 76 92L20 90Q11 89 11 71" fill="#123341" opacity=".22" stroke="none"/><path d="M12 31Q10 12 23 12L55 11" stroke="#fff3d5" opacity=".8" fill="none"/>'+
      (classic?'<g color="#123341" stroke="none">'+paths[c]+'</g>':'<g fill="#fff3d5">'+object+'</g>'));
  }
  const icons = {
    coin:'M12 2Q22 2 22 12T12 22Q2 22 2 12T12 2ZM12 7l4 5-4 5-4-5Z',
    star:'M12 2l3 6 7 1-5 5 1 8-6-4-7 3 2-7-5-6 7 .2Z',
    empty:'M12 2l3 6 7 1-5 5 1 8-6-4-7 3 2-7-5-6 7 .2Z',
    heart:'M12 21Q0 12 3 6Q7 1 12 7Q17 1 21 6Q24 12 12 21Z',
    token:'M3 6L18 3 21 9Q17 12 22 14L21 18 6 21 4 16Q8 12 3 11Z M12 9l1 5',
    diamond:'M12 2l9 10-9 10-9-10Z',
    anchor:'M12 8a3 3 0 1 0-.1 0V21M6 11H18M3 15q8 12 18 0',
    next:'M7 4l9 8-9 8',
    move:'M4 4v12h16l-5-5m5 5-5 5',
    skip:'M3 16Q6 4 19 10L14 4M19 10l-6 5M22 4v16',
    map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15',
    settings: 'M3 6h6m4 0h8M3 18h10m4 0h4M3 12h2m4 0h12M9 4v4m6 8v4M7 10v4',
    help: 'M8 8a4 4 0 1 1 7 2.6C14 12 12 12 12 15m0 4v.1',
    undo: 'M8 5 3 10l5 5M3 10h11q7 0 7 5t-6 5',
    restart: 'M4 4v6h6M4 10a8 8 0 1 1 .6 6',
    hint: 'M9 18v-2a7 7 0 1 1 6 0v2Zm1 3h4',
    close: 'M5 5l14 14M19 5 5 19',
    arrow: 'M12 3v17m-7-7 7 7 7-7',
    bolt: 'M14 2 5 14h6l-1 8 9-13h-6Z',
    check: 'M4 12l5 5L20 6',
    lock: 'M6 10h12v11H6ZM8 10V7a4 4 0 0 1 8 0v3',
    storm: 'M2 10q4 3 7 0t7 0 6 0M2 17q4 3 7 0t7 0 6 0M17 3h4',
  };
  function icon(id) {
    return `<svg class="icon ${id}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[id]}"/></svg>`;
  }
  return { coast, tile, icon };
})();
