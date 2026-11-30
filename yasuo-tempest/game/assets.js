export const art = {};
function image(path) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img); img.onerror = () => reject(new Error('图片加载失败 ' + path)); img.src = path;
  });
}
export async function loadArt(invalidate) {
  await Promise.all([['hero', 'assets/yasuo.png'], ['enemies', 'assets/enemies.png'], ['rift', 'assets/rift.jpg']]
    .map(async ([key, path]) => { art[key] = await image(path); invalidate(); }));
}
