import React from 'react';

export function SectionIcon({ name }) {
  return <span className={`section-icon icon-${name}`} aria-hidden="true" />;
}

export function EmptyState({ icon, title, description, action, framed = false }) {
  return (
    <div className={`empty-state${framed ? ' surface' : ''}`}>
      <span className="empty-icon"><SectionIcon name={icon} /></span>
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function LoadingState({ label, variant = 'rows' }) {
  return (
    <div className={`loading-state loading-${variant}`} role="status">
      <span className="sr-only">{label}</span>
      <div className="loading-items" aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <div className="surface skeleton" key={item}>
            <span className="skeleton-block" />
            <div className="skeleton-lines"><span /><span /></div>
          </div>
        ))}
      </div>
    </div>
  );
}
