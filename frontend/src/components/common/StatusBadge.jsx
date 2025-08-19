import React from 'react';

const STATUS_STYLES = {
  'WAIT FOR ASSET': 'bg-[#fef3c7] text-[#92400e] border-[#fde68a]',
  'WORK IN PROGRESS': 'bg-[#dbeafe] text-[#1e40af] border-[#bfdbfe]',
  CHECKING: 'bg-[#ede9fe] text-[#5b21b6] border-[#ddd6fe]',
  PENDING: 'bg-[#ffedd5] text-[#9a3412] border-[#fed7aa]',
  COMPLETED: 'bg-[#d1fae5] text-[#065f46] border-[#a7f3d0]',
  CANCELLED: 'bg-[#ffe4e6] text-[#9f1239] border-[#fecdd3]',
};

const StatusBadge = ({ status }) => {
  const value = status || 'WAIT FOR ASSET';
  const styleClass = STATUS_STYLES[value] || 'bg-[#f1f5f9] text-[#334155] border-[#cbd5e1]';

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-[6px] border px-2.5 py-0.5 text-xs font-semibold ${styleClass}`}
    >
      {value}
    </span>
  );
};

export default StatusBadge;
