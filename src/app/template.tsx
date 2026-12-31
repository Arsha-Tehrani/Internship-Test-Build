/** Next.js makes this again for every page, so each one fades in. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200">{children}</div>;
}
