import { motion } from 'framer-motion'

const MotionButton = motion.button

export function CircusButton({ children, variant = 'primary', className = '', ...props }) {
  const base =
    'w-full min-h-14 px-5 rounded-2xl font-bold text-lg tracking-wide shadow-lg border-2 transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-circus-yellow/40 disabled:opacity-40 disabled:pointer-events-none'
  const variants = {
    primary:
      'bg-circus-red text-white border-circus-yellow hover:brightness-110 active:scale-[0.98]',
    secondary:
      'bg-circus-blue text-white border-circus-cyan hover:brightness-110 active:scale-[0.98]',
    ghost:
      'bg-circus-panel text-circus-yellow border-circus-magenta/60 hover:bg-circus-magenta/20',
  }

  return (
    <MotionButton
      type="button"
      whileTap={{ scale: 0.97 }}
      whileHover={{ scale: 1.02 }}
      transition={{ type: 'spring', stiffness: 400, damping: 18 }}
      className={`${base} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </MotionButton>
  )
}
