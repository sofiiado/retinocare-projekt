import { useId } from 'react'

export default function LumiMascot({ size = 56, mood = 'happy', className = '', title }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className={`rc-lumi ${className}`} width={size} height={size} viewBox="0 0 120 130"
      role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <defs>
        <radialGradient id={`lumi-body-${id}`} cx="38%" cy="35%" r="75%">
          <stop offset="0" stopColor="#FFF1E0" />
          <stop offset="0.5" stopColor="#FFD08F" />
          <stop offset="1" stopColor="#F7A94E" />
        </radialGradient>
        <radialGradient id={`lumi-glow-${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.9" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="124" rx="30" ry="4" fill="#2E2238" opacity="0.12" />
      <path d="M60 6 C78 34 104 56 104 84 A44 44 0 0 1 16 84 C16 56 42 34 60 6Z" fill={`url(#lumi-body-${id})`} />
      <ellipse cx="44" cy="58" rx="9" ry="13" fill={`url(#lumi-glow-${id})`} transform="rotate(-25 44 58)" />
      {mood === 'wink' ? (
        <>
          <ellipse cx="46" cy="82" rx="5" ry="6.5" fill="#2E2238" />
          <path d="M68 82 q6 -5 12 0" stroke="#2E2238" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="46" cy="82" rx="5" ry="6.5" fill="#2E2238" />
          <ellipse cx="74" cy="82" rx="5" ry="6.5" fill="#2E2238" />
          <circle cx="47.8" cy="79.6" r="1.8" fill="#fff" />
          <circle cx="75.8" cy="79.6" r="1.8" fill="#fff" />
        </>
      )}
      <ellipse cx="36" cy="94" rx="6" ry="3.6" fill="#FF6E7F" opacity="0.45" />
      <ellipse cx="84" cy="94" rx="6" ry="3.6" fill="#FF6E7F" opacity="0.45" />
      {mood === 'calm'
        ? <path d="M54 96 q6 3 12 0" stroke="#2E2238" strokeWidth="3" fill="none" strokeLinecap="round" />
        : <path d="M52 94 q8 8 16 0" stroke="#2E2238" strokeWidth="3.2" fill="none" strokeLinecap="round" />}
    </svg>
  )
}
