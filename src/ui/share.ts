/** Draws a finished workout as a picture, made on the phone and never uploaded by the app. */
export async function drawCard(card: {
  title: string;
  text: string;
  stats: [string, string][];
}): Promise<File> {
  const size = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  const font = (px: number, weight = 800) =>
    `${weight} ${px}px ui-rounded, 'SF Pro Rounded', Nunito, system-ui, sans-serif`;
  /** Shrinks text until it fits the width. */
  const write = (text: string, x: number, y: number, px: number, wide: number, weight?: number) => {
    let fit = px;
    do c.font = font(fit, weight);
    while (c.measureText(text).width > wide && (fit -= 4) > 20);
    c.fillText(text, x, y);
  };

  c.fillStyle = '#0f4c3d';
  c.fillRect(0, 0, size, size);
  [16, 27, 40, 54].forEach((height, i) => {
    c.fillStyle = i === 1 ? '#f5b82e' : '#ffffff';
    c.beginPath();
    c.roundRect(90 + i * 62, 330 - height * 4.4, 44, height * 4.4, 17);
    c.fill();
  });
  c.fillStyle = '#ffffff';
  write(card.title, 90, 500, 124, 900);
  c.fillStyle = '#cfe3db';
  write(card.text, 90, 580, 46, 900, 500);
  card.stats.forEach(([value, label], i) => {
    const x = 90 + i * 310;
    c.fillStyle = '#ffffff';
    write(value, x, 790, 100, 280);
    c.fillStyle = '#cfe3db';
    write(label, x, 850, 38, 280, 500);
  });
  c.fillStyle = '#ffffff';
  write('Ease In', 90, 990, 44, 400);

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) throw new Error('No picture');
  return new File([blob], 'workout.png', { type: 'image/png' });
}

/** Opens the phone's share menu, or saves the picture where there isn't one. */
export async function shareCard(card: Parameters<typeof drawCard>[0]) {
  const file = await drawCard(card);
  if (navigator.canShare?.({ files: [file] })) {
    // Closing the share menu isn't a problem worth mentioning.
    await navigator.share({ files: [file] }).catch(() => {});
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
