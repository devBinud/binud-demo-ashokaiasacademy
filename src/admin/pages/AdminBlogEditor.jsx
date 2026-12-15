import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowUp, ArrowDown, Trash2, Plus, Pilcrow, Heading2, List, Quote, Image as ImageIcon, Eye, MousePointerClick,
} from 'lucide-react';
import Loader from '../../components/ui/Loader';
import ImageUploader from '../components/ImageUploader';
import {
  DEFAULT_AUTHOR, slugify, estimateReadTime,
  getPostById, isSlugTaken, savePost, getCategories,
} from '../../services/blog';
import './AdminBlog.css';

const BLOCK_TYPES = {
  p: { label: 'Paragraph', icon: Pilcrow },
  h2: { label: 'Heading', icon: Heading2 },
  ul: { label: 'Bullet list', icon: List },
  quote: { label: 'Highlight note', icon: Quote },
  img: { label: 'Image', icon: ImageIcon },
  cta: { label: 'Button', icon: MousePointerClick },
};

const EXCERPT_MAX = 220;
let keySeed = 0;
const newKey = () => `k${Date.now()}${keySeed++}`;

const newBlock = (type) => {
  const base = { _k: newKey(), type };
  if (type === 'ul') return { ...base, itemsText: '' };
  if (type === 'img') return { ...base, image: null, caption: '' };
  if (type === 'cta') return { ...base, text: '', url: '' };
  return { ...base, text: '' };
};

const EMPTY_POST = {
  title: '',
  slug: '',
  category: '',
  author: DEFAULT_AUTHOR,
  excerpt: '',
  image: null,
  content: [newBlock('p')],
  faqs: [],
  status: 'draft',
};

/* Firestore → editor shape (lists become one-item-per-line text) */
const toEditor = (post) => ({
  ...EMPTY_POST,
  ...post,
  content: (post.content?.length ? post.content : [{ type: 'p', text: '' }]).map((b) =>
    b.type === 'ul'
      ? { _k: newKey(), type: 'ul', itemsText: (b.items || []).join('\n') }
      : { _k: newKey(), ...b }
  ),
  faqs: (post.faqs || []).map((f) => ({ _k: newKey(), q: f.q || '', a: f.a || '' })),
});

/* Editor → Firestore shape (drops empty blocks and helper keys) */
const cleanContent = (blocks) =>
  blocks
    .map(({ _k, ...b }) => {
      if (b.type === 'ul') {
        const items = b.itemsText.split('\n').map((s) => s.trim()).filter(Boolean);
        return items.length ? { type: 'ul', items } : null;
      }
      if (b.type === 'img') {
        return b.image ? { type: 'img', image: b.image, caption: b.caption.trim() } : null;
      }
      if (b.type === 'cta') {
        const text = b.text.trim();
        const url = (b.url || '').trim();
        return text && url ? { type: 'cta', text, url } : null;
      }
      const text = b.text.trim();
      return text ? { type: b.type, text } : null;
    })
    .filter(Boolean);

