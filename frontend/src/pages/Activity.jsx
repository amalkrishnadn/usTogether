import { Activity as ActivityIcon } from 'lucide-react';
import EmptyState from '../components/EmptyState';

export default function Activity() {
  return (
    <EmptyState
      icon={ActivityIcon}
      title="Activity & Weekly Overview"
      description="Real-time activity timeline, notifications, and collaborative weekly reports will be built in Phase 6."
    />
  );
}
