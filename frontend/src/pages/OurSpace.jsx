import { HeartHandshake } from 'lucide-react';
import EmptyState from '../components/EmptyState';

export default function OurSpace() {
  return (
    <EmptyState
      icon={HeartHandshake}
      title="Our Space"
      description="Shared notes, bucket list, wishlist, and photo memories will be built in Phase 5."
    />
  );
}
