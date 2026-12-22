const paths = {
  arrow: 'M20 12H4m7-7-7 7 7 7',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M5 5l14 14M19 5 5 19',
  bag: 'M5 7h14l2 14H3L5 7Zm3 2V6a4 4 0 1 1 8 0v3',
  orders:
    'M9 5H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-4M9 3h6v4H9zM8 14l3 3 5-6',
  store:
    'M4 13v8h16v-8M2 9l2-6h16l2 6a3 3 0 0 1-5 2 3.5 3.5 0 0 1-5 0 3.5 3.5 0 0 1-5 0 3 3 0 0 1-5-2ZM9 21v-6h6v6',
  link: 'M10 13.5a4 4 0 0 0 5.7 0l4-4a4 4 0 0 0-5.7-5.7l-2 2M14 10.5a4 4 0 0 0-5.7 0l-4 4A4 4 0 0 0 10 20.2l2-2',
  person: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm-12 13a8 7 0 0 1 16 0',
  help: 'M3 14v-3a9 9 0 1 1 18 0v3m-18-2h4v6H5a2 2 0 0 1-2-2v-4Zm18 0h-4v6h2a2 2 0 0 0 2-2v-4Zm0 3q0 7-9 7',
  search: 'M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0Z',
  tick: 'm5 12 4 4L19 6',
  book: 'M12 6Q6 2 2 5v15q4-3 10 0 6-3 10 0V5q-5-3-10 1Zm0 0v14',
  plus: 'M12 5v14M5 12h14',
  back: 'M4 12h16m-7-7 7 7-7 7',
};

export default function SiteIcon({ name, size = 21 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
