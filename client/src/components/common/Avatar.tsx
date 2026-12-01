interface AvatarProps {
  src: string;
  alt: string;
  sizeClass?: string;
  ringClass?: string;
  badgeColor?: string;
}

export function Avatar({
  src,
  alt,
  sizeClass = "h-12 w-12",
  ringClass = "ring-2 ring-[#BD83FF]/70",
  badgeColor
}: AvatarProps) {
  return (
    <div className={`relative inline-flex shrink-0 rounded-full ${sizeClass}`}>
      <img
        src={src || "/assets/avatars/avatar-default.jpg"}
        alt={alt}
        loading="lazy"
        className={`h-full w-full rounded-full object-cover ${ringClass}`}
      />
      {badgeColor && (
        <span
          className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-[#230D40]"
          style={{ backgroundColor: badgeColor }}
        />
      )}
    </div>
  );
}
