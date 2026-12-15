import { Link } from 'react-router-dom';
import { ChevronsRight } from 'lucide-react';
import { cldUrl } from '../../services/cloudinary';

/* `compact`: heading + small Read More only — used for Related articles */
export default function BlogCard({ post, compact = false }) {
  const to = `/blog/${post.slug}`;

  return (
    <article className={`blog-card${compact ? ' blog-card--compact' : ''}`}>
      {!compact && (
        <Link to={to} className="blog-card__media" tabIndex={-1} aria-hidden="true">
          {post.image?.url && (
            <img
              src={cldUrl(post.image.url, 'c_fill,w_720,h_405')}
              alt=""
              width="720"
              height="405"
              loading="lazy"
            />
          )}
        </Link>
      )}

      <div className="blog-card__body">
        <h3 className="blog-card__title">
          <Link to={to}>{post.title}</Link>
        </h3>

        {!compact && (
          <>
            <div className="blog-card__meta">
              <span className="blog-card__cat">{post.category}</span>
              <span><i className="fa-regular fa-user" aria-hidden="true" /> {post.author}</span>
              <span><i className="fa-regular fa-clock" aria-hidden="true" /> {post.readTime} min read</span>
            </div>

            <p className="blog-card__excerpt">{post.excerpt}</p>
          </>
        )}

        {compact ? (
          <Link to={to} className="blog-card__more">
            Read More <ChevronsRight size={15} strokeWidth={2.2} aria-hidden="true" />
          </Link>
        ) : (
          <Link to={to} className="blog-card__btn">View Details</Link>
        )}
      </div>
    </article>
  );
}
