import { CalendarDays } from 'lucide-react';
import EmptyState from '../components/EmptyState';

export default function Calendar() {
  return (
    <EmptyState
      icon={CalendarDays}
      title="Shared Calendar"
      description="Monthly and weekly shared events alongside task deadlines will be built in Phase 4."
    />
  );
}
