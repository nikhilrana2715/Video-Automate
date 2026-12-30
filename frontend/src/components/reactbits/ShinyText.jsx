/**
 * React Bits — ShinyText
 */
export default function ShinyText({ text, className = '', speed = 4 }) {
  return (
    <span
      className={`inline-block bg-clip-text text-transparent animate-shiny-text ${className}`}
      style={{
        backgroundImage:
          'linear-gradient(120deg, rgba(245, 239, 230, 0.72) 40%, rgba(251, 191, 36, 1) 50%, rgba(245, 239, 230, 0.72) 60%)',
        backgroundSize: '200% 100%',
        animationDuration: `${speed}s`,
      }}
    >
      {text}
    </span>
  );
}
