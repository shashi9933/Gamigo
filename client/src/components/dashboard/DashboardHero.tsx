import { CreateRoomButton } from "./CreateRoomButton";
import { HeroCharacter } from "./HeroCharacter";
import { JoinRoomButton } from "./JoinRoomButton";

interface DashboardHeroProps {
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  celebrating?: boolean;
}

export function DashboardHero({
  onCreateRoom,
  onJoinRoom,
  celebrating = false
}: DashboardHeroProps) {
  return (
    <section className="relative mx-3 mt-1 overflow-hidden rounded-[26px] border border-[#BD83FF]/20 shadow-[0_14px_34px_rgba(0,0,0,0.45)]">
      {/* Cozy 3D Gaming Room + Boy & Sleeping Cat Background */}
      <img
        src="/assets/backgrounds/cozy-gaming-room.jpg"
        alt="Cozy 3D gaming lounge with gamer boy and sleeping cat"
        className="absolute inset-0 h-full w-full object-cover object-[76%_center] sm:object-right"
      />

      {/* Left readability gradient preserving the character on the right */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#170B2B]/95 via-[#170B2B]/72 via-48% to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#170B2B] to-transparent"
      />

      <HeroCharacter celebrating={celebrating} />

      {/* Content */}
      <div className="gm-hero-inner relative z-10 flex min-h-[268px] flex-col justify-center px-5 py-6 sm:min-h-[300px] sm:px-7">
        <div className="max-w-[58%] sm:max-w-[54%]">
          <h1 className="gm-hero-title font-display font-bold drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]">
            <span className="block text-white">Good Vibes,</span>
            <span className="block text-[#FFD43B]">Great Games!</span>
          </h1>

          <p className="mt-2 font-ui text-xs font-semibold leading-snug text-[#D8C9EA] drop-shadow sm:text-sm">
            Choose your game and play with friends.
          </p>

          <div className="mt-4 flex flex-col gap-2.5">
            <CreateRoomButton onClick={onCreateRoom} />
            <JoinRoomButton onClick={onJoinRoom} />
          </div>
        </div>
      </div>
    </section>
  );
}
