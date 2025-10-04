import React, { useState, useEffect, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import Layout from '../../components/layout/Layout';
import ManualFlipbookReader from '../../components/common/ManualFlipbookReader';
import { fetchPublicEbookById, resolveMediaUrl } from '../../services/ebookApi';

const EbookReaderPage = () => {
  const { id } = useParams();
  const [ebook, setEbook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const data = await fetchPublicEbookById(id);
        if (active) {
          setEbook(data);
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'ไม่พบ E-book ที่ต้องการเปิดอ่าน');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [id]);

  const readerPages = useMemo(() => {
    if (!ebook || !Array.isArray(ebook.pages)) {
      return [];
    }
    return ebook.pages.map((page) => ({
      title: page.title,
      isCover: Boolean(page.isCover),
      imageSrc: resolveMediaUrl(page.imageUrl),
      content: <div className="whitespace-pre-line leading-7">{page.content || ''}</div>,
    }));
  }, [ebook]);

  if (loading) {
    return (
      <Layout>
        <main className="mx-auto max-w-[960px] px-4 py-16 text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-[9999px] border-[3px] border-line border-t-brand" />
          <p className="text-sm text-ink-muted">กำลังโหลดเนื้อหา E-book...</p>
        </main>
      </Layout>
    );
  }

  if (error || !ebook) {
    return (
      <Layout>
        <main className="mx-auto max-w-[560px] px-4 py-16 text-center">
          <div className="rounded-xl border border-line bg-surface p-8 shadow-sm">
            <h1 className="text-xl font-bold text-navy">ไม่พบ E-book</h1>
            <p className="mt-2 text-sm text-ink-muted">{error || 'คู่มือนี้อาจถูกลบหรือยังไม่เผยแพร่'}</p>
            <div className="mt-5">
              <Link
                to="/ebooks"
                className="inline-flex rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
              >
                กลับหน้ารวม E-book
              </Link>
            </div>
          </div>
        </main>
      </Layout>
    );
  }

  if (readerPages.length === 0) {
    return (
      <Layout>
        <main className="mx-auto max-w-[560px] px-4 py-16 text-center">
          <div className="rounded-xl border border-line bg-surface p-8 shadow-sm">
            <h1 className="text-xl font-bold text-navy">{ebook.title}</h1>
            <p className="mt-2 text-sm text-ink-muted">ยังไม่มีหน้าเนื้อหาในคู่มือเล่มนี้</p>
            <div className="mt-5">
              <Link
                to="/ebooks"
                className="inline-flex rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy-hover"
              >
                กลับหน้ารวม E-book
              </Link>
            </div>
          </div>
        </main>
      </Layout>
    );
  }

  const safePdfName = `${(ebook.title || 'Ebook').replace(/[\\/:*?"<>|]/g, '_')}.pdf`;

  return (
    <ManualFlipbookReader
      title={ebook.title}
      subtitle={ebook.description || 'คลิกมุมหน้าหนังสือหรือใช้ปุ่มด้านบนเพื่อพลิกหน้า'}
      pages={readerPages}
      pdfFileName={safePdfName}
      showCover={Boolean(readerPages[0]?.isCover)}
      backTo="/ebooks"
      backLabel="กลับหน้ารวม E-book"
    />
  );
};

export default EbookReaderPage;
