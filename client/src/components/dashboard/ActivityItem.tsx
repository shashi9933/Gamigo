import type { GameId } from "@shared/engine";
import type { FriendActivity } from "../../services/friendService";
import { formatRelativeTime } from "../../hooks/useDashboard";
import { Avatar } from "../common/Avatar";

interface ActivityItemProps {
  activity: FriendActivity;
}

const GAME_BADGE: Record<GameId, { img: string; label: string }> = {
  uno: { img: "/assets/games/uno-card-art.jpg", label: "UNO" },
  poker: { img: "/assets/games/poker-card-art.jpg", label: "Poker" },
  wordle: { img: "/assets/games/wordle-card-art.jpg", label: "Wordle" },
  ludo: { img: "/assets/games/ludo-card-art.svg", label: "Ludo" },
  snakes: { img: "/assets/games/snakes-card-art.svg", label: "Snakes" },
  scribble: { img: "/assets/games/scribble-card-art.svg", label: "Scribble" },
  crossword: { img: "/assets/games/crossword-card-art.svg", label: "Crossword" },
  crossplay: { img: "/assets/games/crossplay-card-art.svg", label: "Crossplay" },
  imposter: { img: "/assets/games/imposter-card-art.jpg", label: "Imposter" },
  spyfall: { img: "/assets/games/spyfall-card-art.svg", label: "Spyfall" },
  werewolf: { img: "/assets/games/werewolf-card-art.svg", label: "Werewolf" },
  mafia: { img: "/assets/games/mafia-card-art.svg", label: "Mafia" },
  connect4: { img: "/assets/games/connect4-card-art.jpg", label: "Connect 4" },
  tictactoe: { img: "/assets/games/tictactoe-card-art.jpg", label: "Tic-Tac-Toe" },
  dots: { img: "/assets/games/dots-card-art.jpg", label: "Dots & Boxes" },
  rps: { img: "/assets/games/rps-card-art.jpg", label: "RPS Showdown" },
  bluff: { img: "/assets/games/bluff-card-art.svg", label: "Bluff" },
  teenpatti: { img: "/assets/games/teenpatti-card-art.jpg", label: "Teen Patti" },
  blackjack: { img: "/assets/games/blackjack-card-art.jpg", label: "Blackjack 21" },
  chess: { img: "/assets/games/chess-card-art.jpg", label: "Chess Blitz" },
  checkers: { img: "/assets/games/checkers-card-art.jpg", label: "Checkers" },
  othello: { img: "/assets/games/othello-card-art.jpg", label: "Othello" },
  battleship: { img: "/assets/games/battleship-card-art.jpg", label: "Battleship" },
  mancala: { img: "/assets/games/mancala-card-art.jpg", label: "Mancala" },
  carrom: { img: "/assets/games/carrom-card-art.jpg", label: "Carrom Striker" },
  dominoes: { img: "/assets/games/dominoes-card-art.svg", label: "Dominoes" },
  codenames: { img: "/assets/games/codenames-card-art.svg", label: "Codewords" },
  gartic: { img: "/assets/games/gartic-card-art.svg", label: "Draw Chain" },
  mindsync: { img: "/assets/games/mindsync-card-art.svg", label: "Mind Sync" },
  coup: { img: "/assets/games/coup-card-art.svg", label: "Court Bluff" },
  callbreak: { img: "/assets/games/callbreak-card-art.svg", label: "Callbreak" },
  rummy: { img: "/assets/games/rummy-card-art.svg", label: "Gin Rummy" },
  categories: { img: "/assets/games/categories-card-art.svg", label: "Categories" },
  group4: { img: "/assets/games/group4-card-art.svg", label: "Group 4" },
  "pocket-tanks": { img: "/assets/games/pocket-tanks-card-art.jpg", label: "Tank Blitz" },
  "tank-ultra": { img: "/assets/games/tank-ultra.jpg", label: "Tank Ultra" },
  divyastra: { img: "/assets/games/divyastra-card-art.jpg", label: "DIVYASTRA" }
};

export function ActivityItem({ activity }: ActivityItemProps) {
  const badge = activity.game ? GAME_BADGE[activity.game] : GAME_BADGE.uno;

  return (
    <div className="flex items-center justify-between gap-2.5 py-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar
          src={activity.avatar}
          alt={activity.username}
          sizeClass="h-9 w-9"
          ringClass="ring-1 ring-[#BD83FF]/60"
        />

        <img
          src={badge.img}
          alt={badge.label}
          loading="lazy"
          className="h-8 w-8 shrink-0 rounded-xl object-cover ring-1 ring-white/20"
        />

        <p className="truncate font-ui text-[13px] font-medium text-[#D8C9EA]">
          <strong className="font-bold text-white">{activity.username}</strong>{" "}
          {activity.description}
        </p>
      </div>

      <span className="shrink-0 text-[11px] font-semibold text-[#D8C9EA]/75">
        {formatRelativeTime(activity.createdAt)}
      </span>
    </div>
  );
}