const move = (list, i, dir) => {
  const j = i + dir;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

const CTA_URL_RE = /^(https?:\/\/|mailto:|tel:|\/(?!\/))/i;
const TEXT_BLOCKS = ['p', 'h2', 'ul', 'quote'];

/* Field errors, keyed by field name, `b:<block key>:<part>` or `f:<faq key>:<part>` */
function validate(post, status) {
  const e = {};
  if (!post.title.trim()) e.title = 'Add a title.';
  if (!slugify(post.slug)) e.slug = 'Add a URL slug.';

  post.content.forEach((b) => {
    if (b.type !== 'cta') return;
    const text = b.text.trim();
    const url = (b.url || '').trim();
    if (url && !text) e[`b:${b._k}:text`] = 'Add the button label.';
    if (text && !url) e[`b:${b._k}:url`] = 'Add the button link.';
    else if (url && !CTA_URL_RE.test(url)) e[`b:${b._k}:url`] = 'The link must start with https://, /, mailto: or tel:';
  });

  post.faqs.forEach((f) => {
    const q = f.q.trim();
    const a = f.a.trim();
    if (a && !q) e[`f:${f._k}:q`] = 'Add the question.';
    if (q && !a) e[`f:${f._k}:a`] = 'Add the answer.';
  });

  if (status === 'published') {
    if (!post.excerpt.trim()) e.excerpt = 'Add a short description.';
    if (!post.image?.url) e.image = 'Upload a cover image.';
    if (!post.category) e.category = 'Choose a category (add one in Blog Categories first).';
    if (!post.author.trim()) e.author = 'Add the author name.';
    if (!cleanContent(post.content).some((b) => TEXT_BLOCKS.includes(b.type))) {
      const first = post.content.find((b) => TEXT_BLOCKS.includes(b.type));
      e[first ? `b:${first._k}:text` : 'content'] = 'Write some article content.';
    }
  }
  return e;
}

const FieldError = ({ msg }) => (msg ? <span className="admin-blog-editor__field-error">{msg}</span> : null);

export default function AdminBlogEditor() {
  const location = useLocation();
  return <BlogEditorForm key={location.key} />;
}

function BlogEditorForm() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const location = useLocation();

  const [post, setPost] = useState(EMPTY_POST);
  const [savedStatus, setSavedStatus] = useState('draft');
  const [hasPublishedAt, setHasPublishedAt] = useState(false);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [loading, setLoading] = useState(!isNew);
  const [notFound, setNotFound] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploads, setUploads] = useState(0);
  // Field errors show (and update live) once a save has been tried
  const [attempt, setAttempt] = useState(null); // 'draft' | 'published' | null
  const [takenSlug, setTakenSlug] = useState('');
  const [saveError, setSaveError] = useState('');
  const [focusTick, setFocusTick] = useState(0);
  // { text } — success message shown above the form
  const [notice, setNotice] = useState(location.state?.notice || null);
  const [dirty, setDirty] = useState(false);
  const [categories, setCategories] = useState(null); // null = loading

  useEffect(() => {
    if (isNew) return;
    getPostById(id)
      .then((p) => {
        if (!p) { setNotFound(true); return; }
        setPost(toEditor(p));
        setSavedStatus(p.status || 'draft');
        setHasPublishedAt(!!p.publishedAt);
      })
      .catch((err) => { console.error(err); setNotFound(true); })
      .finally(() => setLoading(false));
  }, [id, isNew]);

  // Categories come from Admin → Blog Categories
  useEffect(() => {
    getCategories()
      .then((list) => setCategories(list.map((c) => c.name)))
      .catch((err) => { console.error(err); setCategories([]); });
  }, []);

  // A new post starts in the first category
  useEffect(() => {
    if (isNew && categories?.length) {
      setPost((p) => (p.category ? p : { ...p, category: categories[0] }));
    }
  }, [isNew, categories]);

  // Warn before closing the tab with unsaved changes
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const update = (patch) => {
    setPost((p) => ({ ...p, ...(typeof patch === 'function' ? patch(p) : patch) }));
    setDirty(true);
    setNotice(null);
  };

  // Bring the first invalid field into view after a failed save
  useEffect(() => {
    if (!focusTick) return;
    const el = document.querySelector('.admin-blog-editor .is-invalid, .admin-blog-editor__field-error');
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) el.focus({ preventScroll: true });
  }, [focusTick]);

  const errors = useMemo(() => {
    if (!attempt) return {};
    const e = validate(post, attempt);
    if (!e.slug && takenSlug && slugify(post.slug) === takenSlug) {
      e.slug = 'Another post already uses this URL. Change the slug.';
    }
    return e;
  }, [attempt, post, takenSlug]);
  const invalid = (key) => (errors[key] ? 'is-invalid' : undefined);

  const readTime = useMemo(
    () => estimateReadTime({ ...post, content: cleanContent(post.content) }),
    [post]
  );

  /* ── Field handlers ── */
  const setTitle = (title) =>
    update((p) => ({ title, ...(slugTouched ? {} : { slug: slugify(title) }) }));

  const setBlock = (k, patch) =>
    update((p) => ({ content: p.content.map((b) => (b._k === k ? { ...b, ...patch } : b)) }));
  const addBlock = (type) => update((p) => ({ content: [...p.content, newBlock(type)] }));
  const removeBlock = (k) => update((p) => ({ content: p.content.filter((b) => b._k !== k) }));
  const moveBlock = (i, dir) => update((p) => ({ content: move(p.content, i, dir) }));

  const setFaq = (k, patch) =>
    update((p) => ({ faqs: p.faqs.map((f) => (f._k === k ? { ...f, ...patch } : f)) }));
  const addFaq = () => update((p) => ({ faqs: [...p.faqs, { _k: newKey(), q: '', a: '' }] }));
  const removeFaq = (k) => update((p) => ({ faqs: p.faqs.filter((f) => f._k !== k) }));
  const moveFaq = (i, dir) => update((p) => ({ faqs: move(p.faqs, i, dir) }));

  const trackUpload = (busy) => setUploads((n) => Math.max(0, n + (busy ? 1 : -1)));

  /* ── Save ── */
  const handleSave = async (status) => {
    const content = cleanContent(post.content);
    const faqs = post.faqs
      .map(({ q, a }) => ({ q: q.trim(), a: a.trim() }))
      .filter((f) => f.q || f.a);
    const slug = slugify(post.slug);

    setSaveError('');
    setAttempt(status);
    if (Object.keys(validate(post, status)).length) { setFocusTick((n) => n + 1); return; }

    setSaving(true);
    try {
      if (await isSlugTaken(slug, id)) {
        setTakenSlug(slug);
        setFocusTick((n) => n + 1);
        return;
      }

      const data = {
        title: post.title.trim(),
        slug,
        category: post.category,
        author: post.author.trim() || DEFAULT_AUTHOR,
        excerpt: post.excerpt.trim(),
        image: post.image || null,
        content,
        faqs,
        readTime,
        status,
      };
      const firstPublish = status === 'published' && !hasPublishedAt;
      const savedId = await savePost(id || null, data, { firstPublish });

      if (firstPublish) setHasPublishedAt(true);
      setSavedStatus(status);
      setPost((p) => ({ ...p, slug, status }));
      setAttempt(null);
      setDirty(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });

      // Published → open a fresh, empty form for the next post
      if (status === 'published') {
        navigate('/admin/blog/new', {
          state: {
            notice: {
              text: savedStatus === 'published'
                ? 'Blog has been updated.'
                : 'Blog has been posted.',
            },
          },
        });
        return;
      }

      const draftNotice = { text: 'Saved as draft. Visitors cannot see it.' };
      if (isNew) {
        navigate(`/admin/blog/${savedId}`, { replace: true, state: { notice: draftNotice } });
        return;
      }
      setNotice(draftNotice);
    } catch (err) {
      console.error(err);
      setSaveError(`Could not save: ${err.message}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader text="Loading post..." />;
  if (notFound) {
    return (
      <div className="admin-card admin-blog-editor__missing">
        <p>This post could not be found. It may have been deleted.</p>
        <Link to="/admin/blog" className="admin-btn-primary">Back to Blog Posts</Link>
      </div>
    );
  }

  const busy = saving || uploads > 0;
  // Keep a post's current category selectable even if it was removed from the master
  const categoryOptions = categories && post.category && !categories.includes(post.category)
    ? [...categories, post.category]
    : categories || [];
  const isPublished = savedStatus === 'published';

  return (
    <div className="admin-blog-editor">
      <div className="admin-page-header">
        <div>
          <h1>{isNew ? 'New Blog Post' : 'Edit Blog Post'}</h1>
          <p>
            <Link to="/admin/blog" className="admin-link">Blog Posts</Link>
            {' / '}
            {post.title.trim() || 'Untitled'}
          </p>
        </div>
        {!isNew && post.slug && (
          <a href={`/blog/${post.slug}`} target="_blank" rel="noreferrer" className="admin-btn-secondary">
            <Eye size={15} strokeWidth={2} /> {isPublished ? 'View on website' : 'Preview'}
          </a>
        )}
      </div>

      {saveError && (
        <div className="admin-blog-editor__alert admin-blog-editor__alert--error" role="alert">
          {saveError}
        </div>
      )}
      {notice && (
        <div className="admin-blog-editor__alert admin-blog-editor__alert--ok">
          {notice.text}
        </div>
      )}

      <div className="admin-blog-editor__grid">
        {/* ── Main column ── */}
        <div className="admin-blog-editor__main">
          <div className="admin-card admin-blog-editor__card">
            <h2>Post details</h2>
            <div className="admin-form-field">
              <label htmlFor="b-title">Title *</label>
              <input
                id="b-title"
                className={invalid('title')}
                value={post.title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. APSC Prelims 2026: Subject-wise Weightage"
              />
              <FieldError msg={errors.title} />
            </div>
            <div className="admin-form-field">
              <label htmlFor="b-slug">URL slug *</label>
              <div className="admin-blog-editor__slug">
                <span>/blog/</span>
                <input
                  id="b-slug"
                  className={invalid('slug')}
                  value={post.slug}
                  onChange={(e) => { setSlugTouched(true); update({ slug: e.target.value }); }}
                  onBlur={() => { if (slugify(post.slug) !== post.slug) update({ slug: slugify(post.slug) }); }}
                  placeholder="apsc-prelims-2026-weightage"
                />
              </div>
              <FieldError msg={errors.slug} />
              <span className="admin-blog-editor__help">
                Filled in from the title. Changing it on a published post breaks links that were already shared.
              </span>
            </div>
            <div className="admin-form-field">
              <label htmlFor="b-excerpt">Short description *</label>
              <textarea
                id="b-excerpt"
                className={invalid('excerpt')}
                rows={3}
                maxLength={EXCERPT_MAX}
                value={post.excerpt}
                onChange={(e) => update({ excerpt: e.target.value })}
                placeholder="One or two sentences shown on the blog card and in Google results."
              />
              <FieldError msg={errors.excerpt} />
              <span className="admin-blog-editor__help">{post.excerpt.length}/{EXCERPT_MAX} characters</span>
            </div>
          </div>

          <div className="admin-card admin-blog-editor__card">
            <h2>Article content</h2>
            <p className="admin-blog-editor__help">
              Add sections in order. In paragraphs and lists you can write <code>**bold text**</code> and{' '}
              <code>[link text](https://example.com)</code>.
            </p>

            <div className="admin-blog-editor__blocks">
              {post.content.map((b, i) => {
                const { label, icon: Icon } = BLOCK_TYPES[b.type] || BLOCK_TYPES.p;
                const textKey = `b:${b._k}:text`;
                const urlKey = `b:${b._k}:url`;
                return (
                  <div key={b._k} className="admin-blog-block">
                    <div className="admin-blog-block__bar">
                      <span className="admin-blog-block__type"><Icon size={14} strokeWidth={2} /> {label}</span>
                      <div className="admin-blog-block__tools">
                        <button type="button" onClick={() => moveBlock(i, -1)} disabled={i === 0} title="Move up" aria-label="Move up">
                          <ArrowUp size={14} strokeWidth={2} />
                        </button>
                        <button type="button" onClick={() => moveBlock(i, 1)} disabled={i === post.content.length - 1} title="Move down" aria-label="Move down">
                          <ArrowDown size={14} strokeWidth={2} />
                        </button>
                        <button type="button" className="is-danger" onClick={() => removeBlock(b._k)} title="Remove" aria-label="Remove section">
                          <Trash2 size={14} strokeWidth={2} />
                        </button>
                      </div>
                    </div>

                    <div className="admin-form-field">
                      {b.type === 'h2' && (
                        <>
                          <input className={invalid(textKey)} value={b.text} onChange={(e) => setBlock(b._k, { text: e.target.value })} placeholder="Section heading" />
                          <FieldError msg={errors[textKey]} />
                          <span className="admin-blog-editor__help">
                            Wrap words in <code>**…**</code> to show them in gold, e.g. <code>What does the **APSC Prelims** look like?</code> Headings also build the table of contents.
                          </span>
                        </>
                      )}
                      {b.type === 'cta' && (
                        <>
                          <input className={invalid(textKey)} value={b.text} onChange={(e) => setBlock(b._k, { text: e.target.value })} placeholder="Button label, e.g. Download APSC Prelims 2026 Question Paper (PDF)" />
                          <FieldError msg={errors[textKey]} />
                          <input className={invalid(urlKey)} value={b.url} onChange={(e) => setBlock(b._k, { url: e.target.value })} placeholder="Link, e.g. https://… or /contact or /pyq" />
                          <FieldError msg={errors[urlKey]} />
                          <span className="admin-blog-editor__help">Shown as a highlighted button inside the article. PDF links open in a new tab.</span>
                        </>
                      )}
                      {b.type === 'p' && (
                        <>
                          <textarea className={invalid(textKey)} rows={5} value={b.text} onChange={(e) => setBlock(b._k, { text: e.target.value })} placeholder="Write a paragraph…" />
                          <FieldError msg={errors[textKey]} />
                        </>
                      )}
                      {b.type === 'quote' && (
                        <>
                          <textarea className={invalid(textKey)} rows={3} value={b.text} onChange={(e) => setBlock(b._k, { text: e.target.value })} placeholder="An important tip or note to highlight…" />
                          <FieldError msg={errors[textKey]} />
                        </>
                      )}
                      {b.type === 'ul' && (
                        <>
                          <textarea className={invalid(textKey)} rows={5} value={b.itemsText} onChange={(e) => setBlock(b._k, { itemsText: e.target.value })} placeholder={'First point\nSecond point\nThird point'} />
                          <FieldError msg={errors[textKey]} />
                          <span className="admin-blog-editor__help">One point per line.</span>
                        </>
                      )}
                      {b.type === 'img' && (
                        <>
                          <ImageUploader compact value={b.image} onChange={(image) => setBlock(b._k, { image })} onBusyChange={trackUpload} />
                          <input value={b.caption} onChange={(e) => setBlock(b._k, { caption: e.target.value })} placeholder="Caption (optional)" />
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <FieldError msg={errors.content} />

            <div className="admin-blog-editor__add">
              <span>Add:</span>
              {Object.entries(BLOCK_TYPES).map(([type, { label, icon: Icon }]) => (
                <button key={type} type="button" className="admin-btn-secondary" onClick={() => addBlock(type)}>
                  <Icon size={14} strokeWidth={2} /> {label}
                </button>
              ))}
            </div>
          </div>

          <div className="admin-card admin-blog-editor__card">
            <div className="admin-blog-editor__card-head">
              <h2>FAQs</h2>
              <span className="admin-blog-editor__help">Shown at the end of the article.</span>
            </div>

            {post.faqs.length === 0 && (
              <p className="admin-blog-editor__help">No FAQs yet.</p>
            )}

            <div className="admin-blog-editor__blocks">
              {post.faqs.map((f, i) => (
                <div key={f._k} className="admin-blog-block">
                  <div className="admin-blog-block__bar">
                    <span className="admin-blog-block__type">FAQ {i + 1}</span>
                    <div className="admin-blog-block__tools">
                      <button type="button" onClick={() => moveFaq(i, -1)} disabled={i === 0} title="Move up" aria-label="Move up">
                        <ArrowUp size={14} strokeWidth={2} />
                      </button>
                      <button type="button" onClick={() => moveFaq(i, 1)} disabled={i === post.faqs.length - 1} title="Move down" aria-label="Move down">
                        <ArrowDown size={14} strokeWidth={2} />
                      </button>
                      <button type="button" className="is-danger" onClick={() => removeFaq(f._k)} title="Remove" aria-label="Remove FAQ">
                        <Trash2 size={14} strokeWidth={2} />
                      </button>
                    </div>
                  </div>
                  <div className="admin-form-field">
                    <input className={invalid(`f:${f._k}:q`)} value={f.q} onChange={(e) => setFaq(f._k, { q: e.target.value })} placeholder="Question" />
                    <FieldError msg={errors[`f:${f._k}:q`]} />
                    <textarea className={invalid(`f:${f._k}:a`)} rows={3} value={f.a} onChange={(e) => setFaq(f._k, { a: e.target.value })} placeholder="Answer" />
                    <FieldError msg={errors[`f:${f._k}:a`]} />
                  </div>
                </div>
              ))}
            </div>

            <div className="admin-blog-editor__add">
              <button type="button" className="admin-btn-secondary" onClick={addFaq}>
                <Plus size={14} strokeWidth={2} /> Add FAQ
              </button>
            </div>
          </div>
        </div>

        {/* ── Side column ── */}
        <aside className="admin-blog-editor__side">
          <div className="admin-card admin-blog-editor__card">
            <h2>Cover image *</h2>
            <div className={invalid('image')}>
              <ImageUploader value={post.image} onChange={(image) => update({ image })} onBusyChange={trackUpload} />
            </div>
            <FieldError msg={errors.image} />
            <span className="admin-blog-editor__help">Landscape images work best (for example 1600 × 900).</span>
          </div>

          <div className="admin-card admin-blog-editor__card">
            <h2>Category &amp; author</h2>
            <div className="admin-form-field">
              <label htmlFor="b-cat">Category</label>
              {categories === null ? (
                <span className="admin-blog-editor__help">Loading categories…</span>
              ) : (
                <select id="b-cat" className={invalid('category')} value={post.category} onChange={(e) => update({ category: e.target.value })}>
                  {!post.category && <option value="">Select a category</option>}
                  {categoryOptions.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              )}
              <FieldError msg={errors.category} />
              {categories?.length === 0 && (
                <span className="admin-blog-editor__help">
                  No categories yet. <Link to="/admin/blog-categories" className="admin-link">Add categories</Link> first.
                </span>
              )}
            </div>
            <div className="admin-form-field">
              <label htmlFor="b-author">Author name *</label>
              <input id="b-author" className={invalid('author')} value={post.author} onChange={(e) => update({ author: e.target.value })} placeholder={DEFAULT_AUTHOR} />
              <FieldError msg={errors.author} />
            </div>
          </div>
        </aside>
      </div>

      {/* ── Publish bar (always visible at the bottom) ── */}
      <div className="admin-blog-editor__bar">
        <div className="admin-blog-editor__bar-top">
          <div className="admin-blog-editor__bar-info">
            <span className={`admin-blog__status admin-blog__status--${savedStatus}`}>
              {isPublished ? 'Published' : 'Draft'}
            </span>
            <span>{readTime} min read (automatic)</span>
            {dirty && <span className="admin-blog-editor__unsaved">Unsaved changes</span>}
            {uploads > 0 && <span className="admin-blog-editor__unsaved">Image uploading…</span>}
          </div>
          <button type="button" className="admin-btn-secondary admin-blog-editor__draft" disabled={busy} onClick={() => handleSave('draft')}>
            {isPublished ? 'Unpublish (move to draft)' : 'Save as Draft'}
          </button>
        </div>
        <button type="button" className="admin-btn-primary admin-blog-editor__publish-btn" disabled={busy} onClick={() => handleSave('published')}>
          {saving ? 'Saving…' : isPublished ? 'Update Post' : 'Publish'}
        </button>
      </div>
    </div>
  );
}
