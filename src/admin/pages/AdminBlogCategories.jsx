import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Check, X } from 'lucide-react';
import Loader from '../../components/ui/Loader';
import {
  getCategories, addCategory, renameCategory, deleteCategory, getAllPosts,
} from '../../services/blog';
import './AdminBlog.css';

const clean = (name) => name.replace(/\s+/g, ' ').trim();

export default function AdminBlogCategories() {
  const [cats, setCats] = useState([]);
  const [usage, setUsage] = useState({}); // category name → number of posts
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [editId, setEditId] = useState(null);
  const [editName, setEditName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    Promise.all([getCategories(), getAllPosts()])
      .then(([categories, posts]) => {
        setCats(categories);
        const counts = {};
        posts.forEach((p) => { if (p.category) counts[p.category] = (counts[p.category] || 0) + 1; });
        setUsage(counts);
      })
      .catch((err) => {
        console.error(err);
        setError('Could not load categories. Check your Firestore rules.');
      })
      .finally(() => setLoading(false));
  }, []);

  const exists = (name, exceptId) =>
    cats.some((c) => c.id !== exceptId && c.name.toLowerCase() === name.toLowerCase());

  const say = (msg, isError = false) => {
    setError(isError ? msg : '');
    setNotice(isError ? '' : msg);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const name = clean(newName);
    if (!name) return;
    if (exists(name)) { say(`"${name}" already exists.`, true); return; }
    setBusy(true);
    try {
      const cat = await addCategory(name);
      setCats((prev) => [...prev, cat].sort((a, b) => a.name.localeCompare(b.name)));
      setNewName('');
      say(`Category "${name}" added.`);
    } catch (err) {
      console.error(err);
      say('Could not add the category. Please try again.', true);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (c) => { setEditId(c.id); setEditName(c.name); say(''); };
  const cancelEdit = () => { setEditId(null); setEditName(''); };

  const handleRename = async (c) => {
    const name = clean(editName);
    if (!name || name === c.name) { cancelEdit(); return; }
    if (exists(name, c.id)) { say(`"${name}" already exists.`, true); return; }
    setBusy(true);
    try {
      const moved = await renameCategory(c.id, c.name, name);
      setCats((prev) => prev.map((x) => (x.id === c.id ? { ...x, name } : x)).sort((a, b) => a.name.localeCompare(b.name)));
      setUsage((prev) => {
        const next = { ...prev };
        if (next[c.name]) { next[name] = next[c.name]; delete next[c.name]; }
        return next;
      });
      cancelEdit();
      say(moved ? `Renamed to "${name}" and updated ${moved} post${moved === 1 ? '' : 's'}.` : `Renamed to "${name}".`);
    } catch (err) {
      console.error(err);
      say('Could not rename the category. Please try again.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (c) => {
    const used = usage[c.name] || 0;
    if (used) {
      say(`"${c.name}" is used by ${used} post${used === 1 ? '' : 's'}. Move those posts to another category first.`, true);
      return;
    }
    if (!window.confirm(`Delete the category "${c.name}"?`)) return;
    setBusy(true);
    try {
      await deleteCategory(c.id);
      setCats((prev) => prev.filter((x) => x.id !== c.id));
      say(`Category "${c.name}" deleted.`);
    } catch (err) {
      console.error(err);
      say('Could not delete the category. Please try again.', true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-blog-cats">
      <div className="admin-page-header">
        <div>
          <h1>Blog Categories</h1>
          <p>Add the categories you can choose from when writing a blog post</p>
        </div>
      </div>

      {error && <div className="admin-blog-editor__alert admin-blog-editor__alert--error" role="alert">{error}</div>}
      {notice && <div className="admin-blog-editor__alert admin-blog-editor__alert--ok">{notice}</div>}

      <div className="admin-card admin-blog-cats__add">
        <form onSubmit={handleAdd} className="admin-blog-cats__form">
          <div className="admin-form-field">
            <label htmlFor="cat-name">New category</label>
            <input
              id="cat-name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. UPSC, APSC, Current Affairs"
              maxLength={40}
            />
          </div>
          <button type="submit" className="admin-btn-primary" disabled={busy || !clean(newName)}>
            <Plus size={15} strokeWidth={2} /> Add Category
          </button>
        </form>
      </div>

      <div className="admin-card">
        {loading ? (
          <Loader text="Loading categories..." />
        ) : cats.length === 0 ? (
          <div className="admin-empty">No categories yet. Add your first one above.</div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Category name</th>
                  <th>Posts</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {cats.map((c, idx) => (
                  <tr key={c.id}>
                    <td className="admin-table__num">{idx + 1}</td>
                    <td>
                      {editId === c.id ? (
                        <input
                          className="admin-blog-cats__edit"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleRename(c);
                            if (e.key === 'Escape') cancelEdit();
                          }}
                          maxLength={40}
                          autoFocus
                        />
                      ) : (
                        <span className="admin-blog__title">{c.name}</span>
                      )}
                    </td>
                    <td>{usage[c.name] || 0}</td>
                    <td>
                      <div className="admin-table__actions">
                        {editId === c.id ? (
                          <>
                            <button type="button" className="admin-action-btn" onClick={() => handleRename(c)} disabled={busy} title="Save">
                              <Check size={14} strokeWidth={2} />
                            </button>
                            <button type="button" className="admin-action-btn" onClick={cancelEdit} title="Cancel">
                              <X size={14} strokeWidth={2} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" className="admin-action-btn" onClick={() => startEdit(c)} disabled={busy} title="Rename">
                              <Pencil size={14} strokeWidth={2} />
                            </button>
                            <button type="button" className="admin-action-btn admin-action-btn--delete" onClick={() => handleDelete(c)} disabled={busy} title="Delete">
                              <Trash2 size={14} strokeWidth={2} />
                            </button>
                          </>
                        )}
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
