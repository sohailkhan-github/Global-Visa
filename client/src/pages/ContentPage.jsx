import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, FileQuestion, Globe2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/format.js';
import { buttonClasses } from '../components/ui/Button.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';

const CONTENT_LABELS = {
  page: 'Page',
  banner: 'Announcement',
  faq: 'FAQ',
  notice: 'Notice',
};

export default function ContentPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const locale = searchParams.get('locale') || 'en';
  const country = searchParams.get('country') || '';

  const [content, setContent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    const params = new URLSearchParams({ locale });
    if (country) params.set('country', country);

    api
      .get(`/content/${encodeURIComponent(slug)}?${params.toString()}`)
      .then((data) => {
        if (cancelled) return;
        setContent(data.content);
        if (data.content?.seoTitle || data.content?.title) {
          document.title = `${data.content.seoTitle || data.content.title} · VisaFlow`;
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.status === 404 ? 'not-found' : err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, locale, country]);

  return (
    <div className="container-page py-10 sm:py-14">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 transition hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to home
      </Link>

      {loading ? (
        <PageLoader label="Loading page…" />
      ) : error ? (
        <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-ink-100 bg-white p-8 text-center shadow-card">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <FileQuestion className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-ink-900">
            {error === 'not-found' ? 'Page not found' : 'Could not load this page'}
          </h1>
          <p className="mt-2 text-sm text-ink-500">
            {error === 'not-found'
              ? 'This page may have been moved, unpublished or not translated yet.'
              : error}
          </p>
          <Link to="/" className={buttonClasses({ variant: 'primary', className: 'mt-5' })}>
            Return home
          </Link>
        </div>
      ) : (
        <article className="mx-auto mt-6 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-brand-700">
            <span>{CONTENT_LABELS[content.contentType] ?? 'Page'}</span>
            {content.countryCode && (
              <span className="inline-flex items-center gap-1 rounded-full bg-ink-100 px-2 py-0.5 text-ink-600">
                <Globe2 className="h-3 w-3" aria-hidden="true" /> {content.countryCode}
              </span>
            )}
            {content.locale !== 'en' && (
              <span className="rounded-full bg-ink-100 px-2 py-0.5 text-ink-600">
                {content.locale}
              </span>
            )}
          </div>

          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">
            {content.title}
          </h1>

          {content.summary && (
            <p className="mt-3 text-base leading-relaxed text-ink-600">{content.summary}</p>
          )}

          {content.publishedAt && (
            <p className="mt-4 flex items-center gap-1.5 text-xs font-medium text-ink-400">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Published {formatDate(content.publishedAt)}
            </p>
          )}

          <div className="mt-8 whitespace-pre-line text-[15px] leading-relaxed text-ink-700">
            {content.body}
          </div>
        </article>
      )}
    </div>
  );
}
