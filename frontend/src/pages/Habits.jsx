import { Link } from 'react-router-dom';
import { Flame, Target } from 'lucide-react';
import EmptyState from '../components/EmptyState';

export default function Habits() {
  return (
    <EmptyState
      icon={Flame}
      title="Daily & Weekly Habits"
      description="Check-ins, streaks, and shared habit progress will be built in Phase 4."
      action={
        <Link to="/goals" className="btn-secondary">
          <Target className="h-4 w-4 text-taupe-dark" />
          Back to Goals
        </Link>
      }
    />
  );
}
