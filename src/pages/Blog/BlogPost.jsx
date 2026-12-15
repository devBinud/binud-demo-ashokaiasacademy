import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import Loader from '../../components/ui/Loader';
import SOCIAL_LINKS from '../../components/layout/socialLinks';
import { useAuth } from '../../context/AuthContext';
import { BLOG_LIVE, SITE_URL, WHATSAPP_NUMBER } from '../../config';
import { getPostBySlug, getPublishedPosts, formatDate, postTime, slugify, recordView } from '../../services/blog';
import { cldUrl } from '../../services/cloudinary';
import NotFound from '../NotFound/NotFound';
import BlogCard from './BlogCard';
import BlogLeadCard from './BlogLeadCard';
import BlogComments from './BlogComments';
import { AdminPreviewNote, BlogBanner } from './Blog';
import renderInline, { plainText, SAFE_HREF, isExternal } from './inline';
import BlogToc, { useActiveHeading } from './BlogToc';
import './Blog.css';

/* Table of contents entries + unique ids for every heading */
function getHeadings(content = []) {
  const used = {};
  return content
    .map((b, index) => {
      if (b.type !== 'h2') return null;
      const text = plainText(b.text);
      const base = slugify(text) || 'section';
      used[base] = (used[base] || 0) + 1;
      return { index, text, id: used[base] > 1 ? `${base}-${used[base]}` : base };
    })
    .filter(Boolean);
}

