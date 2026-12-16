let generation = $state(0);

export function closeOverlays(): void {
  generation += 1;
}

export function overlayGeneration(): number {
  return generation;
}
