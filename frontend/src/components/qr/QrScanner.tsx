/**
 * Camera QR scanner.
 * Uses html5-qrcode for detection, with a viewfinder to show where to aim.
 */
import { useEffect, useRef, useCallback } from 'react';
import { Icon } from '../icons';

interface QrScannerProps {
  onScan: (decodedText: string) => void;
  onError?: (error: string) => void;
  active: boolean;
  onClose?: () => void;
}

export function QrScanner({ onScan, onError, active, onClose }: QrScannerProps) {
  const scannerRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const scanningRef = useRef(false);

  const stopScanner = useCallback(async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        /* scanner already stopped */
      }
      scannerRef.current = null;
      scanningRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!active) {
      stopScanner();
      return;
    }

    let cancelled = false;

    const startScanner = async () => {
      try {
        // Dynamic import keeps the camera bundle out of the initial payload
        const { Html5Qrcode } = await import('html5-qrcode');
        if (cancelled || !containerRef.current) return;

        const scanner = new Html5Qrcode('qr-reader');
        scannerRef.current = scanner;

        // Try the rear camera first, then fall back to any camera
        // so laptop webcams work too.
        let started = false;
        const configs = [{ facingMode: 'environment' }, { facingMode: 'user' }];

        for (const cam of configs) {
          if (started || cancelled) break;
          try {
            await scanner.start(
              cam,
              {
                fps: 10,
                qrbox: { width: 250, height: 250 },
                aspectRatio: 1,
              },
              (decodedText: string) => {
                if (!scanningRef.current) {
                  scanningRef.current = true;
                  onScan(decodedText);
                }
              },
              () => {
                /* frame without a QR — keep scanning */
              },
            );
            started = true;
          } catch {
            // try the next camera configuration
          }
        }

        if (!started && !cancelled) {
          throw new Error('No camera found. Allow camera access to scan the QR code.');
        }
      } catch (err: any) {
        if (!cancelled) {
          onError?.(err?.message || 'Camera access failed. Check permissions.');
        }
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      stopScanner();
    };
  }, [active, onScan, onError, stopScanner]);

  if (!active) return null;

  return (
    <div className="qr-wrap">
      <div id="qr-reader" ref={containerRef} className="qr-viewport" />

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

      {onClose && (
        <button type="button" className="qr-close" onClick={async () => { await stopScanner(); onClose(); }} aria-label="Close scanner">
          <Icon name="x" size={16} />
        </button>
      )}
    </div>
  );
}
