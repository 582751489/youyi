export const art = {};
let loading = false;
// 首屏 ready 后加载；每张资源到达即重画，不阻塞开局与输入。
export function loadArtAssets(invalidate) {
  if (loading) return;
  loading = true;
  for (const [name, file] of Object.entries({ heroes: 'heroes.png', monsters: 'monsters.png', props: 'props.png', forest: 'forest.jpg' })) {
    const image = new Image();
    image.onload = () => { art[name] = image; invalidate(); };
    image.onerror = () => console.warn('[art] 资源加载失败', file);
    image.src = 'assets/' + file;
  }
}
