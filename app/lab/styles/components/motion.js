// The idle motion for every option in the style study. Only transform and opacity move.

export const STUDY_CSS = `
@keyframes lab-bounce {
  0%, 100% { transform: translateY(0) scale(1.03, 0.97) }
  50% { transform: translateY(-3px) scale(0.98, 1.02) }
}
@keyframes lab-breathe {
  0%, 100% { transform: scale(1, 1) }
  50% { transform: scale(1.025, 0.97) }
}
@keyframes lab-sway {
  0%, 100% { transform: rotate(-1.5deg) }
  50% { transform: rotate(1.5deg) }
}
@keyframes lab-wiggle {
  0%, 70%, 100% { transform: rotate(0deg) }
  76% { transform: rotate(-4deg) }
  84% { transform: rotate(4deg) }
  92% { transform: rotate(-2deg) }
}
@keyframes lab-shiver {
  0%, 100% { transform: translateX(-0.4px) }
  50% { transform: translateX(0.4px) }
}
@keyframes lab-blink {
  0%, 94%, 100% { transform: scaleY(1) }
  97% { transform: scaleY(0.1) }
}
@keyframes lab-drift {
  0% { transform: translate(-2px, 3px); opacity: 0 }
  30% { opacity: 1 }
  100% { transform: translate(3px, -5px); opacity: 0 }
}
@keyframes lab-fall {
  0% { transform: translateY(-2px); opacity: 0 }
  20% { opacity: 1 }
  100% { transform: translateY(6px); opacity: 0 }
}
@keyframes lab-float {
  0%, 100% { transform: translateY(0) }
  50% { transform: translateY(-2px) }
}
@keyframes lab-shadow {
  0%, 100% { transform: scale(1) }
  50% { transform: scale(0.9) }
}
@keyframes lab-step {
  0%, 49.9% { transform: translateY(0) }
  50%, 100% { transform: translateY(1px) }
}
@keyframes lab-step-blink {
  0%, 91.9%, 100% { opacity: 0 }
  92%, 96% { opacity: 1 }
}
@keyframes lab-step-eyes {
  0%, 91.9%, 100% { opacity: 1 }
  92%, 96% { opacity: 0 }
}
.lab-bob, .lab-shadow, .lab-blink, .lab-tear, .lab-drool, .lab-zzz, .lab-thought {
  transform-box: fill-box;
}
.lab-bob { transform-origin: 50% 100%; animation: lab-breathe 2.6s ease-in-out infinite }
.lab-shadow { transform-origin: center; animation: lab-shadow 2.6s ease-in-out infinite }
.lab-happy .lab-bob { animation: lab-bounce 0.9s ease-in-out infinite }
.lab-happy .lab-shadow { animation-duration: 0.9s }
.lab-sad .lab-bob { transform-origin: 50% 100%; animation: lab-sway 3.4s ease-in-out infinite }
.lab-asleep .lab-bob { animation: lab-breathe 3.8s ease-in-out infinite }
.lab-hungry .lab-bob { animation: lab-wiggle 2.2s ease-in-out infinite }
.lab-sick .lab-bob { animation: lab-shiver 0.18s linear infinite }
.lab-blink { transform-origin: center; animation: lab-blink 4.2s linear infinite }
.lab-tear, .lab-drool { animation: lab-fall 2s ease-in infinite }
.lab-zzz { animation: lab-drift 2.8s ease-out infinite }
.lab-thought { animation: lab-float 2s ease-in-out infinite }
.lab-pixel .lab-upper { animation: lab-step 1s steps(1) infinite }
.lab-pixel.lab-happy .lab-upper { animation-duration: 0.5s }
.lab-pixel.lab-asleep .lab-upper { animation-duration: 2s }
.lab-pixel .lab-shut { animation: lab-step-blink 4s steps(1) infinite }
.lab-pixel .lab-open { animation: lab-step-eyes 4s steps(1) infinite }
@media (prefers-reduced-motion: reduce) {
  [class*='lab-'] { animation: none !important }
}
`
