export function Ambient({ art }: { art?: string }) {
  return (
    <div
      className="ambient"
      style={art ? { backgroundImage: `url("${art}")` } : undefined}
    />
  );
}
