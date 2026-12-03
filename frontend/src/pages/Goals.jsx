import { Link } from 'react-router-dom';
import { Flame, Target } from 'lucide-react';
import EmptyState from '../components/EmptyState';

export default function Goals() {
  return (
    <EmptyState
      icon={Target}
      title="Goals & Milestones"
      description="Individual and shared goals with progress tracking will be built in Phase 4."
      action={
        <Link to="/habits" className="btn-secondary">
          <Flame className="h-4 w-4 text-taupe-dark" />
          View Habits
        </Link>
      }
    />
  );
}
