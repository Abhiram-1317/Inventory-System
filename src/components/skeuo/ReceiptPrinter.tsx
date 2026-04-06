import { AnimatePresence, motion } from 'framer-motion'

interface ReceiptPrinterProps {
  visible: boolean
  lines: string[]
}

export function ReceiptPrinter({ visible, lines }: ReceiptPrinterProps) {
  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -20, opacity: 0 }}
          className="w-full rounded-b-xl border-x border-b border-white/60 bg-receipt px-4 pb-4 pt-2 font-receipt text-xs leading-5 text-slate-800 shadow-paper-3"
        >
          <div className="mb-2 border-b border-dashed border-slate-300 pb-2 text-center text-[11px] uppercase tracking-[0.2em]">
            Thermal Receipt 58mm
          </div>
          <motion.ul
            initial="hidden"
            animate="show"
            variants={{
              hidden: {},
              show: { transition: { staggerChildren: 0.04 } },
            }}
          >
            {lines.map((line) => (
              <motion.li
                key={line}
                variants={{
                  hidden: { opacity: 0, y: -4 },
                  show: { opacity: 1, y: 0 },
                }}
                className="flex justify-between gap-2"
              >
                {line}
              </motion.li>
            ))}
          </motion.ul>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
