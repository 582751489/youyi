// 返回相对画布显示内容的比例坐标。画布外的点保留原值，供拖动和命中判断使用。
export function pointerToCanvasUV(event, canvas) {
  // canvasX/Y 是转换适配器提供的实际画布像素，普通 PointerEvent 没有这两个字段。
  if (Number.isFinite(event.canvasX) && Number.isFinite(event.canvasY) && canvas.width > 0 && canvas.height > 0) {
    return { x: event.canvasX / canvas.width, y: event.canvasY / canvas.height };
  }
  // clientX/Y 和显示矩形都使用 CSS 像素。扣除画布偏移后按显示尺寸归一化。
  const rect = canvas.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0 && Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
    return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
  }
  return null;
}
