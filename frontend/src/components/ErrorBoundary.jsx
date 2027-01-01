import { Component } from 'react';
import { RefreshCw } from 'lucide-react';
import BrandMark from './BrandMark';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Application render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-linen flex items-center justify-center p-6">
          <div className="w-full max-w-md card-base p-8 text-center shadow-card">
            <div className="mb-6 flex justify-center">
              <BrandMark size="md" />
            </div>
            <h1 className="font-serif text-2xl text-ink">
              Something went sideways
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              An unexpected error interrupted this view. Your shared data is
              safe—reload the page to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-primary mt-6"
            >
              <RefreshCw className="h-4 w-4" />
              Reload UsTogether
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
