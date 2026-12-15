import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, Eye } from 'lucide-react';
import Loader from '../../components/ui/Loader';
import { getAllPosts, deletePost, formatDate, postTime, getViewCounts } from '../../services/blog';
import { cldUrl } from '../../services/cloudinary';
import './AdminEnquiries.css';
import './AdminBlog.css';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'published', label: 'Published' },
  { key: 'draft', label: 'Drafts' },
];

export default function AdminBlog() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('all');
  const [views, setViews] = useState({}); // { postId: count }

  useEffect(() => {
    getViewCounts()
      .then(setViews)
      .catch((err) => console.warn('Could not load view counts:', err));

    getAllPosts()
      .then(setPosts)
      .catch((err) => {
        console.error(err);
        setError('Could not load posts. Check your Firestore rules for the "blogs" collection.');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (post) => {
    if (!window.confirm(`Delete "${post.title || 'Untitled'}"? This cannot be undone.`)) return;
    try {
      await deletePost(post.id);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
    } catch (err) {
      console.error(err);
      window.alert('Could not delete the post. Please try again.');
    }
  };

  const shown = tab === 'all' ? posts : posts.filter((p) => p.status === tab);
  const totalViews = posts.reduce((sum, p) => sum + (views[p.id] || 0), 0);
  const count = (key) => (key === 'all' ? posts.length : posts.filter((p) => p.status === key).length);

  return (
    <div className="admin-blog">
      <div className="admin-page-header">
        <div>
          <h1>Blog Posts</h1>
          <p>Write, publish and manage articles on the website blog</p>
        </div>
        <Link to="/admin/blog/new" className="admin-btn-primary">
          <Plus size={15} strokeWidth={2} /> New Post
        </Link>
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
        <div className="admin-blog__total">
          Total views: <strong>{totalViews.toLocaleString('en-IN')}</strong>
        </div>
      </div>

      <div className="admin-card">
        {loading ? (
          <Loader text="Loading posts..." />
        ) : error ? (
          <div className="admin-empty">{error}</div>
        ) : shown.length === 0 ? (
          <div className="admin-empty">
            {posts.length === 0 ? 'No posts yet. Click "New Post" to write your first article.' : 'No posts here.'}
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Image</th>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Views</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p, idx) => (
                  <tr key={p.id}>
                    <td className="admin-table__num">{idx + 1}</td>
                    <td>
                      {p.image?.url ? (
                        <img className="admin-blog__thumb" src={cldUrl(p.image.url, 'c_fill,w_160,h_100')} alt="" />
                      ) : (
                        <span className="admin-blog__thumb admin-blog__thumb--empty">No image</span>
                      )}
                    </td>
                    <td>
                      <div className="admin-blog__title">{p.title || 'Untitled'}</div>
                      <div className="admin-blog__slug">/blog/{p.slug}</div>
                    </td>
                    <td>{p.category || '—'}</td>
                    <td>
                      <span className={`admin-blog__status admin-blog__status--${p.status}`}>
                        {p.status === 'published' ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="admin-blog__views">{(views[p.id] || 0).toLocaleString('en-IN')}</td>
                    <td className="admin-table__date">{formatDate(postTime(p)) || '—'}</td>
                    <td>
                      <div className="admin-table__actions">
                        <Link to={`/admin/blog/${p.id}`} className="admin-action-btn" title="Edit">
                          <Pencil size={14} strokeWidth={2} />
                        </Link>
                        {p.slug && (
                          <a
                            href={`/blog/${p.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="admin-action-btn"
                            title={p.status === 'published' ? 'View on website' : 'Preview draft'}
                          >
                            <Eye size={14} strokeWidth={2} />
                          </a>
                        )}
                        <button
                          type="button"
                          className="admin-action-btn admin-action-btn--delete"
                          onClick={() => handleDelete(p)}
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
    </div>
  );
}
