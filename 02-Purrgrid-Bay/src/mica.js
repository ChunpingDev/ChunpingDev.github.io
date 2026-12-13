// Mica's head, paws and tail share pivots with the print artwork.
function cat(mood = 'idle') {
  const joy = mood === true || mood === 'cheering',
    leap = mood === 'catch',
    low = mood === 'nervous' || mood === 'worried' || mood === 'sad',
    sleep = mood === 'napping',
    tilt = low ? -9 : joy ? 7 : mood === 'thinking' ? 11 : leap ? -12 : -3;
  const paw = (x,y,angle) => `<g transform="translate(${x} ${y}) rotate(${angle})">
    <path fill="#fff3d5" d="M-22 4Q-21-18-1-19Q21-20 22 2Q25 17 10 18L-12 16Q-25 15-22 4Z"/>
    <path d="M-9 15l2-9M4 17l2-10" fill="none"/></g>`;
  return `<svg class="micaArt" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 232 184" aria-hidden="true">
  <g stroke="#123341" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
    <g class="swish"><path d="M150 151C191 155 209 130 195 104S212 59 220 84C244 143 199 184 147 172Z" fill="#f69d52"/>
      <path fill="#913d2d" stroke="none" d="M201 117l20 2-20 7Zm-6 19 19 9-24-2Z"/>
      <path d="M196 102Q190 79 205 79T220 97Z" fill="#fff3d5"/></g>
    <path fill="#f69d52" d="M48 167Q36 116 82 98L135 104Q178 119 161 171Z"/>
    <path fill="var(--scarf,#f47e59)" d="M136 135Q175 112 205 143L184 144 197 161 147 151Q98 174 50 145L51 118Z"/>
    <g transform="rotate(${tilt} 101 95) translate(0 ${low?9:joy||leap?-5:0})">
    <g class="flick"><path d="M29 79Q20 20 32 11Q38 6 81 43" fill="#f69d52"/>
      <path fill="#f47e59" stroke="none" d="M37 58L36 23 62 45Z"/></g>
    <path fill="#f69d52" d="M130 40Q160 6 172 12Q183 19 173 79"/>
    <path fill="#f47e59" d="M143 41L167 23 166 57Z" stroke="none"/>
    <path d="M48 54Q76 26 132 39Q183 49 182 101L190 111 179 112Q168 145 102 145Q39 146 24 116L13 113 23 104Q19 77 36 60" fill="#f69d52"/>
    <path fill="#fff3d5" stroke="none" d="M29 107Q42 85 70 98Q91 102 99 73Q110 98 135 98Q164 91 176 112Q164 142 102 142Q41 142 29 107Z"/>
    <path stroke="none" fill="#913d2d" d="M26 85l26 5-26 5ZM177 82l-23 7 25 2ZM65 43l15-4 3 24ZM117 39l15 4-17 19Z"/>
    <path stroke="none" fill="#fff3d5" d="M99 38h12L99 52h10L90 73l5-15H84Z"/>
    <g class="blink">${[66,135].map((x,i)=>`<g transform="translate(${x} 85)">
      ${joy||sleep ? '<path d="'+(joy?'M-13 3Q-1-17 12 3':'M-13 0Q0 10 12 0')+'" fill="none"/>' :
        '<ellipse rx="'+(leap?13:10)+'" ry="15" fill="#123341"/><circle cx="-3" cy="-6" r="5" fill="#fff3d5" stroke="none"/>'}
      ${low?'<path d="'+(i?'M-8-23l14 6':'M8-23l-14 6')+'"/>':''}</g>`).join('')}</g>
    <path d="M93 102q7-4 14 0l-7 6Z" fill="#123341"/>
    ${joy||leap ? '<path d="M87 109Q100 115 113 108Q104 140 87 109Z" fill="#f47e59"/>' :
      '<path d="'+(low?'M89 119q10-9 21 0':'M84 110q8 12 16-2 9 13 17 0')+'" fill="none"/>'}
    <path d="M40 105L7 98M42 116 12 124M161 104l33-8M160 115l31 7"/>
    </g>
    ${paw(56,joy||leap?126:158,joy?-22:4)}
    ${paw(leap?175:142,leap?80:joy?109:159,leap?38:joy?22:-5)}
  </g></svg>`;
}
function startMica() {
  for (const [part,ms,base,pose] of [
    ['blink',155,2200,'scaleY(.08)'], ['flick',270,3900,'rotate(-18deg)'], ['swish',720,2800,'rotate(16deg)']
  ]) {
    function idle() {
      const node = $('mica').querySelector('.'+part);
      if (node && !busy && !panel.open && !document.hidden && motion() && $('mica').dataset.state === 'idle')
        node.animate([{transform:'none'}, {transform:pose}, {transform:'none'}], {duration:ms,easing:'ease-in-out'});
      setTimeout(idle, base * (1 + Math.random() * 1.6));
    }
    setTimeout(idle, base * (1 + Math.random()));
  }
}
