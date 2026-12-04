export function Logo({ className = "text-2xl" }: { className?: string }) {
  return (
    <span className={`font-display font-bold tracking-[-0.02em] ${className}`}>
      garas<span className="text-olive">.</span>
    </span>
  );
}
