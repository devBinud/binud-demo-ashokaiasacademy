import { useState } from 'react';
import { Link } from 'react-router-dom';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { WHATSAPP_NUMBER } from '../../config';

const INTERESTS = ['UPSC', 'APSC', 'Both UPSC & APSC', 'Other exams'];

const examIn = (category = '') => (/apsc/i.test(category) ? 'APSC' : /upsc/i.test(category) ? 'UPSC' : '');
const interestFor = (category) => examIn(category) || INTERESTS[0];

/**
 * Lead box on a blog post. Leads are saved to `enquiries`,
 * so they appear in Admin → Enquiries like every other form.
 */
export default function BlogLeadCard({ post }) {
  const [form, setForm] = useState({ name: '', phone: '', interest: interestFor(post.category) });
  const [errors, setErrors] = useState({});
  const [state, setState] = useState('idle'); // idle | sending | done | failed

  const waText = encodeURIComponent(
    `Hi Ashoka IAS Academy, I read "${post.title}" on your website and would like guidance on ${form.interest} preparation.`
  );

  const change = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: name === 'phone' ? value.replace(/\D/g, '').slice(0, 10) : value }));
    setErrors((er) => ({ ...er, [name]: '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = 'Enter your name.';
    if (!/^[6-9]\d{9}$/.test(form.phone)) next.phone = 'Enter a valid 10-digit mobile number.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setState('sending');
    try {
      await addDoc(collection(db, 'enquiries'), {
        name: form.name.trim(),
        phone: '+91' + form.phone,
        email: 'N/A',
        course: `${form.interest} guidance (Blog)`,
        message: `Requested a call back from the blog post "${post.title}" (/blog/${post.slug}).`,
        status: 'new',
        createdAt: serverTimestamp(),
        source: 'blog',
        interest: form.interest,
        postTitle: post.title,
        postSlug: post.slug,
      });
      setState('done');
    } catch (err) {
      console.error('Could not save blog lead:', err);
      setState('failed');
    }
  };

  return (
    <div className="post-lead">
      <h3 className="post-lead__title">Need guidance for {examIn(post.category) || 'your exam'}?</h3>
      <p className="post-lead__text">Get a free call back from our counsellors about the right batch and strategy for you.</p>

      {state === 'done' ? (
        <p className="post-lead__ok">Thank you! Our team will call you shortly.</p>
      ) : (
        <form className="post-lead__form" onSubmit={submit} noValidate>
          <label className="post-lead__field">
            <span>Your name</span>
            <input name="name" value={form.name} onChange={change} placeholder="Full name" autoComplete="name" />
            {errors.name && <em>{errors.name}</em>}
          </label>

          <label className="post-lead__field">
            <span>Mobile number</span>
            <div className="post-lead__phone">
              <b>+91</b>
              <input
                name="phone"
                value={form.phone}
                onChange={change}
                placeholder="10-digit mobile"
                inputMode="numeric"
                autoComplete="tel-national"
              />
            </div>
            {errors.phone && <em>{errors.phone}</em>}
          </label>

          <label className="post-lead__field">
            <span>Preparing for</span>
            <select name="interest" value={form.interest} onChange={change}>
              {INTERESTS.map((i) => <option key={i}>{i}</option>)}
            </select>
          </label>

          <button type="submit" className="post-btn post-btn--navy" disabled={state === 'sending'}>
            {state === 'sending' ? 'Sending…' : 'Request a Call Back'}
          </button>
          {state === 'failed' && <em className="post-lead__fail">Something went wrong. Please call or WhatsApp us instead.</em>}
        </form>
      )}

      <div className="post-lead__or"><span>or reach us directly</span></div>

      <div className="post-lead__direct">
        <a
          className="post-btn post-btn--wa"
          href={`https://wa.me/${WHATSAPP_NUMBER}?text=${waText}`}
          target="_blank"
          rel="noreferrer"
        >
          <i className="fa-brands fa-whatsapp" aria-hidden="true" /> WhatsApp Us
        </a>
        <Link to="/contact" className="post-btn post-btn--outline">Contact Us</Link>
      </div>
    </div>
  );
}
