export default function PlatformIcon({ id, size = 38 }) {
  const boxStyle = { width: size, height: size };

  if (id === 'youtube') {
    return (
      <div style={boxStyle} className="rounded-xl bg-[#ff0000] flex items-center justify-center shrink-0 shadow-sm">
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-white">
          <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.3 31.3 0 0 0 0 12a31.3 31.3 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
        </svg>
      </div>
    );
  }

  if (id === 'facebook') {
    return (
      <div style={boxStyle} className="rounded-xl bg-[#1877f2] flex items-center justify-center shrink-0 shadow-sm">
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-white">
          <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5h1.6V5c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V11H8v3h2.3v8h3.2z" />
        </svg>
      </div>
    );
  }

  if (id === 'instagram') {
    return (
      <div
        style={{
          ...boxStyle,
          background: 'linear-gradient(135deg, #f58529 0%, #dd2a7b 50%, #8134af 100%)',
        }}
        className="rounded-xl flex items-center justify-center shrink-0 shadow-sm"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5 stroke-white fill-none" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" className="fill-white stroke-none" />
        </svg>
      </div>
    );
  }

  if (id === 'threads') {
    return (
      <div style={boxStyle} className="rounded-xl bg-[#111111] border border-white/10 flex items-center justify-center shrink-0 shadow-sm text-white font-bold text-lg">
        @
      </div>
    );
  }

  if (id === 'x') {
    return (
      <div style={boxStyle} className="rounded-xl bg-[#0b0b0b] border border-white/10 flex items-center justify-center shrink-0 shadow-sm">
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      </div>
    );
  }

  // WhatsApp
  return (
    <div style={boxStyle} className="rounded-xl bg-[#25D366] flex items-center justify-center shrink-0 shadow-sm">
      <svg viewBox="0 0 24 24" className="w-5 h-5 fill-white">
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.6 14.2c-.2.6-1.4 1.2-1.9 1.3-.5.1-1.1.1-1.8-.1-.4-.1-1-.3-1.7-.6-3-1.3-5-4.3-5.1-4.5-.1-.2-1.2-1.6-1.2-3s.8-2.1 1-2.4c.3-.3.6-.4.8-.4h.6c.2 0 .4 0 .6.5.2.5.8 1.9.8 2 .1.2.1.3 0 .5-.1.2-.2.3-.3.5-.2.2-.3.4-.5.5-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.2.5.1.7-.1.2-.2.8-.9 1-1.2.2-.3.4-.2.7-.1.3.1 1.8.8 2.1 1 .3.2.5.2.6.4.1.2.1.8-.1 1.4z" />
      </svg>
    </div>
  );
}
