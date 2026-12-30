import { motion } from 'framer-motion';

/**
 * React Bits — AnimatedContent
 */
export default function AnimatedContent({ children, delay = 0, y = 14, className = '' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
