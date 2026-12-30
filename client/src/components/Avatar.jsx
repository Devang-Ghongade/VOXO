export function Avatar({ name, avatar, sizeClassName = "size-11", className = "" }) {
  const initials = name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";

  return (
    <span className={`relative grid ${sizeClassName} shrink-0 place-items-center overflow-hidden rounded-full bg-[linear-gradient(145deg,#334b82,#192844)] text-sm font-semibold text-blue-100 ring-1 ring-white/10 ${className}`}>
      {avatar
        ? <img src={avatar} alt="" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />
        : initials}
    </span>
  );
}
