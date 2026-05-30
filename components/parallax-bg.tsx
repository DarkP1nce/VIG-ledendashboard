export function ParallaxBg() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="absolute -left-24 -top-24 h-[700px] w-[700px]"
        style={{
          background: "radial-gradient(ellipse at 40% 40%, rgba(255,111,50,0.11) 0%, transparent 65%)",
        }}
      />
      <div
        className="absolute -bottom-24 -right-24 h-[600px] w-[600px]"
        style={{
          background: "radial-gradient(ellipse at 60% 60%, rgba(255,111,50,0.07) 0%, transparent 65%)",
        }}
      />
    </div>
  );
}
