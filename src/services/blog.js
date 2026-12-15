import {
  collection, query, where, limit, getDocs, getDoc, doc,
  addDoc, updateDoc, deleteDoc, setDoc, serverTimestamp, writeBatch, increment,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { deleteCommentsForPost } from './comments';

const COL = 'blogs';
const CAT_COL = 'blog_categories';
const VIEWS_COL = 'blog_views'; // blog_views/{postId} = { count, lastViewedAt }
export const DEFAULT_AUTHOR = 'Ashoka IAS Academy';

/* ── Helpers ── */
export const slugify = (text = '') =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '');

const wordCount = (text = '') => text.trim().split(/\s+/).filter(Boolean).length;

/** Estimated reading time in minutes (about 200 words a minute). */
export function estimateReadTime(post) {
  let words = wordCount(post.excerpt);
  (post.content || []).forEach((b) => {
    if (b.type === 'ul') b.items?.forEach((i) => { words += wordCount(i); });
    else if (b.type !== 'cta') words += wordCount(b.text || b.caption || '');
  });
  (post.faqs || []).forEach((f) => { words += wordCount(f.q) + wordCount(f.a); });
  return Math.max(1, Math.round(words / 200));
}

const toMillis = (ts) => (ts?.toMillis ? ts.toMillis() : ts?.seconds ? ts.seconds * 1000 : 0);
export const postTime = (p) => toMillis(p.publishedAt) || toMillis(p.updatedAt) || toMillis(p.createdAt);
const byNewest = (a, b) => postTime(b) - postTime(a);

export const formatDate = (msOrTs) => {
  const ms = typeof msOrTs === 'number' ? msOrTs : toMillis(msOrTs);
  return ms
    ? new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';
};

const fromDoc = (d) => ({ id: d.id, ...d.data() });

/* ── Public ── */
export async function getPublishedPosts() {
  const snap = await getDocs(query(collection(db, COL), where('status', '==', 'published')));
  return snap.docs.map(fromDoc).sort(byNewest);
}

/** includeDrafts is only for a signed-in admin previewing a draft. */
export async function getPostBySlug(slug, { includeDrafts = false } = {}) {
  const filters = [where('slug', '==', slug)];
  if (!includeDrafts) filters.push(where('status', '==', 'published'));
  const snap = await getDocs(query(collection(db, COL), ...filters, limit(1)));
  return snap.empty ? null : fromDoc(snap.docs[0]);
}

/* ── Admin ── */
export async function getAllPosts() {
  const snap = await getDocs(collection(db, COL));
  return snap.docs.map(fromDoc).sort(byNewest);
}

export async function getPostById(id) {
  const d = await getDoc(doc(db, COL, id));
  return d.exists() ? fromDoc(d) : null;
}

export async function isSlugTaken(slug, exceptId) {
  const snap = await getDocs(query(collection(db, COL), where('slug', '==', slug)));
  return snap.docs.some((d) => d.id !== exceptId);
}

/** Creates (id = null) or updates a post. Returns the post id. */
export async function savePost(id, data, { firstPublish = false } = {}) {
  const payload = {
    ...data,
    updatedAt: serverTimestamp(),
    ...(firstPublish ? { publishedAt: serverTimestamp() } : {}),
  };
  if (id) {
    await updateDoc(doc(db, COL, id), payload);
    return id;
  }
  const ref = await addDoc(collection(db, COL), { ...payload, createdAt: serverTimestamp() });
  return ref.id;
}

export async function deletePost(id) {
  await deleteDoc(doc(db, COL, id));
  await deleteDoc(doc(db, VIEWS_COL, id)).catch(() => {});
  await deleteCommentsForPost(id).catch(() => {});
}

/* ── View counter ──
   One view per browser per post every 24 hours, so refreshes don't inflate it. */
const VIEW_WINDOW_MS = 24 * 60 * 60 * 1000;

const viewsInFlight = new Set();

export async function recordView(postId) {
  const key = `blog_viewed_${postId}`;
  if (viewsInFlight.has(postId)) return;
  try {
    const last = Number(localStorage.getItem(key) || 0);
    if (Date.now() - last < VIEW_WINDOW_MS) return;
  } catch {
    /* storage blocked (private mode) — still count */
  }
  viewsInFlight.add(postId);
  try {
    await setDoc(
      doc(db, VIEWS_COL, postId),
      { count: increment(1), lastViewedAt: serverTimestamp() },
      { merge: true }
    );
    // Mark as counted only after the view was really saved
    try { localStorage.setItem(key, String(Date.now())); } catch { /* storage blocked */ }
  } catch (err) {
    console.warn('Could not record blog view:', err);
  } finally {
    viewsInFlight.delete(postId);
  }
}

/** Admin: { [postId]: viewCount } */
export async function getViewCounts() {
  const snap = await getDocs(collection(db, VIEWS_COL));
  return Object.fromEntries(snap.docs.map((d) => [d.id, d.data().count || 0]));
}

/* ── Category master (admin) ──
   Posts store the category NAME, so renaming a category also updates its posts. */
const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

export async function getCategories() {
  const snap = await getDocs(collection(db, CAT_COL));
  return snap.docs.map(fromDoc).sort(byName);
}

export async function addCategory(name) {
  const ref = await addDoc(collection(db, CAT_COL), { name, createdAt: serverTimestamp() });
  return { id: ref.id, name };
}

export async function renameCategory(id, oldName, newName) {
  const posts = await getDocs(query(collection(db, COL), where('category', '==', oldName)));
  const batch = writeBatch(db);
  batch.update(doc(db, CAT_COL, id), { name: newName, updatedAt: serverTimestamp() });
  posts.docs.forEach((d) => batch.update(d.ref, { category: newName }));
  await batch.commit();
  return posts.size;
}

export const deleteCategory = (id) => deleteDoc(doc(db, CAT_COL, id));
