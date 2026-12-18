/**
 * Camera QR scanner.
 *
 * Robustness notes (this is the field-critical path):
 * - unique DOM id per instance, so mounting/unmounting several scanners
 *   never collides ("qr-reader" was reused globally and broke re-open);
 * - enumerates cameras and prefers a rear/environment camera, with a
 *   front/back switch when the device has both (laptop webcams, permission
 *   quirks); falls back to any camera;
 * - native BarcodeDetector fast path when available (html5-qrcode uses it),
 *   20fps and a large scan box so a QR shown on another screen is detected.
 */
import { useEffect, useRef, useCallback, useId, useState } from 'react';
import { Icon } from '../icons';

interface QrScannerProps {
  onScan: (decodedText: string) => void;
  onError?: (error: string) => void;
  active: boolean;
  onClose?: () => void;
}

function friendlyError(err: unknown): string {
  const name = (err as { name?: string })?.name ?? '';
  const message = (err as { message?: string })?.message ?? String(err ?? '');
  if (name === 'NotAllowedError' || /permission|denied/i.test(message)) {
    return 'Camera access was denied. Allow camera permission for this site, then tap Scan QR again.';
  }
  if (name === 'NotFoundError' || /no camera|not found/i.test(message)) {
    return 'No camera found on this device.';
  }
  if (name === 'NotReadableError') {
    return 'The camera is busy in another app. Close it and try again.';
  }
  return message || 'Camera access failed. Check permissions and try again.';
}

