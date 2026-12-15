import { useEffect, useState } from 'react';
import { Check, Undo2, MessageSquareReply, Trash2, ExternalLink, X } from 'lucide-react';
import Loader from '../../components/ui/Loader';
import {
  getAllComments, setCommentStatus, saveReply, deleteComment, commentTime,
} from '../../services/comments';
import './AdminEnquiries.css';
import './AdminBlog.css';

const TABS = [
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'all', label: 'All' },
];

const fmt = (ms) =>
  ms
    ? new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—';

export default function AdminBlogComments() {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('pending');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(null); // comment shown in the modal
  const [reply, setReply] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getAllComments()
      .then(setComments)
      .catch((err) => {
        console.error(err);
        setError('Could not load comments. Check your Firestore rules for "blog_comments".');
      })
      .finally(() => setLoading(false));
  }, []);

  const patch = (id, changes) => {
    setComments((prev) => prev.map((c) => (c.id === id ? { ...c, ...changes } : c)));
    setOpen((o) => (o?.id === id ? { ...o, ...changes } : o));
  };

  const toggleStatus = async (c) => {
    const status = c.status === 'approved' ? 'pending' : 'approved';
    try {
      await setCommentStatus(c.id, status);
      patch(c.id, { status });
    } catch (err) {
      console.error(err);
      window.alert('Could not update the comment.');
    }
  };

  const handleDelete = async (c) => {
    if (!window.confirm(`Delete the comment from ${c.name}? This cannot be undone.`)) return;
    try {
      await deleteComment(c.id);
      setComments((prev) => prev.filter((x) => x.id !== c.id));
      setOpen((o) => (o?.id === c.id ? null : o));
    } catch (err) {
      console.error(err);
      window.alert('Could not delete the comment.');
    }
  };

  const openComment = (c) => {
    setOpen(c);
    setReply(c.reply || '');
  };

  const handleSaveReply = async (approveToo) => {
    setSaving(true);
    try {
      await saveReply(open.id, reply);
      const changes = { reply: reply.trim() || undefined };
      if (approveToo && open.status !== 'approved') {
        await setCommentStatus(open.id, 'approved');
        changes.status = 'approved';
      }
      patch(open.id, changes);
      setOpen(null);
    } catch (err) {
      console.error(err);
      window.alert('Could not save the reply.');
    } finally {
      setSaving(false);
    }
  };

  const count = (key) => (key === 'all' ? comments.length : comments.filter((c) => c.status === key).length);
  const q = search.toLowerCase().trim();
  const shown = comments.filter((c) => {
    const matchTab = tab === 'all' || c.status === tab;
    const matchSearch =
      !q ||
      c.name?.toLowerCase().includes(q) ||
      c.email?.toLowerCase().includes(q) ||
      c.comment?.toLowerCase().includes(q) ||
      c.postTitle?.toLowerCase().includes(q);
    return matchTab && matchSearch;
  });

  return (
    <div className="admin-blog">
      <div className="admin-page-header">
        <div>
          <h1>Blog Comments</h1>
          <p>Approve, reply to or remove comments left on blog posts. Only approved comments appear on the website.</p>
        </div>
      </div>

      <div className="admin-filters">
        <div className="admin-filter-tabs">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`admin-filter-tab${tab === t.key ? ' active' : ''}`}
              onClick={() => setTab(t.key)}
            >
              {t.label} ({count(t.key)})
            </button>
          ))}
        </div>
        <input
          type="text"
          className="admin-search"
          placeholder="Search name, email, comment or post..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="admin-card">
        {loading ? (
          <Loader text="Loading comments..." />
        ) : error ? (
          <div className="admin-empty">{error}</div>
        ) : shown.length === 0 ? (
          <div className="admin-empty">
            {tab === 'pending' && !q ? 'No comments waiting for approval.' : 'No comments found.'}
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Date</th>
                  <th>Name</th>
                  <th>Comment</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((c, idx) => (
                  <tr key={c.id}>
                    <td className="admin-table__num">{idx + 1}</td>
                    <td className="admin-table__date" style={{ whiteSpace: 'nowrap' }}>{fmt(commentTime(c))}</td>
                    <td>
                      <div className="admin-blog__title" style={{ whiteSpace: 'nowrap' }}>{c.name}</div>
                      {c.email && <div className="admin-blog__slug">{c.email}</div>}
                    </td>
                    <td>
                      <button type="button" className="admin-comment__text" onClick={() => openComment(c)} title="Open comment">
                        {c.comment}
                      </button>
                      {c.reply && <span className="admin-comment__replied">Replied</span>}
                    </td>
                    <td>
                      <span className={`admin-blog__status admin-blog__status--${c.status === 'approved' ? 'published' : 'draft'}`}>
                        {c.status === 'approved' ? 'Approved' : 'Pending'}
                      </span>
                    </td>
                    <td>
                      <div className="admin-table__actions">
                        <button
                          type="button"
                          className={`admin-action-btn${c.status === 'approved' ? '' : ' admin-action-btn--approve'}`}
                          onClick={() => toggleStatus(c)}
                          title={c.status === 'approved' ? 'Unapprove (hide from website)' : 'Approve (show on website)'}
                        >
                          {c.status === 'approved' ? <Undo2 size={14} strokeWidth={2} /> : <Check size={14} strokeWidth={2.4} />}
                        </button>
                        <button type="button" className="admin-action-btn" onClick={() => openComment(c)} title="View & reply">
                          <MessageSquareReply size={14} strokeWidth={2} />
                        </button>
                        {c.postSlug && (
                          <a
                            href={`/blog/${c.postSlug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="admin-action-btn"
                            title={`Open blog post: ${c.postTitle || ''}`}
                          >
                            <ExternalLink size={14} strokeWidth={2} />
                          </a>
                        )}
                        <button
                          type="button"
                          className="admin-action-btn admin-action-btn--delete"
                          onClick={() => handleDelete(c)}
                          title="Delete"
                        >
                          <Trash2 size={14} strokeWidth={2} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {open && (
        <div className="enq-modal-overlay" onClick={() => !saving && setOpen(null)}>
          <div className="enq-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="enq-modal__header">
              <div>
                <h2>{open.name}</h2>
                <div className="admin-blog__slug">
                  {open.email || 'No email'} · {fmt(commentTime(open))}
                </div>
              </div>
              <button type="button" className="enq-modal__close" onClick={() => setOpen(null)} aria-label="Close">
                <X size={16} />
              </button>
            </div>

            <div className="enq-modal__body">
              {open.postTitle && (
                <div className="admin-comment__post">
                  On:{' '}
                  {open.postSlug ? (
                    <a href={`/blog/${open.postSlug}`} target="_blank" rel="noreferrer" className="admin-link">
                      {open.postTitle}
                    </a>
                  ) : (
                    open.postTitle
                  )}
                </div>
              )}

              <p className="admin-comment__full">{open.comment}</p>

              <label className="admin-comment__reply">
                <span>Your reply (shown under the comment as “Ashoka IAS Academy replied”)</span>
                <textarea
                  rows={4}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write a reply… leave empty for no reply"
                />
              </label>

              <div className="admin-comment__actions">
                {open.status !== 'approved' && (
                  <button type="button" className="admin-btn-primary" disabled={saving} onClick={() => handleSaveReply(true)}>
                    {saving ? 'Saving…' : reply.trim() ? 'Approve & Reply' : 'Approve'}
                  </button>
                )}
                <button
                  type="button"
                  className={open.status === 'approved' ? 'admin-btn-primary' : 'admin-btn-secondary'}
                  disabled={saving}
                  onClick={() => handleSaveReply(false)}
                >
                  {saving ? 'Saving…' : 'Save Reply'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
