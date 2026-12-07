import type { PocketWeaponId } from "@shared/games/pocket-tanks/types";

interface WeaponIconProps {
  weaponId: PocketWeaponId;
  className?: string;
}

export function PocketWeaponIcon({
  weaponId,
  className = "h-7 w-7"
}: WeaponIconProps) {
  switch (weaponId) {
    case "single_shot":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#422006" stroke="#FDE047" strokeWidth="1.5" />
          <path d="M11 25 L23 13 M19 11 L25 11 L25 17" fill="none" stroke="#FDE047" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="12" r="3" fill="#FFFBEB" />
        </svg>
      );
    case "three_shot":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#082F49" stroke="#38BDF8" strokeWidth="1.5" />
          <path d="M9 26 Q14 14 14 10 M13 26 Q18 12 20 8 M17 26 Q23 16 27 12" fill="none" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
          <circle cx="14" cy="10" r="2.2" fill="#E0F2FE" />
          <circle cx="20" cy="8" r="2.2" fill="#E0F2FE" />
          <circle cx="27" cy="12" r="2.2" fill="#E0F2FE" />
        </svg>
      );
    case "five_shot":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#083344" stroke="#22D3EE" strokeWidth="1.5" />
          <line x1="18" y1="27" x2="8" y2="12" stroke="#22D3EE" strokeWidth="1.7" strokeLinecap="round" />
          <line x1="18" y1="27" x2="13" y2="9" stroke="#22D3EE" strokeWidth="1.7" strokeLinecap="round" />
          <line x1="18" y1="27" x2="18" y2="8" stroke="#67E8F9" strokeWidth="2" strokeLinecap="round" />
          <line x1="18" y1="27" x2="23" y2="9" stroke="#22D3EE" strokeWidth="1.7" strokeLinecap="round" />
          <line x1="18" y1="27" x2="28" y2="12" stroke="#22D3EE" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="8" cy="12" r="1.8" fill="#ECFEFF" />
          <circle cx="13" cy="9" r="1.8" fill="#ECFEFF" />
          <circle cx="18" cy="8" r="2" fill="#ECFEFF" />
          <circle cx="23" cy="9" r="1.8" fill="#ECFEFF" />
          <circle cx="28" cy="12" r="1.8" fill="#ECFEFF" />
        </svg>
      );
    case "big_bertha":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#431407" stroke="#F97316" strokeWidth="1.5" />
          <circle cx="18" cy="19" r="8.5" fill="#F97316" stroke="#FED7AA" strokeWidth="1.5" />
          <path d="M18 10 L18 6 M24 12 L27 9 M12 12 L9 9" stroke="#FDE047" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case "sniper":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#2E1065" stroke="#A78BFA" strokeWidth="1.5" />
          <circle cx="18" cy="18" r="8" fill="none" stroke="#C4B5FD" strokeWidth="1.8" />
          <line x1="18" y1="6" x2="18" y2="30" stroke="#A78BFA" strokeWidth="1.5" />
          <line x1="6" y1="18" x2="30" y2="18" stroke="#A78BFA" strokeWidth="1.5" />
          <circle cx="18" cy="18" r="2.6" fill="#FDE047" />
        </svg>
      );
    case "bouncer":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#022C22" stroke="#34D399" strokeWidth="1.5" />
          <path d="M7 13 L14 25 L21 12 L28 24" fill="none" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="7" y1="26" x2="29" y2="26" stroke="#A7F3D0" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="28" cy="22" r="2.8" fill="#FDE047" />
        </svg>
      );
    case "digger":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#451A03" stroke="#FBBF24" strokeWidth="1.5" />
          <path d="M18 7 L18 22 M12 17 L18 25 L24 17" fill="none" stroke="#FBBF24" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7 27 Q18 22 29 27" fill="none" stroke="#D97706" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case "dirt_mover":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#451A03" stroke="#D97706" strokeWidth="1.5" />
          <path d="M6 26 Q18 9 30 26 Z" fill="#D97706" stroke="#FCD34D" strokeWidth="1.6" />
          <path d="M18 14 L18 7 M15 10 L18 7 L21 10" fill="none" stroke="#FEF3C7" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "dirt_ball":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#271406" stroke="#F59E0B" strokeWidth="1.5" />
          <circle cx="18" cy="17" r="9.5" fill="#B45309" stroke="#FDE68A" strokeWidth="1.6" />
          <path d="M11 16 Q18 12 25 16 M12 20 Q18 17 24 20" fill="none" stroke="#78350F" strokeWidth="1.8" />
        </svg>
      );
    case "napalm":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#450A0A" stroke="#EF4444" strokeWidth="1.5" />
          <path d="M18 8 C23 14 25 19 21 24 C18 27 12 25 12 20 C12 16 15 13 18 8 Z" fill="#EF4444" stroke="#FDE047" strokeWidth="1.4" />
          <circle cx="10" cy="25" r="2" fill="#F97316" />
          <circle cx="26" cy="25" r="2" fill="#F97316" />
        </svg>
      );
    case "air_strike":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#4C0519" stroke="#FB7185" strokeWidth="1.5" />
          <path d="M11 8 L11 17 M18 7 L18 18 M25 8 L25 17" stroke="#FDA4AF" strokeWidth="2.4" strokeLinecap="round" />
          <polygon points="9,17 13,17 11,22" fill="#FB7185" />
          <polygon points="16,18 20,18 18,24" fill="#FB7185" />
          <polygon points="23,17 27,17 25,22" fill="#FB7185" />
          <line x1="8" y1="27" x2="28" y2="27" stroke="#F43F5E" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "hopper":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#052E16" stroke="#4ADE80" strokeWidth="1.5" />
          <path d="M7 24 Q12 11 17 24 Q22 13 28 24" fill="none" stroke="#4ADE80" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="17" cy="24" r="2" fill="#FDE047" />
          <circle cx="28" cy="24" r="2.5" fill="#FDE047" />
        </svg>
      );
    case "laser_beam":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#500724" stroke="#EC4899" strokeWidth="1.5" />
          <line x1="8" y1="26" x2="27" y2="9" stroke="#F472B6" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="8" y1="26" x2="27" y2="9" stroke="#FDF2F8" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="27" cy="9" r="3" fill="#FFF" />
        </svg>
      );
    case "pineapple":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#422006" stroke="#FACC15" strokeWidth="1.5" />
          <ellipse cx="18" cy="20" rx="6" ry="7.5" fill="#FACC15" stroke="#FEF9C3" strokeWidth="1.4" />
          <path d="M12 10 L18 13 L24 10" fill="none" stroke="#4ADE80" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="9" cy="15" r="1.8" fill="#FDE047" />
          <circle cx="27" cy="15" r="1.8" fill="#FDE047" />
        </svg>
      );
    case "roller":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#042F2E" stroke="#2DD4BF" strokeWidth="1.5" />
          <circle cx="16" cy="18" r="6" fill="#2DD4BF" stroke="#CCFBF1" strokeWidth="1.5" />
          <path d="M23 19 L29 22 L25 26" fill="none" stroke="#99F6E4" strokeWidth="2" strokeLinecap="round" />
          <line x1="7" y1="26" x2="29" y2="26" stroke="#14B8A6" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "jackhammer":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#431407" stroke="#FB923C" strokeWidth="1.5" />
          <rect x="13" y="8" width="10" height="8" rx="2" fill="#FB923C" />
          <path d="M18 16 L18 28 M13 22 L23 22 M15 26 L21 26" stroke="#FED7AA" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case "spider_mine":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#3B0764" stroke="#E879F9" strokeWidth="1.5" />
          <circle cx="18" cy="18" r="5" fill="#E879F9" stroke="#FDF4FF" strokeWidth="1.5" />
          <path d="M13 16 L8 12 M13 20 L8 24 M23 16 L28 12 M23 20 L28 24 M18 13 L18 8" stroke="#F0ABFC" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "mud_splash":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#291408" stroke="#92400E" strokeWidth="1.5" />
          <path d="M7 25 Q18 16 29 25 Z" fill="#78350F" stroke="#B45309" strokeWidth="1.5" />
          <circle cx="14" cy="15" r="3" fill="#92400E" />
          <circle cx="22" cy="13" r="2.2" fill="#B45309" />
          <circle cx="19" cy="18" r="2.5" fill="#78350F" />
        </svg>
      );
    case "mud_geyser":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#291408" stroke="#B45309" strokeWidth="1.5" />
          <path d="M10 27 Q18 14 26 27" fill="#78350F" stroke="#D97706" strokeWidth="1.5" />
          <path d="M18 17 L12 10 M18 17 L18 8 M18 17 L24 10" fill="none" stroke="#92400E" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="12" cy="10" r="2" fill="#B45309" />
          <circle cx="18" cy="8" r="2.2" fill="#D97706" />
          <circle cx="24" cy="10" r="2" fill="#B45309" />
        </svg>
      );
    case "cluster_bomb":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#4C0519" stroke="#FB7185" strokeWidth="1.5" />
          <circle cx="18" cy="12" r="3.4" fill="#FB7185" stroke="#FFE4E6" strokeWidth="1.2" />
          <circle cx="11" cy="21" r="2.6" fill="#F43F5E" />
          <circle cx="18" cy="22" r="2.6" fill="#FB7185" />
          <circle cx="25" cy="21" r="2.6" fill="#F43F5E" />
          <path d="M18 12 L11 21 M18 12 L18 22 M18 12 L25 21" stroke="#FDA4AF" strokeWidth="1.4" />
        </svg>
      );
    case "plasma_orb":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#082F49" stroke="#38BDF8" strokeWidth="1.5" />
          <circle cx="18" cy="18" r="7.5" fill="#0EA5E9" stroke="#E0F2FE" strokeWidth="1.6" />
          <circle cx="18" cy="18" r="3.2" fill="#FFFFFF" />
          <path d="M9 12 L13 15 M27 12 L23 15 M9 24 L13 21 M27 24 L23 21" stroke="#7DD3FC" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "heat_seeker":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#4C0519" stroke="#F43F5E" strokeWidth="1.5" />
          <path d="M8 25 C11 11 19 10 25 14" fill="none" stroke="#FDA4AF" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="25" cy="14" r="4" fill="none" stroke="#FDE047" strokeWidth="1.6" />
          <circle cx="25" cy="14" r="1.6" fill="#F43F5E" />
        </svg>
      );
    case "sand_worm":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#4C0519" stroke="#FB7185" strokeWidth="1.5" />
          <path d="M6 22 Q11 27 16 21 T26 17 L29 11" fill="none" stroke="#FB7185" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="29" cy="11" r="2.6" fill="#FFE4E6" />
          <line x1="6" y1="24" x2="30" y2="24" stroke="#D97706" strokeWidth="1.6" strokeDasharray="3 2" />
        </svg>
      );
    case "mega_nuke":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#422006" stroke="#FACC15" strokeWidth="1.6" />
          <circle cx="18" cy="18" r="3" fill="#FACC15" />
          <path d="M18 14 L13 8 A8 8 0 0 1 23 8 Z M15 20 L8 23 A8 8 0 0 1 13 28 Z M21 20 L23 28 A8 8 0 0 1 28 23 Z" fill="#FACC15" />
        </svg>
      );
    case "thermobaric":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#450A0A" stroke="#EF4444" strokeWidth="1.5" />
          <circle cx="18" cy="18" r="10" fill="none" stroke="#FCA5A5" strokeWidth="1.6" strokeDasharray="3 2" />
          <circle cx="18" cy="18" r="6" fill="#EF4444" stroke="#FEF08A" strokeWidth="1.5" />
        </svg>
      );
    case "meteor_shower":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#431407" stroke="#F97316" strokeWidth="1.5" />
          <path d="M10 10 L15 20 M18 7 L22 18 M25 11 L28 22" stroke="#FDBA74" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="15" cy="21" r="2.8" fill="#F97316" />
          <circle cx="22" cy="19" r="3.2" fill="#FACC15" />
          <circle cx="28" cy="23" r="2.5" fill="#EF4444" />
        </svg>
      );
    case "ion_cannon":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#082F49" stroke="#38BDF8" strokeWidth="1.5" />
          <line x1="18" y1="5" x2="18" y2="28" stroke="#38BDF8" strokeWidth="5" strokeLinecap="round" />
          <line x1="18" y1="5" x2="18" y2="28" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="18" cy="28" rx="7" ry="2.2" fill="#7DD3FC" />
        </svg>
      );
    case "seismic_quake":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#3B0764" stroke="#A855F7" strokeWidth="1.5" />
          <path d="M7 22 L12 14 L16 24 L21 12 L25 23 L29 17" fill="none" stroke="#D8B4FE" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "mud_tsunami":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#271406" stroke="#B45309" strokeWidth="1.5" />
          <path d="M6 25 Q12 12 20 18 T30 25 Z" fill="#92400E" stroke="#F59E0B" strokeWidth="1.6" />
          <circle cx="14" cy="16" r="2.2" fill="#D97706" />
          <circle cx="23" cy="14" r="2" fill="#B45309" />
        </svg>
      );
    case "acid_rain":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#1A2E05" stroke="#84CC16" strokeWidth="1.5" />
          <path d="M11 10 L10 17 M18 8 L17 17 M25 10 L24 17 M14 20 L13 26 M22 20 L21 26" stroke="#BEF264" strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      );
    case "railgun":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#083344" stroke="#22D3EE" strokeWidth="1.5" />
          <line x1="7" y1="26" x2="29" y2="10" stroke="#22D3EE" strokeWidth="4" strokeLinecap="round" />
          <line x1="7" y1="26" x2="29" y2="10" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
          <polygon points="29,10 22,10 27,16" fill="#67E8F9" />
        </svg>
      );
    case "mortar_barrage":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#451A03" stroke="#F59E0B" strokeWidth="1.5" />
          <path d="M10 10 L13 23 M18 8 L18 24 M26 10 L23 23" stroke="#FDE68A" strokeWidth="2.3" strokeLinecap="round" />
          <circle cx="13" cy="24" r="2.5" fill="#F59E0B" />
          <circle cx="18" cy="25" r="2.8" fill="#FB923C" />
          <circle cx="23" cy="24" r="2.5" fill="#F59E0B" />
        </svg>
      );
    case "frost_bite":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#082F49" stroke="#67E8F9" strokeWidth="1.5" />
          <path d="M18 7 L18 29 M7 18 L29 18 M10 10 L26 26 M26 10 L10 26" stroke="#A5F3FC" strokeWidth="2" strokeLinecap="round" />
          <circle cx="18" cy="18" r="3" fill="#ECFEFF" />
        </svg>
      );
    case "lightning_rod":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#083344" stroke="#A5F3FC" strokeWidth="1.5" />
          <path d="M20 7 L12 18 L18 18 L15 29 L24 16 L18 16 Z" fill="#A5F3FC" stroke="#FFFFFF" strokeWidth="1" />
        </svg>
      );
    case "black_hole":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#1E1B4B" stroke="#C084FC" strokeWidth="1.5" />
          <circle cx="18" cy="18" r="9" fill="none" stroke="#A855F7" strokeWidth="2" strokeDasharray="4 2" />
          <circle cx="18" cy="18" r="5" fill="#020617" stroke="#E9D5FF" strokeWidth="1.5" />
        </svg>
      );
    case "carpet_bomb":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#4C0519" stroke="#F43F5E" strokeWidth="1.5" />
          <path d="M8 12 L28 12" stroke="#FDA4AF" strokeWidth="2" strokeDasharray="3 2" />
          <circle cx="10" cy="22" r="2.3" fill="#F43F5E" />
          <circle cx="15" cy="22" r="2.3" fill="#FB7185" />
          <circle cx="21" cy="22" r="2.3" fill="#F43F5E" />
          <circle cx="26" cy="22" r="2.3" fill="#FB7185" />
        </svg>
      );
    case "lava_bomb":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#431407" stroke="#EA580C" strokeWidth="1.5" />
          <circle cx="18" cy="19" r="7.5" fill="#EA580C" stroke="#FDE047" strokeWidth="1.4" />
          <circle cx="11" cy="11" r="2.2" fill="#F97316" />
          <circle cx="25" cy="11" r="2.2" fill="#FACC15" />
        </svg>
      );
    case "tornado_shell":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#042F2E" stroke="#99F6E4" strokeWidth="1.5" />
          <path d="M9 11 Q18 8 27 11 M11 16 Q18 14 25 16 M13 21 Q18 19 23 21 M16 26 L20 26" fill="none" stroke="#99F6E4" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case "emp_blast":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#082F49" stroke="#38BDF8" strokeWidth="1.5" />
          <circle cx="18" cy="18" r="10" fill="none" stroke="#7DD3FC" strokeWidth="1.8" />
          <circle cx="18" cy="18" r="6" fill="none" stroke="#38BDF8" strokeWidth="1.8" />
          <circle cx="18" cy="18" r="2.5" fill="#FFFFFF" />
        </svg>
      );
    case "sawblade":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#1E293B" stroke="#E2E8F0" strokeWidth="1.5" />
          <circle cx="18" cy="18" r="7.5" fill="#CBD5E1" stroke="#F8FAFC" strokeWidth="1.6" strokeDasharray="3 2" />
          <circle cx="18" cy="18" r="2.5" fill="#EF4444" />
        </svg>
      );
    case "mirv_pod":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#431407" stroke="#FB923C" strokeWidth="1.5" />
          <path d="M18 8 L18 15 M18 15 L10 26 M18 15 L18 27 M18 15 L26 26" stroke="#FED7AA" strokeWidth="2" strokeLinecap="round" />
          <circle cx="10" cy="26" r="2.2" fill="#FB923C" />
          <circle cx="18" cy="27" r="2.2" fill="#FDE047" />
          <circle cx="26" cy="26" r="2.2" fill="#FB923C" />
        </svg>
      );
    case "quicksand":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#451A03" stroke="#D97706" strokeWidth="1.5" />
          <ellipse cx="18" cy="21" rx="10" ry="5" fill="#B45309" stroke="#FCD34D" strokeWidth="1.4" />
          <ellipse cx="18" cy="21" rx="5.5" ry="2.5" fill="#78350F" />
        </svg>
      );
    case "bunker_buster":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#422006" stroke="#FBBF24" strokeWidth="1.5" />
          <polygon points="18,28 12,13 24,13" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.3" />
          <rect x="14" y="8" width="8" height="5" rx="1" fill="#F59E0B" />
        </svg>
      );
    case "ricochet_star":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#500724" stroke="#F472B6" strokeWidth="1.5" />
          <polygon points="18,7 21,14 29,15 23,20 25,28 18,24 11,28 13,20 7,15 15,14" fill="#F472B6" stroke="#FDF2F8" strokeWidth="1.2" />
        </svg>
      );
    case "flare_volley":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#4C0519" stroke="#FDA4AF" strokeWidth="1.5" />
          <path d="M8 24 L14 13 M13 25 L17 11 M18 26 L19 10 M23 25 L23 11 M28 24 L26 14" stroke="#FDA4AF" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "sonic_boom":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#1E1B4B" stroke="#818CF8" strokeWidth="1.5" />
          <path d="M10 13 Q18 18 10 23 M17 10 Q25 18 17 26 M24 8 Q31 18 24 28" fill="none" stroke="#A5B4FC" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case "earth_pillar":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#292524" stroke="#A8A29E" strokeWidth="1.5" />
          <polygon points="12,28 15,9 21,9 24,28" fill="#78716C" stroke="#E7E5E4" strokeWidth="1.4" />
        </svg>
      );
    case "phantom_shell":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#2E1065" stroke="#C4B5FD" strokeWidth="1.5" />
          <path d="M11 26 L11 16 A7 7 0 0 1 25 16 L25 26 L21 23 L18 26 L15 23 Z" fill="#C4B5FD" fillOpacity="0.82" stroke="#FFFFFF" strokeWidth="1.2" />
        </svg>
      );
    case "solar_flare":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#422006" stroke="#FACC15" strokeWidth="1.5" />
          <circle cx="18" cy="18" r="7" fill="#FDE047" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M18 6 L18 9 M18 27 L18 30 M6 18 L9 18 M27 18 L30 18 M9.5 9.5 L12 12 M24 24 L26.5 26.5 M26.5 9.5 L24 12 M12 24 L9.5 26.5" stroke="#FACC15" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "chain_mine":
      return (
        <svg viewBox="0 0 36 36" className={className}>
          <circle cx="18" cy="18" r="16" fill="#3B0764" stroke="#D946EF" strokeWidth="1.5" />
          <circle cx="11" cy="21" r="3" fill="#D946EF" stroke="#FDF4FF" strokeWidth="1" />
          <circle cx="18" cy="14" r="3.4" fill="#E879F9" stroke="#FDF4FF" strokeWidth="1.2" />
          <circle cx="25" cy="21" r="3" fill="#D946EF" stroke="#FDF4FF" strokeWidth="1" />
        </svg>
      );
  }
}
