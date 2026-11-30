import { art } from '../assets.js';
let pending;
export function loadGrowthArt() {
  if (!pending) pending = Promise.all([
    ['awakened', 'detail/assets/yasuo-awakened.png'],
    ['ascended', 'detail/assets/yasuo-ascended.png'],
    ['project', 'detail/assets/yasuo-project.png'],
    ['spirit', 'detail/assets/yasuo-spirit.png'],
    ['nightbringer', 'detail/assets/yasuo-nightbringer.png'],
    ['jungle', 'detail/assets/jungle.png'],
    ['riftHD', 'detail/assets/rift-hd.jpg'],
  ].map(([key, src]) => new Promise((resolve, reject) => {
    const img = new Image(); img.onload = () => { art[key] = img; resolve(); };
    img.onerror = () => reject(new Error(src)); img.src = src;
  }))).catch(e => { pending = null; throw e; });
  return pending;
}
