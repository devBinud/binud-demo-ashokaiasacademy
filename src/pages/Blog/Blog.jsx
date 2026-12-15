import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import PageHeader from '../../components/common/PageHeader';
import Loader from '../../components/ui/Loader';
import { useAuth } from '../../context/AuthContext';
import { BLOG_LIVE } from '../../config';
import { getPublishedPosts } from '../../services/blog';
import BlogCard from './BlogCard';
import logo from '../../assets/images/logo.png';
import './Blog.css';

function UnderConstruction() {
  return (
    <section className="blog-soon">
      <p className="blog-soon__line">This page is under construction.</p>
    </section>
  );
}

/** Banner shared by the blog list and every blog post */
export function BlogBanner() {
  return <PageHeader title="Ashoka IAS Academy Blog" highlight="Blog" logo={logo} className="page-banner--blog" />;
}

export function AdminPreviewNote() {
  return (
    <div className="blog-preview-note">
      Admin preview: the blog is not live yet. Visitors still see "This page is under construction."
    </div>
  );
}

export default function Blog() {
  const { user, isAdmin } = useAuth();
  const canView = BLOG_LIVE || isAdmin;

  const [searchParams] = useSearchParams();
  const category = searchParams.get('category') || '';

  const [posts, setPosts] = useState(null); // null = loading
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!canView) return;
    getPublishedPosts()
      .then(setPosts)
      .catch((err) => {
        console.error('Could not load blog posts:', err);
        setFailed(true);
        setPosts([]);
      });
  }, [canView]);


  const shown = posts && category ? posts.filter((p) => p.category === category) : posts;

  const renderBody = () => {
    if (!BLOG_LIVE && user === undefined) return <Loader text="Loading..." />;
    if (!canView) return <UnderConstruction />;

    return (
      <section className="blog">
        <div className="container">
          {!BLOG_LIVE && <AdminPreviewNote />}

          {category && posts !== null && (
            <div className="blog__filter">
              <span>
                Showing <strong>{shown.length}</strong> {shown.length === 1 ? 'article' : 'articles'} in <strong>{category}</strong>
              </span>
              <Link to="/blog">Show all articles</Link>
            </div>
          )}

          {posts === null ? (
            <Loader text="Loading articles..." />
          ) : failed ? (
            <p className="blog__empty">Articles could not be loaded right now. Please try again later.</p>
          ) : shown.length === 0 ? (
            <p className="blog__empty">
              {category ? 'No articles in this category yet.' : 'New articles are coming soon. Check back shortly.'}
            </p>
          ) : (
            <div className="blog__grid">
              {shown.map((post) => <BlogCard key={post.id} post={post} />)}
            </div>
          )}
        </div>
      </section>
    );
  };

  return (
    <>
      <SEO
        title="Blog"
        description="UPSC & APSC preparation tips, strategy and current affairs guidance from Ashoka IAS Academy."
      />
      <BlogBanner />
      {renderBody()}
    </>
  );
}
