import type { ReactElement, ReactNode } from 'react';
import PropTypes from 'prop-types';
import Navbar from './Navbar';

export interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps): ReactElement {
  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main">
        <div className="app-container">{children}</div>
      </main>
    </div>
  );
}

AppLayout.propTypes = {
  children: PropTypes.node.isRequired
};

export default AppLayout;
