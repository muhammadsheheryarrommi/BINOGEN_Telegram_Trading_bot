import React from 'react';
import styles from './SessionMessage.module.css';

const MESSAGE_STYLE = {
  analysis: { icon: '\u{1F50D}', color: '#60a5fa' },
  executed: { icon: '\u{1F4B9}', color: '#34d399' },
  win: { icon: '\u{1F3C6}', color: '#34d399' },
  loss: { icon: '\u{1F4C9}', color: '#f87171' },
  completed: { icon: '\u{2705}', color: '#a78bfa' },
};

const SessionMessage = ({ type = 'analysis', label, detail, time }) => {
  const config = MESSAGE_STYLE[type] || MESSAGE_STYLE.analysis;

  return (
    <div className={styles.message}>
      <span className={styles.icon} aria-hidden>
        {config.icon}
      </span>
      <div className={styles.content}>
        <span className={styles.label} style={{ color: config.color }}>
          {label}
        </span>
        {detail ? <span className={styles.detail}>{detail}</span> : null}
      </div>
      {time ? <span className={styles.time}>{time}</span> : null}
    </div>
  );
};

export default SessionMessage;
