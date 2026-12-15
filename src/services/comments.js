import {
  collection, query, where, getDocs, doc, updateDoc,
  serverTimestamp, writeBatch, deleteField,
} from 'firebase/firestore';
import { db } from '../firebase/config';

/*
 * Blog comments
 *  blog_comments/{id}         public part: name, comment, status, reply …
 *                             (visitors can read only status == "approved")
 *  blog_comment_emails/{id}   the commenter's email — admin-only, never published
 *
 * New comments are "pending" until an admin approves them.
 */
const COL = 'blog_comments';
const EMAIL_COL = 'blog_comment_emails';

const toMillis = (ts) => (ts?.toMillis ? ts.toMillis() : ts?.seconds ? ts.seconds * 1000 : 0);
const fromDoc = (d) => ({ id: d.id, ...d.data() });

export const LIMITS = { name: 80, email: 120, comment: 2000 };

/* ── Public ── */
export async function getApprovedComments(postId) {
  const snap = await getDocs(
    query(collection(db, COL), where('postId', '==', postId), where('status', '==', 'approved'))
  );
  return snap.docs.map(fromDoc).sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
}

export async function addComment(post, { name, email, comment }) {
  const ref = doc(collection(db, COL));
  const batch = writeBatch(db);
  batch.set(ref, {
    postId: post.id,
    postSlug: post.slug,
    postTitle: post.title,
    name: name.trim().slice(0, LIMITS.name),
    comment: comment.trim().slice(0, LIMITS.comment),
    status: 'pending',
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, EMAIL_COL, ref.id), {
    email: email.trim().toLowerCase().slice(0, LIMITS.email),
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

/* ── Admin ── */
export async function getAllComments() {
  const [snap, emails] = await Promise.all([
    getDocs(collection(db, COL)),
    getDocs(collection(db, EMAIL_COL)),
  ]);
  const emailById = Object.fromEntries(emails.docs.map((d) => [d.id, d.data().email]));
  return snap.docs
    .map((d) => ({ ...fromDoc(d), email: emailById[d.id] || '' }))
    .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
}

export const setCommentStatus = (id, status) => updateDoc(doc(db, COL, id), { status });

export const saveReply = (id, reply) =>
  updateDoc(
    doc(db, COL, id),
    reply.trim()
      ? { reply: reply.trim(), repliedAt: serverTimestamp() }
      : { reply: deleteField(), repliedAt: deleteField() }
  );

export async function deleteComment(id) {
  const batch = writeBatch(db);
  batch.delete(doc(db, COL, id));
  batch.delete(doc(db, EMAIL_COL, id));
  await batch.commit();
}

/** Removes every comment of a post (used when the post is deleted). */
export async function deleteCommentsForPost(postId) {
  const snap = await getDocs(query(collection(db, COL), where('postId', '==', postId)));
  await Promise.all(snap.docs.map((d) => deleteComment(d.id)));
}

export const commentTime = (c) => toMillis(c.createdAt);
