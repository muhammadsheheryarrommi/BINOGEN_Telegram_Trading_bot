import React, { memo } from 'react';
import Card from '../Card';
import { t } from '../../i18n';
import styles from './DemoCalibrationCard.module.css';

const DemoCalibrationCard = memo(function DemoCalibrationCard({ onSwitchReal, onDismiss }) {
  return (
    <Card className={styles.card}>
      <div className={styles.icon} aria-hidden>
        ✓
      </div>
      <h3 className={styles.title}>{t('demoCalibrationTitle')}</h3>
      <p className={styles.body}>{t('demoCalibrationBody')}</p>
      <div className={styles.actions}>
        {onSwitchReal && (
          <button type="button" className={styles.primaryBtn} onClick={onSwitchReal}>
            {t('switchToReal')}
          </button>
        )}
        <button type="button" className={styles.secondaryBtn} onClick={onDismiss}>
          {t('demoCalibrationDismiss')}
        </button>
      </div>
    </Card>
  );
});

export default DemoCalibrationCard;
