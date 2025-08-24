import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import TicketAttachment from './TicketAttachment';
import { API_BASE } from '../../services/api';

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
const ALLOWED_ACCEPT =
  'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime';

function formatReplyTime(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const TicketReplies = ({ ticket, currentRole, onTicketUpdated }) => {
  const [replyText, setReplyText] = useState('');
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const navigate = useNavigate();

  const replies = Array.isArray(ticket?.replies) ? ticket.replies : [];
  const inputId = `ticket-reply-input-${ticket?._id || 'active'}`;
  const fileInputId = `ticket-reply-file-${ticket?._id || 'active'}`;

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const clearAttachment = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setAttachmentFile(null);
    setPreviewUrl('');
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError('ขนาดไฟล์แนบต้องไม่เกิน 25MB');
      e.target.value = '';
      return;
    }
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setAttachmentFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if ((!trimmed && !attachmentFile) || submitting || !ticket?._id) return;

    const token = localStorage.getItem('authToken');
    if (!token) {
      navigate('/login');
      return;
    }

    setSubmitting(true);
    setError('');
    setStatusNotice('');

    try {
      let payload;
      if (attachmentFile) {
        const formData = new FormData();
        formData.append('message', trimmed);
        formData.append('attachment', attachmentFile);
        payload = formData;
      } else {
        payload = { message: trimmed };
      }

      const response = await axios.post(
        `${API_BASE}/api/tickets/${ticket._id}/replies`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setReplyText('');
      clearAttachment();
      setStatusNotice(response.data?.message || 'ส่งข้อความตอบกลับเรียบร้อยแล้ว');
      if (response.data?.ticket && typeof onTicketUpdated === 'function') {
        onTicketUpdated(response.data.ticket);
      }
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('decodedToken');
        navigate('/login');
        return;
      }
      setError(err.response?.data?.message || 'ไม่สามารถส่งข้อความตอบกลับได้');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-5 border-t border-line pt-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-navy">การสนทนาและตอบกลับ</h3>
        <span className="rounded-[9999px] bg-navy-soft px-2.5 py-0.5 text-xs font-semibold text-navy tabular-nums">
          {replies.length} ข้อความ
        </span>
      </div>

      {replies.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line bg-canvas/60 px-4 py-5 text-center text-xs text-ink-muted">
          ยังไม่มีข้อความตอบกลับ เริ่มส่งข้อความเพื่อสื่อสารระหว่างทีม IT Support และผู้แจ้งได้เลย
        </div>
      ) : (
        <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
          {replies.map((reply, idx) => {
            const isAdmin = reply.senderRole === 'admin';
            const isSelf = reply.senderRole === currentRole;
            return (
              <div
                key={reply._id || `${reply.createdAt}-${idx}`}
                className={`rounded-xl border px-4 py-3 text-sm ${
                  isAdmin ? 'border-navy/20 bg-navy-soft/50' : 'border-line bg-canvas/80'
                }`}
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-[9999px] px-2 py-0.5 text-[11px] font-semibold ${
                        isAdmin ? 'bg-navy text-white' : 'bg-brand-soft text-brand'
                      }`}
                    >
                      {isAdmin ? 'IT Support' : 'ผู้แจ้ง'}
                    </span>
                    <span className="font-semibold text-ink">
                      {reply.senderUsername}
                      {isSelf ? ' (คุณ)' : ''}
                    </span>
                  </div>
                  <span className="text-[11px] text-ink-muted tabular-nums">
                    {formatReplyTime(reply.createdAt)}
                  </span>
                </div>
                {reply.message && (
                  <p className="whitespace-pre-wrap leading-relaxed text-ink">{reply.message}</p>
                )}
                {reply.attachment && (
                  <TicketAttachment
                    attachment={reply.attachment}
                    attachmentType={reply.attachmentType}
                    maxHeightClass="max-h-52"
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2.5 text-xs font-medium text-[#be123c]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            aria-label="ปิดข้อความผิดพลาด"
            className="cursor-pointer font-semibold underline"
          >
            ปิด
          </button>
        </div>
      )}

      {statusNotice && (
        <div
          role="status"
          className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[#a7f3d0] bg-[#ecfdf5] px-3.5 py-2.5 text-xs font-medium text-[#065f46]"
        >
          <span>{statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice('')}
            aria-label="ปิดข้อความแจ้งเตือน"
            className="cursor-pointer font-semibold underline"
          >
            ปิด
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <label htmlFor={inputId} className="block text-xs font-semibold text-ink">
            ตอบกลับ Ticket
          </label>
          <span className="text-xs text-ink-muted tabular-nums">{replyText.length} / 2000</span>
        </div>
        <textarea
          id={inputId}
          rows={3}
          maxLength={2000}
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder={
            currentRole === 'admin'
              ? 'พิมพ์ข้อความตอบกลับผู้แจ้ง เช่น แนวทางแก้ไขหรือขอข้อมูลเพิ่มเติม...'
              : 'พิมพ์ข้อความเพิ่มเติมหรือตอบกลับทีม IT Support...'
          }
          className="w-full resize-y rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20"
        />

        {attachmentFile && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-canvas px-3 py-2 text-xs">
            <span className="truncate font-semibold text-navy">
              ไฟล์แนบ: {attachmentFile.name} ({(attachmentFile.size / (1024 * 1024)).toFixed(2)} MB)
            </span>
            <button
              type="button"
              onClick={clearAttachment}
              className="cursor-pointer font-semibold text-[#be123c] hover:underline"
            >
              ลบไฟล์
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <label
              htmlFor={fileInputId}
              className="inline-flex cursor-pointer items-center rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:border-navy hover:bg-navy-soft"
            >
              แนบรูปภาพ / วิดีโอ
            </label>
            <input
              id={fileInputId}
              type="file"
              accept={ALLOWED_ACCEPT}
              onChange={handleFileChange}
              className="sr-only"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || (!replyText.trim() && !attachmentFile)}
            className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'กำลังส่ง...' : 'ส่งข้อความตอบกลับ'}
          </button>
        </div>
      </form>
    </section>
  );
};

export default TicketReplies;
