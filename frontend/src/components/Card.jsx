import React from 'react';
import styles from './Card.module.css';

const Card = ({ children, className = '', flush = false }) => (
  <div className={[styles.card, flush && styles.flush, className].filter(Boolean).join(' ')}>{children}</div>
);

export default Card;
