import { useEffect, useState } from 'react';
import SEO from '../../components/common/SEO';
import PageHeader from '../../components/common/PageHeader';
import Loader from '../../components/ui/Loader';
import { useAuth } from '../../context/AuthContext';
import { BLOG_LIVE } from '../../config';
import { getPublishedPosts } from '../../services/blog';
import BlogCard from './BlogCard';
import './Blog.css';

function UnderConstruction() {
  return (
    <section className="blog-soon">
      <p className="blog-soon__line">This page is under construction.</p>
    </section>
  );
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


  const renderBody = () => {
    if (!BLOG_LIVE && user === undefined) return <Loader text="Loading..." />;
    if (!canView) return <UnderConstruction />;

    return (
      <section className="blog">
        <div className="container">
          {!BLOG_LIVE && <AdminPreviewNote />}

          {posts === null ? (
            <Loader text="Loading articles..." />
          ) : failed ? (
            <p className="blog__empty">Articles could not be loaded right now. Please try again later.</p>
          ) : posts.length === 0 ? (
            <p className="blog__empty">New articles are coming soon. Check back shortly.</p>
          ) : (
            <div className="blog__grid">
              {posts.map((post) => <BlogCard key={post.id} post={post} />)}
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
      <PageHeader title="Blog" />
      {renderBody()}
    </>
  );
}
