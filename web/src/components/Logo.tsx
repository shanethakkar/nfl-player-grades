/**
 * The pixel football, 15 by 11. `scale` is the size of one of its pixels, kept
 * whole so the edges stay sharp. The same drawing is in app/icon.svg,
 * app/favicon.ico, app/apple-icon.png and public/icon-*.png.
 */
export function Logo({ scale = 2, className = "" }: { scale?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo.svg" alt="" width={15 * scale} height={11 * scale} className={className} />;
}
