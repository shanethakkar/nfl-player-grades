/** The pixel football from the site (web/public/logo.svg). `size` is its width. */
export function Logo({ size = 60 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={(size * 11) / 15}
      viewBox="0 0 15 11"
      shapeRendering="crispEdges"
      role="img"
      aria-label="NFL Player Grades"
    >
      <path fill="#34d399" d="M6 1h6v1h-6zM5 2h8v1h-8zM5 3h2v1h-2zM8 3h2v1h-2zM11 3h3v1h-3zM3 4h1v1h-1zM5 4h2v1h-2zM8 4h2v1h-2zM11 4h4v1h-4zM2 5h1v1h-1zM12 5h1v1h-1zM0 6h4v1h-4zM5 6h2v1h-2zM8 6h2v1h-2zM11 6h1v1h-1zM1 7h3v1h-3zM5 7h2v1h-2zM8 7h2v1h-2zM2 8h7v1h-7zM3 9h3v1h-3z" />
      <path fill="#7ff0c4" d="M5 0h5v1h-5zM3 1h3v1h-3zM2 2h3v1h-3zM1 3h3v1h-3zM0 4h3v1h-3zM0 5h2v1h-2z" />
      <path fill="#17a273" d="M13 5h2v1h-2zM12 6h3v1h-3zM11 7h3v1h-3zM9 8h4v1h-4zM6 9h6v1h-6zM5 10h5v1h-5z" />
      <path fill="#08261c" d="M4 3h1v1h-1zM7 3h1v1h-1zM10 3h1v1h-1zM4 4h1v1h-1zM7 4h1v1h-1zM10 4h1v1h-1zM3 5h9v1h-9zM4 6h1v1h-1zM7 6h1v1h-1zM10 6h1v1h-1zM4 7h1v1h-1zM7 7h1v1h-1zM10 7h1v1h-1z" />
    </svg>
  );
}
