import SEO from '../../components/common/SEO';
import './NotFound.css';

export default function NotFound() {
  return (
    <>
      <SEO
        title="Page Not Found"
        description="The requested page could not be found. Return to the Ashoka IAS Academy homepage to explore our UPSC and APSC courses."
      />
      <section className="notfound">
        <p className="notfound__line">This page is under construction.</p>
      </section>
    </>
  );
}
