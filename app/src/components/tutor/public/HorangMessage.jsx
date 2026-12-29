import Tiger from '@/components/Tiger';
import styles from '@/styles/pages/tutorlanding.module.scss';

// One message from Horang on the signed-out /tutor page. His face sits at the
// top, so it shows as soon as the message starts. On phones it goes on its own
// line and the words use the full width of the chat, without a bubble.
export default function HorangMessage({ pose = 'happy', answer = false, children }) {
    return (
        <div className={`${styles.msgRow} ${styles.msgHo}`}>
            <span className={styles.msgWho}>
                <Tiger pose={pose} size={34} label="" className={styles.msgAvatar} />
                <span className={styles.msgName}>Horang</span>
            </span>
            <div className={`${styles.bubble} ${styles.bubbleHo} ${answer ? styles.answer : ''}`}>
                {children}
            </div>
        </div>
    );
}
