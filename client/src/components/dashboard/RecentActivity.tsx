import { Activity } from "lucide-react";
import type { FriendActivity } from "../../services/friendService";
import { ActivityItem } from "./ActivityItem";
import { SectionHeader } from "./SectionHeader";

interface RecentActivityProps {
  activities: FriendActivity[];
  onSeeAll: () => void;
}

export function RecentActivity({ activities, onSeeAll }: RecentActivityProps) {
  return (
    <section className="mt-4 px-3">
      <div className="gm-panel p-3.5">
        <SectionHeader
          icon={<Activity className="h-5 w-5" />}
          title="Recent Activity"
          onAction={onSeeAll}
        />

        <div className="mt-2 divide-y divide-white/10">
          {activities.slice(0, 3).map((item) => (
            <ActivityItem key={item.id} activity={item} />
          ))}
        </div>
      </div>
    </section>
  );
}
