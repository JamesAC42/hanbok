import { FREE_WEEKLY } from '@/lib/freePlan';
import styles from '@/styles/components/sentenceanalyzer/analysis.module.scss';

// Over the sign-up ask when a signed-out page try went past the free tries
// (lib/pastLimit): the breakdown came first, the wall comes next time.
export default function PastLimitNote() {
    return (
        <p className={styles.pastLimit}>
            <b>This one was on us.</b> You have used this week&apos;s free tries. A free account
            gets {FREE_WEEKLY} breakdowns a week and keeps every one.
        </p>
    );
}
