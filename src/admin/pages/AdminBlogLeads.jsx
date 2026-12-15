import { useEffect, useState } from 'react';
import { collection, getDocs, query, where, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { MessageCircle, Phone, Trash2, ExternalLink } from 'lucide-react';
import Loader from '../../components/ui/Loader';
import './AdminDPP.css';
import './AdminEnquiries.css';

const STATUS_OPTIONS = ['new', 'contacted', 'enrolled', 'closed'];

// Older leads only stored the post title inside the message text
const titleFromMessage = (msg = '') => (msg.match(/blog post "(.+?)"/) || [])[1] || '';
const slugFromMessage = (msg = '') => (msg.match(/\(\/blog\/([^)]+)\)/) || [])[1] || '';

/**
 * Call-back requests from the lead box on blog posts.
 * They live in `enquiries` with source "blog", so they also still show in Enquiries.
 */
export default function AdminBlogLeads() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    (async () => {
      try {
        const snap = await getDocs(query(collection(db, 'enquiries'), where('source', '==', 'blog')));
        const data = snap.docs.map((d) => {
          const item = d.data();
          return {
            id: d.id,
            name: item.name || '—',
            phone: item.phone || '—',
            interest: item.interest || (item.course || '').replace(/ guidance \(Blog\)$/, '') || '—',
            postTitle: item.postTitle || titleFromMessage(item.message) || '—',
            postSlug: item.postSlug || slugFromMessage(item.message),
            status: item.status || 'new',
            createdAt: item.createdAt,
          };
        });
        data.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setLeads(data);
      } catch (err) {
        console.error('Error fetching blog leads:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const updateStatus = async (id, status) => {
    try {
      await updateDoc(doc(db, 'enquiries', id), { status });
      setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
    } catch (err) {
      console.error('Error updating status:', err);
      alert('Failed to update status.');
    }
  };

  const handleDelete = async (lead) => {
    if (!window.confirm(`Delete the lead from ${lead.name}?`)) return;
    try {
      await deleteDoc(doc(db, 'enquiries', lead.id));
      setLeads((prev) => prev.filter((l) => l.id !== lead.id));
    } catch (err) {
      console.error('Error deleting lead:', err);
      alert('Failed to delete lead.');
    }
  };

  const q = search.toLowerCase().trim();
  const filtered = leads.filter((l) => {
    const matchStatus = filter === 'all' || l.status === filter;
    const matchSearch =
      !q ||
      l.name.toLowerCase().includes(q) ||
      l.phone.includes(q) ||
      l.interest.toLowerCase().includes(q) ||
      l.postTitle.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  return (
    <div className="admin-dpp-page">
      <div className="admin-page-header">
        <div>
          <h1>Blog Leads</h1>
          <p>Readers who requested a call back from a blog post</p>
        </div>
      </div>

      <div className="admin-filters">
        <input
          type="text"
          className="admin-search"
          placeholder="Search by name, phone, exam or post..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="admin-search" style={{ maxWidth: 180 }} value={filter} onChange={(e) => setFilter(e.target.value)}>
          {['all', ...STATUS_OPTIONS].map((s) => (
            <option key={s} value={s}>{s === 'all' ? 'All statuses' : s.charAt(0).toUpperCase() + s.slice(1)}</option>
          ))}
        </select>
      </div>

      <div className="admin-card">
        {loading ? (
          <Loader text="Loading blog leads..." />
        ) : filtered.length === 0 ? (
          <div className="admin-empty">No blog leads yet.</div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Date</th>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Preparing For</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((lead, idx) => (
                  <tr key={lead.id}>
                    <td className="admin-table__num">{idx + 1}</td>
                    <td className="timestamp-cell">
                      {lead.createdAt?.seconds
                        ? new Date(lead.createdAt.seconds * 1000).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{lead.name}</td>
                    <td>
                      <a href={`tel:${lead.phone}`} className="admin-link">{lead.phone}</a>
                    </td>
                    <td>{lead.interest}</td>
                    <td>
                      <select
                        className={`admin-status-select admin-status-select--${lead.status}`}
                        value={lead.status}
                        onChange={(e) => updateStatus(lead.id, e.target.value)}
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <div className="admin-table__actions">
                        {lead.postSlug && (
                          <a
                            href={`/blog/${lead.postSlug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="admin-action-btn"
                            title={`Open blog post: ${lead.postTitle}`}
                          >
                            <ExternalLink size={14} strokeWidth={2} />
                          </a>
                        )}
                        <a
                          href={`https://wa.me/${lead.phone.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="admin-action-btn admin-action-btn--wa"
                          title="WhatsApp"
                        >
                          <MessageCircle size={14} strokeWidth={2} />
                        </a>
                        <a href={`tel:${lead.phone}`} className="admin-action-btn" title="Call">
                          <Phone size={14} strokeWidth={2} />
                        </a>
                        <button
                          className="admin-action-btn admin-action-btn--delete"
                          onClick={() => handleDelete(lead)}
                          title="Delete Lead"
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
