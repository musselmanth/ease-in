/** The mark: four bars rising, with yellow showing where you are. */
export function Mark({ class: className = '' }: { class?: string }) {
  return (
    <svg class={`mark ${className}`} viewBox="0 0 56 56" aria-hidden="true">
      {[16, 27, 40, 54].map((height, i) => (
        <rect
          key={height}
          class={i === 1 ? 'here' : ''}
          x={i * 15}
          y={55 - height}
          width="10.5"
          height={height}
          rx="4"
        />
      ))}
    </svg>
  );
}

const ICONS = {
  library: 'M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM16.5 13.5v6M13.5 16.5h6',
  today:
    'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1',
  calendar:
    'M5 6.5h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1ZM4 11h16M8.5 4v4M15.5 4v4',
  progress: 'M5 20v-4M10 20v-7M15 20v-10M20 20V5',
  settings:
    'M4 7h9M18 7h2M4 17h2M11 17h9M15.5 4.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM8.5 14.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z',
};

export const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
);
