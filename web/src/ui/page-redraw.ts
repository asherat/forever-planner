function nothingToRedraw(): void {
  return;
}

const page = { redraw: nothingToRedraw };

export function usePageRedraw(redraw: () => void): void {
  page.redraw = redraw;
}

export function redrawPage(): void {
  page.redraw();
}
