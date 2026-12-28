import styles from '@/styles/components/contentpage.module.scss';
import HeaderNav from '@/components/HeaderNav';

// `sale`: optional signed-out Lifetime offer fetched on the server, so the
// sale strip is part of the HTML above the header (see HeaderNav).
function ContentPage({ children, sale }) {
    return (
        <div className={styles.contentPage}>
            <HeaderNav sale={sale} />
            {children}
        </div>
    )
}

export default ContentPage;