export function QrScanner({ onScan, onError, active, onClose }: QrScannerProps) {
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const stoppingRef = useRef<Promise<void> | null>(null);
  const firedRef = useRef(false);
  // Latest callbacks via refs: the camera effect must not restart when the
  // parent re-renders, but a decode must always invoke the freshest handler
  // (which closes over current GPS/expected values).
  const onScanRef = useRef(onScan);
  const onErrorRef = useRef(onError);
  onScanRef.current = onScan;
  onErrorRef.current = onError;
  const wrapRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [torchUsable, setTorchUsable] = useState(true);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [canFlip, setCanFlip] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileBusy, setFileBusy] = useState(false);
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const elementId = `qr-reader-${rawId}`;
  const fileElementId = `qr-file-${rawId}`;

  /**
   * Decode a QR from a screenshot / photo file.
   *
   * The camera can only see what is physically in front of it - showing a
   * QR on the same screen you are scanning with can never work. This path
   * decodes the image directly with the same ZXing engine, so it always
   * succeeds when the QR is legible, and the camera keeps running for the
   * next attempt.
   */
  const handleFile = useCallback(async (file: File) => {
    setFileError(null);
    setFileBusy(true);
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const decoder = new Html5Qrcode(fileElementId, { verbose: false });
      const text = await decoder.scanFile(file, false);
      try {
        decoder.clear();
      } catch {
        /* ignore */
      }
      onScanRef.current(text);
    } catch {
      setFileError('No QR code found in that image. Try a clearer screenshot or photo.');
    } finally {
      setFileBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [fileElementId]);

  const stopScanner = useCallback(async () => {
    const scanner = scannerRef.current;
    if (!scanner) return;
    scannerRef.current = null;
    try {
      await scanner.stop();
    } catch {
      /* already stopped */
    }
    try {
      scanner.clear();
    } catch {
      /* ignore */
    }
  }, []);

  const toggleTorch = useCallback(async () => {
    const video = wrapRef.current?.querySelector<HTMLVideoElement>('video');
    const track = video?.srcObject instanceof MediaStream ? video.srcObject.getVideoTracks()[0] : undefined;
    if (!track) {
      setTorchUsable(false);
      return;
    }
    try {
      const next = !torchOn;
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorchOn(next);
    } catch {
      setTorchUsable(false);
    }
  }, [torchOn]);

  useEffect(() => {
    if (!active) {
      stoppingRef.current = stopScanner();
      return;
    }

    let cancelled = false;
    firedRef.current = false;
    setTorchOn(false);
    setTorchUsable(true);

    const startScanner = async () => {
      const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const stopQuietly = async (s: { stop: () => Promise<void>; clear: () => void }) => {
        try {
          await s.stop();
        } catch {
          /* already stopped */
        }
        try {
          s.clear();
        } catch {
          /* ignore */
        }
      };

      try {
        await stoppingRef.current;
      } catch {
        /* previous session already gone */
      }
      await delay(80);

      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (cancelled) return;

        // 1) Permission pre-warm: without it, enumerateDevices hides labels
        //    (and most deviceIds), which used to leave us blind. The stream
        //    is stopped immediately; start() below re-acquires the camera.
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facing } },
            audio: false,
          });
          stream.getTracks().forEach((t) => t.stop());
        } catch {
          /* the candidates below will surface the real error */
        }
        if (cancelled) return;
        await delay(150);
        if (cancelled) return;

        // 2) Enumerate now that permission exists.
        let rearId: string | undefined;
        let frontId: string | undefined;
        let firstId: string | undefined;
        let canSwitch = false;
        try {
          const cameras = await Html5Qrcode.getCameras();
          rearId = cameras.find((c) => /back|rear|environment/i.test(c.label))?.id;
          frontId = cameras.find((c) => /front|face|user/i.test(c.label))?.id;
          firstId = cameras[0]?.id;
          canSwitch = cameras.length > 1;
          if (!cancelled) setCanFlip(canSwitch);
        } catch {
          /* fall through to facingMode candidates */
        }
        if (cancelled) return;

        const base: MediaTrackConstraints = {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        };

        const onDecode = (decodedText: string) => {
          if (firedRef.current) return;
          firedRef.current = true;
          try {
            const result = onScanRef.current(decodedText) as unknown;
            // Re-arm once the handler settles (+400ms guard): on success the
            // parent unmounts us anyway; on mismatch the same camera session
            // keeps scanning instead of dying until reopened.
            Promise.resolve(result)
              .catch(() => undefined)
              .finally(() => {
                window.setTimeout(() => {
                  firedRef.current = false;
                }, 400);
              });
          } catch {
            firedRef.current = false;
          }
        };

        // 3) Try cameras in order of preference.
        //
        //    IMPORTANT: html5-qrcode IGNORES the cameraIdOrConfig argument
        //    whenever config.videoConstraints is present (see
        //    Html5Qrcode.prototype.start -> areVideoConstraintsEnabled ?
        //    internalConfig.videoConstraints : createVideoConstraints(...)).
        //    So the camera selector (facingMode / deviceId) must live INSIDE
        //    videoConstraints — passing it only as the first argument
        //    silently opened the browser's default front camera on phones.
        //
        //    Each candidate gets a FRESH scanner instance: html5-qrcode
        //    cannot restart an instance whose start() failed.
        const preferredId = facing === 'user' ? frontId : rearId;
        const otherId = facing === 'user' ? rearId : frontId;
        const candidates: MediaTrackConstraints[] = [
          { ...base, facingMode: { exact: facing } },
        ];
        if (preferredId) candidates.push({ ...base, deviceId: { exact: preferredId } });
        candidates.push({ ...base, facingMode: { ideal: facing } });
        if (firstId && firstId !== preferredId) candidates.push({ ...base, deviceId: { exact: firstId } });
        if (otherId && otherId !== preferredId && otherId !== firstId) {
          candidates.push({ ...base, deviceId: { exact: otherId } });
        }
        candidates.push({ ...base });

        const seen = new Set<string>();
        let lastError: unknown = null;
        let started = false;

        for (const candidate of candidates) {
          if (cancelled) return;
          const dupeKey = JSON.stringify(candidate);
          if (seen.has(dupeKey)) continue;
          seen.add(dupeKey);

          const scanner = new Html5Qrcode(elementId, {
            verbose: false,
            experimentalFeatures: { useBarCodeDetectorIfSupported: true },
          });
          scannerRef.current = scanner;

          // 720p is the sweet spot: ZXing decodes each frame faster than at
          // 2K, so far more frames are examined per second. Camera selector
          // sits alongside the ideal resolution because html5-qrcode reads
          // the whole videoConstraints object here.
          const config = {
            fps: 24,
            qrbox: (w: number, h: number) => {
              const side = Math.floor(Math.min(w, h) * 0.75);
              return { width: side, height: side };
            },
            disableFlip: false,
            videoConstraints: candidate,
          };

          try {
            await scanner.start({ facingMode: facing }, config, onDecode, () => {});
          } catch (err) {
            lastError = err;
            await stopQuietly(scanner);
            if (scannerRef.current === scanner) scannerRef.current = null;
            if (cancelled) return;
            await delay(250); // let the device release before the next try
            continue;
          }

          if (cancelled) {
            await stopQuietly(scanner);
            if (scannerRef.current === scanner) scannerRef.current = null;
            return;
          }

          const videoEl = wrapRef.current?.querySelector<HTMLVideoElement>('video');
          const track =
            videoEl?.srcObject instanceof MediaStream ? videoEl.srcObject.getVideoTracks()[0] : undefined;

          // On a multi-camera phone, never silently accept the wrong lens
          // (e.g. asking for the rear camera and landing on the front one
          // again). Only enforced when the browser reports facingMode.
          let actualFacing: string | undefined;
          try {
            const settings = track?.getSettings?.() as { facingMode?: string } | undefined;
            actualFacing = settings?.facingMode;
          } catch {
            /* settings unavailable on this browser */
          }
          if (canSwitch && actualFacing && actualFacing !== facing) {
            lastError = new Error(`Requested ${facing} camera but opened ${actualFacing}`);
            await stopQuietly(scanner);
            if (scannerRef.current === scanner) scannerRef.current = null;
            if (cancelled) return;
            await delay(180);
            continue;
          }

          started = true;

          // 4) Autofocus/exposure as a post-start best effort only — putting
          //    them in the initial constraints made start() fail outright on
          //    cameras that reject them.
          try {
            if (track) {
              void track
                .applyConstraints({
                  advanced: [
                    { focusMode: 'continuous' } as MediaTrackConstraintSet,
                    { exposureMode: 'continuous' } as MediaTrackConstraintSet,
                  ],
                })
                .catch(() => undefined);
            }
          } catch {
            /* best effort */
          }
          break;
        }

        if (!started && !cancelled) {
          throw lastError ?? new Error('No camera found.');
        }
      } catch (err) {
        if (!cancelled) onErrorRef.current?.(friendlyError(err));
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      stoppingRef.current = stopScanner();
    };
    // Callbacks are read through refs (onScanRef/onErrorRef); re-running this
    // effect on callback identity would restart the camera mid-scan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, elementId, stopScanner, facing]);

  if (!active) return null;

  return (
    <>
    <div className="qr-wrap" ref={wrapRef}>
      <div id={elementId} className="qr-viewport" />

      <div className="qr-corners" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="scan-line" aria-hidden="true" />

      <div className="qr-hint">
        <Icon name="scan" size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} />
        Hold the QR code inside the frame
      </div>

      {canFlip && (
        <button
          type="button"
          className="qr-close"
          style={{ left: 12, right: 'auto' }}
          onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
          aria-label={facing === 'environment' ? 'Switch to front camera' : 'Switch to back camera'}
          title={facing === 'environment' ? 'Switch to front camera' : 'Switch to back camera'}
        >
          <Icon name="switchCamera" size={17} />
        </button>
      )}

      {torchUsable && (
        <button
          type="button"
          className="qr-close"
          style={{ right: 52 }}
          onClick={() => void toggleTorch()}
          aria-label={torchOn ? 'Turn flashlight off' : 'Turn flashlight on'}
          title={torchOn ? 'Flashlight on — tap to turn off' : 'Low light? Tap for flashlight'}
        >
          <Icon name="bulb" size={16} />
        </button>
      )}

      {onClose && (
        <button
          type="button"
          className="qr-close"
          onClick={async () => {
            await stopScanner();
            onClose();
          }}
          aria-label="Close scanner"
        >
          <Icon name="x" size={16} />
        </button>
      )}
    </div>

      {/* Fallback: decode a screenshot / photo of the QR. Works even when
          the code is on this same screen and the camera cannot see it. */}
      <div className="qr-file-row">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => fileInputRef.current?.click()}
          disabled={fileBusy}
        >
          <Icon name="scan" size={14} />
          {fileBusy ? 'Reading image…' : 'Scan from screenshot'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />
        <div id={fileElementId} style={{ display: 'none' }} />
      </div>
      {fileError && (
        <div className="note note-danger" style={{ marginTop: 8, marginBottom: 0 }}>
          <Icon name="alert" size={15} />
          <div>{fileError}</div>
        </div>
      )}
    </>
  );
}