function CtaBlock({ block }) {
  if (!SAFE_HREF.test(block.url || '')) return null;
  const pdf = /\.pdf($|\?)/i.test(block.url);
  const external = isExternal(block.url);
  return (
    <div className="post__action">
      <a
        className="post__action-btn"
        href={block.url}
        {...(external || pdf ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {pdf && <i className="fa-regular fa-file-pdf" aria-hidden="true" />}
        {block.text}
      </a>
    </div>
  );
}

function Block({ block, headingId }) {
  switch (block.type) {
    case 'h2':
      return <h2 id={headingId} className="post__h2">{renderInline(block.text, { accent: true })}</h2>;
    case 'cta':
      return <CtaBlock block={block} />;
    case 'ul':
      return (
        <ul className="post__list">
          {block.items.map((item, i) => <li key={i}>{renderInline(item)}</li>)}
        </ul>
      );
    case 'quote':
      return <blockquote className="post__quote">{renderInline(block.text)}</blockquote>;
    case 'img':
      return (
        <figure className="post__figure">
          <img
            src={cldUrl(block.image.url, 'c_limit,w_1200')}
            alt={block.caption || ''}
            width={block.image.width}
            height={block.image.height}
            loading="lazy"
          />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    default:
      return <p className="post__p">{renderInline(block.text)}</p>;
  }
}

function FaqList({ faqs }) {
  const [open, setOpen] = useState(0);
  return (
    <section className="post-faq" aria-labelledby="post-faq-title">
      <h2 id="post-faq-title" className="post-faq__title">Frequently Asked Questions</h2>
      <div className="post-faq__list">
        {faqs.map((f, i) => {
          const isOpen = open === i;
          return (
            <div key={i} className={`post-faq__item${isOpen ? ' is-open' : ''}`}>
              <h3 className="post-faq__q">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-a-${i}`}
                  onClick={() => setOpen(isOpen ? -1 : i)}
                >
                  <span>{f.q}</span>
                  <i className={`fa-solid ${isOpen ? 'fa-minus' : 'fa-plus'}`} aria-hidden="true" />
                </button>
              </h3>
              <div id={`faq-a-${i}`} className="post-faq__a" hidden={!isOpen}>
                {renderInline(f.a)}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ShareBar({ url, title }) {
  const [hint, setHint] = useState('');
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);

  const links = [
    { label: 'Facebook', icon: 'fa-brands fa-facebook-f', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: 'LinkedIn', icon: 'fa-brands fa-linkedin-in', href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { label: 'WhatsApp', icon: 'fa-brands fa-whatsapp', href: `https://wa.me/?text=${t}%20${u}` },
  ];

  // Instagram has no web share link: use the phone's share sheet, or copy the link
  const shareInstagram = async () => {
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    if (isTouch && navigator.share) {
      try { await navigator.share({ title, url }); } catch { /* cancelled */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setHint('Link copied. Paste it in your Instagram story or bio.');
    } catch {
      setHint(`Copy this link to share on Instagram: ${url}`);
    }
    setTimeout(() => setHint(''), 4000);
  };

  const [facebook, linkedin, whatsapp] = links;
  const linkEl = (l) => (
    <a key={l.label} href={l.href} target="_blank" rel="noreferrer" aria-label={`Share on ${l.label}`} title={l.label}>
      <i className={l.icon} aria-hidden="true" />
    </a>
  );

  return (
    <div className="post-share">
      <span className="post-share__label">Share this article</span>
      <div className="post-share__links">
        {linkEl(facebook)}
        <button type="button" onClick={shareInstagram} aria-label="Share on Instagram" title="Instagram">
          <i className="fa-brands fa-instagram" aria-hidden="true" />
        </button>
        {linkEl(linkedin)}
        {linkEl(whatsapp)}
      </div>
      {hint && <span className="post-share__hint" role="status">{hint}</span>}
    </div>
  );
}

export default function BlogPost() {
  const { slug } = useParams();
  const { user, isAdmin } = useAuth();
  const canView = BLOG_LIVE || isAdmin;

  const [post, setPost] = useState(undefined); // undefined = loading, null = not found
  const [allPosts, setAllPosts] = useState([]); // every published post (for related + categories)
  const headings = getHeadings(post?.content);
  const [activeHeading, setActiveHeading] = useActiveHeading(headings);

  useEffect(() => {
    if (!canView) return undefined;
    let alive = true;
    setPost(undefined);

    getPostBySlug(slug, { includeDrafts: isAdmin })
      .then((p) => alive && setPost(p))
      .catch((err) => { console.error(err); if (alive) setPost(null); });

    getPublishedPosts()
      .then((list) => alive && setAllPosts(list))
      .catch(() => {});

    return () => { alive = false; };
  }, [slug, canView, isAdmin]);

  // Count a visitor view: published posts only, never the admin (wait until auth has resolved)
  const viewPostId = post?.status === 'published' ? post.id : null;
  useEffect(() => {
    if (viewPostId && user !== undefined && !isAdmin) recordView(viewPostId);
  }, [viewPostId, user, isAdmin]);

  if (!BLOG_LIVE && user === undefined) return <Loader text="Loading..." />;
  if (!canView) return <Navigate to="/blog" replace />;
  if (post === undefined) return <Loader text="Loading article..." />;
  if (post === null) return <NotFound />;

  const url = `${SITE_URL}/blog/${post.slug}`;
  const coverUrl = post.image?.url ? cldUrl(post.image.url, 'c_limit,w_1400') : '';
  const shareImage = post.image?.url ? cldUrl(post.image.url, 'c_fill,w_1200,h_630') : undefined;
  const published = formatDate(postTime(post));
  const faqs = post.faqs || [];

  const others = allPosts.filter((p) => p.slug !== post.slug);
  // Categories with their number of published posts, A–Z
  const categories = Object.entries(
    allPosts.reduce((acc, p) => {
      if (p.category) acc[p.category] = (acc[p.category] || 0) + 1;
      return acc;
    }, {})
  ).sort(([a], [b]) => a.localeCompare(b));

  const related = [
    ...others.filter((p) => p.category === post.category),
    ...others.filter((p) => p.category !== post.category),
  ].slice(0, 3);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.excerpt,
      image: shareImage ? [shareImage] : undefined,
      author: { '@type': 'Person', name: post.author },
      publisher: { '@type': 'Organization', name: 'Ashoka IAS Academy' },
      datePublished: postTime(post) ? new Date(postTime(post)).toISOString() : undefined,
      mainEntityOfPage: url,
    },
    ...(faqs.length
      ? [{
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      }]
      : []),
  ];

  return (
    <>
      <SEO title={post.title} description={post.excerpt} image={shareImage} type="article" jsonLd={jsonLd} />
      <BlogBanner />

      <section className="post">
        <div className="container">
          {!BLOG_LIVE && <AdminPreviewNote />}
          {post.status !== 'published' && (
            <div className="blog-preview-note">Draft preview: this post is not published, so only admins can see it.</div>
          )}

          <div className={`post__layout${headings.length > 1 ? ' post__layout--toc' : ''}`}>
            {headings.length > 1 && (
              <div className="post__rail">
                <BlogToc variant="rail" headings={headings} active={activeHeading} setActive={setActiveHeading} />
              </div>
            )}

            <article className="post__main">
              <h1 className="post__title">{post.title}</h1>

              <div className="post__meta">
                <span className="blog-card__cat">{post.category}</span>
                <span><i className="fa-regular fa-user" aria-hidden="true" /> {post.author}</span>
                {published && <span><i className="fa-regular fa-calendar" aria-hidden="true" /> {published}</span>}
                <span><i className="fa-regular fa-clock" aria-hidden="true" /> {post.readTime} min read</span>
              </div>

              {coverUrl && (
                <figure className="post__cover">
                  <img src={coverUrl} alt={post.title} width={post.image.width} height={post.image.height} />
                </figure>
              )}

              {headings.length > 1 && (
                <BlogToc variant="box" headings={headings} active={activeHeading} setActive={setActiveHeading} />
              )}

              <div className="post__body">
                {(post.content || []).map((block, i) => (
                  <Block key={i} block={block} headingId={headings.find((h) => h.index === i)?.id} />
                ))}
              </div>

              {faqs.length > 0 && <FaqList faqs={faqs} />}

              <ShareBar url={url} title={post.title} />

              <div className="post__cta">
                <div>
                  <strong>Preparing for UPSC or APSC?</strong>
                  <span>Talk to our counsellors about the right batch for you.</span>
                </div>
                <div className="post__cta-actions">
                  <a
                    className="post-btn post-btn--wa"
                    href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hi Ashoka IAS Academy, I read "${post.title}" and would like to know more about your courses.`)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <i className="fa-brands fa-whatsapp" aria-hidden="true" /> WhatsApp
                  </a>
                  <Link to="/contact" className="post-btn post-btn--gold">Contact Us</Link>
                </div>
              </div>

              <BlogComments key={post.id} post={post} />
            </article>

            <aside className="post__aside">
              <BlogLeadCard key={post.id} post={post} />

              {categories.length > 0 && (
                <div className="post-side">
                  <h3 className="post-side__title">Categories</h3>
                  <ul className="post-cats">
                    {categories.map(([name, count]) => (
                      <li key={name}>
                        <Link to={`/blog?category=${encodeURIComponent(name)}`} className="post-cats__link">
                          {name} ({count})
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="post-side">
                <h3 className="post-side__title">Follow Ashoka IAS</h3>
                <div className="post-share__links">
                  {SOCIAL_LINKS.map((s) => (
                    <a key={s.label} href={s.href} target="_blank" rel="noreferrer" aria-label={s.label} title={s.label}>
                      <i className={s.icon} aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            </aside>
          </div>

          {related.length > 0 && (
            <div className="post__related">
              <h2 className="post__related-title">Related articles</h2>
              <div className="blog__grid">
                {related.map((p) => <BlogCard key={p.id} post={p} compact />)}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
