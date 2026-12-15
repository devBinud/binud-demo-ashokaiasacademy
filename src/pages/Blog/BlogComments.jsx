import { useEffect, useState } from 'react';
import { addComment, getApprovedComments, commentTime, LIMITS } from '../../services/comments';
import { formatDate } from '../../services/blog';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EMPTY = { comment: '', name: '', email: '', website: '' }; // website = honeypot: real visitors never see or fill it

// Older versions saved the commenter's name/email in the browser; remove it
try { localStorage.removeItem('blog_comment_author'); } catch { /* storage blocked */ }

const initial = (name = '') => name.trim().charAt(0).toUpperCase() || '?';

function Comment({ c }) {
  return (
    <li className="post-comment">
      <span className="post-comment__avatar" aria-hidden="true">{initial(c.name)}</span>
      <div className="post-comment__main">
        <div className="post-comment__head">
          <strong>{c.name}</strong>
          <time>{formatDate(commentTime(c))}</time>
        </div>
        <p className="post-comment__text">{c.comment}</p>

        {c.reply && (
          <div className="post-comment__reply">
            <span className="post-comment__reply-by">Ashoka IAS Academy replied</span>
            <p className="post-comment__text">{c.reply}</p>
          </div>
        )}
      </div>
    </li>
  );
}

export default function BlogComments({ post }) {
  const [comments, setComments] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState('idle'); // idle | sending | done | failed

  useEffect(() => {
    let alive = true;
    getApprovedComments(post.id)
      .then((list) => alive && setComments(list))
      .catch((err) => console.warn('Could not load comments:', err));
    return () => { alive = false; };
  }, [post.id]);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value.slice(0, LIMITS[name] ?? 200) }));
    setErrors((er) => ({ ...er, [name]: '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (form.comment.trim().length < 3) next.comment = 'Please write your comment.';
    if (!form.name.trim()) next.name = 'Enter your name.';
    if (!EMAIL_RE.test(form.email.trim())) next.email = 'Enter a valid email address.';
    setErrors(next);
    if (Object.keys(next).length) return;

    // Bot filled the hidden field: pretend it worked, save nothing
    if (form.website) {
      setState('done');
      return;
    }

    setState('sending');
    try {
      await addComment(post, form);
      setForm(EMPTY); // clear every field after posting
      setErrors({});
      setState('done');
    } catch (err) {
      console.error('Could not post comment:', err);
      setState('failed');
    }
  };

  return (
    <section className="post-comments" aria-labelledby="post-comments-title">
      {comments.length > 0 && (
        <>
          <h2 id="post-comments-title" className="post-comments__title">
            {comments.length} {comments.length === 1 ? 'Comment' : 'Comments'}
          </h2>
          <ul className="post-comments__list">
            {comments.map((c) => <Comment key={c.id} c={c} />)}
          </ul>
        </>
      )}

      <div className="post-reply">
        <h2 className="post-reply__title" {...(comments.length ? {} : { id: 'post-comments-title' })}>
          Leave a Comment
        </h2>
        <p className="post-reply__note">
          Your email address will not be published. Fields marked <span>*</span> are required.
        </p>

        {state === 'done' ? (
          <div className="post-reply__ok" role="status">
            <strong>Thank you for your comment!</strong>
            <span>It will appear here once our team has reviewed it.</span>
            <button type="button" className="post-reply__again" onClick={() => setState('idle')}>
              Write another comment
            </button>
          </div>
        ) : (
          <form className="post-reply__form" onSubmit={submit} noValidate>
            <label className="post-reply__field">
              <span>Comment <b>*</b></span>
              <textarea
                name="comment"
                rows={5}
                value={form.comment}
                onChange={change}
                placeholder="Share your thoughts or ask a question…"
              />
              <small className="post-reply__count">{form.comment.length}/{LIMITS.comment}</small>
              {errors.comment && <em>{errors.comment}</em>}
            </label>

            <div className="post-reply__row">
              <label className="post-reply__field">
                <span>Name <b>*</b></span>
                <input name="name" value={form.name} onChange={change} placeholder="Your name" autoComplete="name" />
                {errors.name && <em>{errors.name}</em>}
              </label>

              <label className="post-reply__field">
                <span>Email <b>*</b></span>
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={change}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
                {errors.email && <em>{errors.email}</em>}
              </label>
            </div>

            {/* Honeypot — hidden from people, bots tend to fill it */}
            <input
              className="post-reply__hp"
              name="website"
              value={form.website}
              onChange={change}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
            />

            <div className="post-reply__actions">
              <button type="submit" className="post-btn post-btn--navy" disabled={state === 'sending'}>
                {state === 'sending' ? 'Posting…' : 'Post Comment'}
              </button>
              {state === 'failed' && (
                <em className="post-lead__fail">Your comment could not be sent. Please try again.</em>
              )}
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
