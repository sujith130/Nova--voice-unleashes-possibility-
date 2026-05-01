import { motion } from 'framer-motion';

interface VoiceOrbProps {
  listening: boolean;
  speaking: boolean;
  loading: boolean;
}

export default function VoiceOrb({ listening, speaking, loading }: VoiceOrbProps) {
  const active = listening || speaking || loading;
  return (
    <motion.div
      className={`voice-orb ${active ? 'active' : ''}`}
      animate={{
        scale: active ? [1, 1.08, 1] : 1,
        boxShadow: active
          ? ['0 0 0px rgba(76,175,80,0.3)', '0 0 30px rgba(76,175,80,0.6)', '0 0 0px rgba(76,175,80,0.3)']
          : '0 0 0px rgba(76,175,80,0.2)'
      }}
      transition={{ repeat: active ? Infinity : 0, duration: loading ? 0.9 : 1.5 }}
    />
  );
}
