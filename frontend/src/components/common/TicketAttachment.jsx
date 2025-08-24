import React from 'react';
import { resolveMediaUrl } from '../../services/ebookApi';

function isVideoFile(url, attachmentType) {
  if (attachmentType === 'video') return true;
  if (attachmentType === 'image') return false;
  return /\.(mp4|webm|mov)(\?|$)/i.test(url || '');
}

const TicketAttachment = ({ attachment, attachmentType, maxHeightClass = 'max-h-60' }) => {
  const mediaUrl = resolveMediaUrl(attachment);
  if (!mediaUrl) return null;

  if (isVideoFile(mediaUrl, attachmentType)) {
    return (
      <div className="mt-3">
        <video
          src={mediaUrl}
          controls
          preload="metadata"
          className={`${maxHeightClass} w-full max-w-md rounded-lg border border-line bg-black`}
        />
      </div>
    );
  }

  return (
    <div className="mt-3">
      <a href={mediaUrl} target="_blank" rel="noopener noreferrer" className="inline-block">
        <img
          src={mediaUrl}
          alt="ไฟล์แนบประกอบ Ticket"
          loading="lazy"
          className={`${maxHeightClass} w-auto max-w-full rounded-lg border border-line object-contain transition-opacity hover:opacity-90`}
        />
      </a>
    </div>
  );
};

export default TicketAttachment;
