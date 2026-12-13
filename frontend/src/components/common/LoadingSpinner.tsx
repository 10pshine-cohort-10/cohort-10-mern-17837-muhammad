import type { ReactElement } from 'react';
import PropTypes from 'prop-types';

export interface LoadingSpinnerProps {
  label?: string;
  fullScreen?: boolean;
}

export function LoadingSpinner({
  label = 'Loading...',
  fullScreen = false
}: LoadingSpinnerProps): ReactElement {
  return (
    <div
      className={fullScreen ? 'spinner-overlay' : 'spinner-inline'}
      role="status"
      aria-live="polite"
    >
      <div className="spinner-ring" aria-hidden="true" />
      <span className="spinner-label">{label}</span>
    </div>
  );
}

LoadingSpinner.propTypes = {
  label: PropTypes.string,
  fullScreen: PropTypes.bool
};

export default LoadingSpinner;
