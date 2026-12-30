interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = 'w-9 h-9' }: BrandLogoProps) {
  return (
    <span
      className={`${className} rounded-xl overflow-hidden bg-black p-0.5 ring-1 ring-[#2C2A26]/10 shadow-xs inline-flex items-center justify-center shrink-0`}
    >
      <img
        src="/assets/aistudio/Logo___Little_Chapters__Small_c9e43058.jpg"
        alt="Little Chapters logo"
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain"
      />
    </span>
  );
}
