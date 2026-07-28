// Recreated approximation of the Vacation Village radial "V" symbol from the
// brand guidelines (8 chevrons radiating from a center point). Not the exact
// vector asset (we don't have that file) but matches the brand's mark.
export default function Logo({ size = 32, color = 'currentColor', ring = false }) {
  const chevron = 'M 0,-14 L -9,-46 M 0,-14 L 9,-46';
  const angles = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <svg width={size} height={size} viewBox="-60 -60 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      {ring && <circle cx={0} cy={0} r={54} fill="none" stroke={color} strokeWidth={1} opacity={0.35} />}
      <g stroke={color} strokeWidth={6} strokeLinecap="round" fill="none">
        {angles.map((a) => (
          <path key={a} d={chevron} transform={`rotate(${a})`} />
        ))}
      </g>
    </svg>
  );
}
