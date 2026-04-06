import { useEffect, useRef, useState } from 'react'
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser'
import { BarcodeFormat, DecodeHintType } from '@zxing/library'

interface BarcodeScannerProps {
  onScan: (decoded: string) => void
}

const ZXING_FORMATS = [
  BarcodeFormat.CODE_128,
  BarcodeFormat.CODE_39,
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.QR_CODE,
]

export function BarcodeScanner({ onScan }: BarcodeScannerProps) {
  const readerRef = useRef<BrowserMultiFormatReader | null>(null)
  const controlsRef = useRef<IScannerControls | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const onScanRef = useRef(onScan)
  const lastScanRef = useRef<{ value: string; at: number } | null>(null)
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([])
  const [cameraId, setCameraId] = useState('')
  const [status, setStatus] = useState('Initializing scanner...')
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [fileScanBusy, setFileScanBusy] = useState(false)

  useEffect(() => {
    onScanRef.current = onScan
  }, [onScan])

  useEffect(() => {
    const hints = new Map()
    hints.set(DecodeHintType.POSSIBLE_FORMATS, ZXING_FORMATS)
    const reader = new BrowserMultiFormatReader(hints)
    readerRef.current = reader

    let active = true

    async function startScanner() {
      if (!videoRef.current) return

      setStatus('Initializing scanner...')

      try {
        const devices = await BrowserMultiFormatReader.listVideoInputDevices()
        if (!active) return

        const mapped = devices.map((device) => ({ id: device.deviceId, label: device.label || 'Camera' }))
        setCameras(mapped)

        const preferredId =
          cameraId ||
          mapped.find((camera) => /rear|back|environment/i.test(camera.label))?.id ||
          mapped[0]?.id ||
          undefined

        if (preferredId && !cameraId) {
          setCameraId(preferredId)
        }

        controlsRef.current?.stop()
        controlsRef.current = await reader.decodeFromVideoDevice(
          preferredId,
          videoRef.current,
          (result) => {
            if (!result) return

            const decodedText = result.getText().trim()
            if (!decodedText) return

            const now = Date.now()
            const previous = lastScanRef.current

            // Prevent repeated reads of the same code from adjacent frames.
            if (previous && previous.value === decodedText && now - previous.at < 1200) {
              return
            }

            lastScanRef.current = { value: decodedText, at: now }
            onScanRef.current(decodedText)
            setStatus(`Scanned: ${decodedText}`)
          },
        )

        if (!active) return
        setCameraError(null)
        setStatus('Scanner ready. Keep the full barcode in focus for a second.')
      } catch {
        if (!active) return
        setStatus('Scanner unavailable')
        setCameraError('Camera scan failed. Try selecting another camera or use Scan From Image.')
      }
    }

    void startScanner()

    return () => {
      active = false
      controlsRef.current?.stop()
      controlsRef.current = null
      readerRef.current = null
    }
  }, [cameraId])

  async function handleImageScan(file: File | null) {
    if (!file || !readerRef.current) return

    setFileScanBusy(true)
    setCameraError(null)
    setStatus('Scanning uploaded image...')

    const imageUrl = URL.createObjectURL(file)

    try {
      const result = await readerRef.current.decodeFromImageUrl(imageUrl)
      const decodedText = result.getText().trim()
      if (!decodedText) {
        throw new Error('No barcode text')
      }

      const now = Date.now()
      const previous = lastScanRef.current
      if (!previous || previous.value !== decodedText || now - previous.at >= 1200) {
        lastScanRef.current = { value: decodedText, at: now }
        onScanRef.current(decodedText)
      }

      setStatus(`Image scan success: ${decodedText}`)
    } catch {
      setCameraError('Could not read barcode from image. Try a clearer close-up image with the full barcode visible.')
      setStatus('Image scan failed. Try another image or use camera scan.')
    } finally {
      URL.revokeObjectURL(imageUrl)
      setFileScanBusy(false)
    }
  }

  return (
    <div className="relative rounded-xl border border-white/55 bg-white/28 p-3 shadow-skeuo backdrop-blur-md">
      {cameras.length > 1 ? (
        <label className="mb-2 flex flex-col gap-2 text-xs text-slate-700 sm:flex-row sm:items-center">
          <span className="uppercase tracking-[0.16em]">Camera</span>
          <select
            value={cameraId}
            onChange={(e) => setCameraId(e.target.value)}
            className="w-full rounded-md border border-white/70 bg-white/70 px-2 py-1 text-xs text-slate-900 sm:w-auto"
          >
            {cameras.map((camera) => (
              <option key={camera.id} value={camera.id}>
                {camera.label || `Camera ${camera.id.slice(0, 4)}`}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <div className="pointer-events-none absolute inset-x-3 top-10 bottom-[78px] overflow-hidden rounded-xl">
        <div className="absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2 animate-scan bg-sky-500/80" />
      </div>
      <video ref={videoRef} className="barcode-viewfinder h-[220px] w-full rounded-lg bg-black object-cover" muted autoPlay playsInline />
      <label className="mt-2 inline-flex cursor-pointer items-center rounded-md border border-white/70 bg-white/70 px-3 py-1.5 text-xs font-semibold text-slate-800">
        {fileScanBusy ? 'Scanning image...' : 'Scan From Image'}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          disabled={fileScanBusy}
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null
            void handleImageScan(file)
            event.currentTarget.value = ''
          }}
        />
      </label>
      <p className="mt-2 text-xs text-slate-700">{status}</p>
      <p className="mt-2 text-xs text-slate-700">Hold barcode horizontally inside the scanner strip.</p>
      {cameraError ? (
        <p className="mt-2 rounded-md border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-700">
          {cameraError}
        </p>
      ) : null}
    </div>
  )
}
