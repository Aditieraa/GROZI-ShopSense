import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Copy,
  ImageUp,
  ScanBarcode,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, PageHead } from "@/components/grozi/shared-ui";
import { findCatalogProduct, getBarcodeCheck } from "@/lib/barcode";
import { estimateShelfGaps, type ShelfBand } from "@/lib/retail-intelligence";
import { useWorkspace } from "@/lib/grozi-state";

type BarcodeDetection = { rawValue: string; format: string };
type BrowserBarcodeDetector = {
  detect: (source: ImageBitmap | HTMLVideoElement) => Promise<BarcodeDetection[]>;
};
type BrowserBarcodeDetectorConstructor = new (options?: {
  formats?: string[];
}) => BrowserBarcodeDetector;

type ZxingReaderHandle = {
  decodeFromStream: (
    stream: MediaStream,
    videoSource: HTMLVideoElement,
    cb: (result: { getText: () => string } | undefined, err: unknown) => void,
  ) => Promise<void>;
  decodeFromImageUrl: (url: string) => Promise<{ getText: () => string }>;
  stopContinuousDecode?: () => void;
  reset?: () => void;
};

const supportedFormats = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"];

function getBarcodeDetector(): BrowserBarcodeDetectorConstructor | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as typeof window & { BarcodeDetector?: BrowserBarcodeDetectorConstructor })
    .BarcodeDetector;
}

async function createUniversalBarcodeReader(): Promise<ZxingReaderHandle> {
  const { BrowserMultiFormatReader } = await import("@zxing/library");
  return new BrowserMultiFormatReader(undefined, 250) as unknown as ZxingReaderHandle;
}

/**
 * Live universal camera + image barcode/QR scanner (native BarcodeDetector with automatic
 * @zxing/library fallback for Windows Chrome, Firefox, Edge & Safari). Never mutates
 * inventory or uploads photos until the merchant explicitly confirms.
 */
export function GroziVisionPage() {
  const { products, adjustStock, uploadProductImage, saveProduct } = useWorkspace();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const zxingReaderRef = useRef<ZxingReaderHandle | null>(null);
  const nativeTimerRef = useRef<number | null>(null);
  const lastDecodedRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  const [cameraActive, setCameraActive] = useState(false);
  const [liveDetecting, setLiveDetecting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [scannedCode, setScannedCode] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [shelfGaps, setShelfGaps] = useState<ShelfBand[]>([]);
  const [analysingShelf, setAnalysingShelf] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectedProduct = products.find((product) => product.id === selectedProductId) ?? null;

  const stopLiveDetectors = useCallback(() => {
    if (nativeTimerRef.current !== null && typeof window !== "undefined") {
      window.clearInterval(nativeTimerRef.current);
      nativeTimerRef.current = null;
    }
    try {
      zxingReaderRef.current?.stopContinuousDecode?.();
      zxingReaderRef.current?.reset?.();
    } catch {
      // Ignore cleanup errors when stream is already closed
    }
    zxingReaderRef.current = null;
    setLiveDetecting(false);
  }, []);

  const stopCamera = useCallback(() => {
    stopLiveDetectors();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
    setScanning(false);
  }, [stopLiveDetectors]);

  useEffect(() => stopCamera, [stopCamera]);

  const findProduct = useCallback(
    (code: string, fromContinuousLoop = false) => {
      const cleaned = code.trim();
      if (!cleaned) return;

      const now = Date.now();
      if (
        fromContinuousLoop &&
        lastDecodedRef.current.code === cleaned &&
        now - lastDecodedRef.current.at < 2600
      ) {
        return;
      }
      lastDecodedRef.current = { code: cleaned, at: now };

      setScannedCode(cleaned);
      setManualCode(cleaned);
      const match = findCatalogProduct(products, cleaned);
      setSelectedProductId(match?.id ?? null);
      if (match) {
        toast.success(`Scanned ${match.name} (${cleaned}). Confirm stock update on the right.`);
      } else {
        const checksum = getBarcodeCheck(cleaned);
        toast.info(
          checksum === "invalid"
            ? `Decoded ${cleaned}, but its EAN/UPC checksum is invalid. Re-scan a sharp, fully visible code before adding it.`
            : `Decoded barcode ${cleaned} — not registered in this store yet. Add it from Inventory or enter a SKU.`,
        );
      }
    },
    [products],
  );

  const startLiveScannerLoop = useCallback(
    async (stream: MediaStream) => {
      const video = videoRef.current;
      if (!video) return;
      stopLiveDetectors();

      const NativeDetector = getBarcodeDetector();
      if (NativeDetector) {
        try {
          const detector = new NativeDetector({ formats: supportedFormats });
          setLiveDetecting(true);
          nativeTimerRef.current = window.setInterval(() => {
            if (!videoRef.current || videoRef.current.readyState < 2) return;
            void detector
              .detect(videoRef.current)
              .then((detections) => {
                const code = detections[0]?.rawValue;
                if (code) findProduct(code, true);
              })
              .catch(() => {
                // Ignore transient frame decode failures; the next camera frame retries.
              });
          }, 350);
          return;
        } catch {
          // Some browsers expose BarcodeDetector but reject an unsupported format list.
          // Fall through to the cross-browser ZXing reader.
        }
      }

      try {
        const reader = await createUniversalBarcodeReader();
        zxingReaderRef.current = reader;
        setLiveDetecting(true);
        void reader.decodeFromStream(stream, video, (result) => {
          const text = result?.getText()?.trim();
          if (text) findProduct(text, true);
        });
      } catch {
        setLiveDetecting(false);
      }
    },
    [findProduct, stopLiveDetectors],
  );

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "This browser does not provide camera access. Upload a barcode photo or enter a code instead.",
      );
      return;
    }
    if (!window.isSecureContext && location.hostname !== "localhost") {
      setCameraError("Camera access requires HTTPS outside localhost.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      await startLiveScannerLoop(stream);
    } catch (error) {
      setCameraError(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Camera permission was denied. You can still upload a barcode image or enter a code manually."
          : "The camera could not be opened. Check that another app is not using it.",
      );
    }
  };

  const scanLiveFrame = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) {
      toast.info("Start the camera first to scan a live barcode frame.");
      return;
    }
    setScanning(true);
    try {
      const NativeDetector = getBarcodeDetector();
      if (NativeDetector) {
        const detections = await new NativeDetector({ formats: supportedFormats }).detect(video);
        const code = detections[0]?.rawValue;
        if (code) {
          findProduct(code);
          return;
        }
      }

      const frameAttempts = [
        { x: 0, y: 0, width: video.videoWidth, height: video.videoHeight },
        {
          x: Math.round(video.videoWidth * 0.19),
          y: Math.round(video.videoHeight * 0.18),
          width: Math.round(video.videoWidth * 0.62),
          height: Math.round(video.videoHeight * 0.64),
        },
      ];
      for (const frame of frameAttempts) {
        const canvas = document.createElement("canvas");
        canvas.width = frame.width;
        canvas.height = frame.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        ctx.drawImage(
          video,
          frame.x,
          frame.y,
          frame.width,
          frame.height,
          0,
          0,
          frame.width,
          frame.height,
        );
        try {
          const reader = await createUniversalBarcodeReader();
          const result = await reader.decodeFromImageUrl(canvas.toDataURL("image/png"));
          reader.reset?.();
          const code = result.getText().trim();
          if (code) {
            findProduct(code);
            return;
          }
        } catch {
          // Try the guided centre crop before reporting that the frame cannot be read.
        }
      }
      toast.info(
        "No readable barcode or QR code in this frame. Hold a valid code flat inside the guide with its full quiet zone visible.",
      );
    } catch {
      toast.info("No barcode or QR code detected yet. Keep the code sharp and well lit.");
    } finally {
      setScanning(false);
    }
  };

  const capturePhoto = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.9),
    );
    if (!blob) return;
    const capture = new File([blob], `grozi-capture-${Date.now()}.jpg`, { type: "image/jpeg" });
    setCapturedFile(capture);
    void analyseShelfImage(capture);
    toast.success("Photo captured locally. Confirm on the right before saving.");
  };

  const inspectUpload = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 8 * 1024 * 1024) {
      toast.error("Choose a PNG, JPEG, or WebP image smaller than 8 MB.");
      return;
    }
    setCapturedFile(file);
    void analyseShelfImage(file);

    const NativeDetector = getBarcodeDetector();
    if (NativeDetector && "createImageBitmap" in window) {
      try {
        const image = await createImageBitmap(file);
        const detections = await new NativeDetector({ formats: supportedFormats }).detect(image);
        image.close();
        if (detections[0]?.rawValue) {
          findProduct(detections[0].rawValue);
          return;
        }
      } catch {
        // Continue to universal ZXing decoder
      }
    }

    const objectUrl = URL.createObjectURL(file);
    try {
      const reader = await createUniversalBarcodeReader();
      const result = await reader.decodeFromImageUrl(objectUrl);
      const code = result.getText().trim();
      if (code) {
        findProduct(code);
        return;
      }
      toast.info("No barcode or QR code was found in this image. Photo is ready to attach.");
    } catch {
      toast.info("No readable barcode found in this image. You can still attach it to a product.");
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const analyseShelfImage = async (file: File) => {
    setAnalysingShelf(true);
    try {
      const imageUrl = URL.createObjectURL(file);
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("The selected image could not be decoded."));
        image.src = imageUrl;
      });
      const scale = Math.min(1, 640 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Local image analysis is unavailable in this browser.");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      setShelfGaps(
        estimateShelfGaps(
          context.getImageData(0, 0, canvas.width, canvas.height).data,
          canvas.width,
          canvas.height,
        ),
      );
      URL.revokeObjectURL(imageUrl);
    } catch {
      setShelfGaps([]);
      toast.info("Shelf gaps could not be estimated from this photo. Reframe and check manually.");
    } finally {
      setAnalysingShelf(false);
    }
  };

  const confirmStockAdjustment = async () => {
    if (!selectedProduct || !Number.isInteger(quantity) || quantity === 0) return;
    setSaving(true);
    try {
      await adjustStock(
        selectedProduct.id,
        quantity,
        `Grozi Vision confirmed scan (${scannedCode || "manual"})`,
      );
      toast.success(
        `${selectedProduct.name} stock updated by ${quantity > 0 ? "+" : ""}${quantity}.`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Stock update failed.");
    } finally {
      setSaving(false);
    }
  };

  const confirmImageUpload = async () => {
    if (!selectedProduct || !capturedFile) return;
    setSaving(true);
    try {
      const imageUrl = await uploadProductImage(capturedFile);
      await saveProduct({ ...selectedProduct, imageUrl }, selectedProduct.id);
      setCapturedFile(null);
      toast.success("Product image uploaded after confirmation.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Image upload failed.");
    } finally {
      setSaving(false);
    }
  };

  const sampleCodes = products
    .filter((p) => p.barcode || p.sku)
    .slice(0, 3)
    .map((p) => ({ label: p.name.split(" ")[0] ?? p.sku, code: p.barcode || p.sku }));

  return (
    <div>
      <PageHead eyebrow="Grozi Vision" title="See. Scan. Manage.">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-mint px-3 py-1.5 text-xs font-bold text-brand-green">
          <ShieldCheck size={14} /> Camera activates only when you choose
        </span>
      </PageHead>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,.7fr)]">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-brand-ink">Live camera &amp; barcode scanner</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Point a barcode (EAN-13, UPC, Code-128) or QR code at the camera for automatic live
                detection across all browsers.
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                cameraActive ? "bg-brand-mint text-brand-green" : "bg-muted text-muted-foreground"
              }`}
            >
              {cameraActive
                ? liveDetecting
                  ? "● Live scanning active"
                  : "● Camera active"
                : "Camera off"}
            </span>
          </div>

          <div className="relative mt-5 aspect-video overflow-hidden rounded-2xl bg-brand-ink">
            <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
            {cameraActive && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <div className="h-40 w-64 rounded-2xl border-2 border-dashed border-white/70 bg-white/5 shadow-[0_0_0_9999px_rgba(18,12,38,0.18)]" />
              </div>
            )}
            {!cameraActive && (
              <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white/75">
                <div>
                  <Camera size={34} className="mx-auto mb-3 text-white/90" />
                  Camera stays off until you select “Start camera”.
                </div>
              </div>
            )}
          </div>

          {cameraError && (
            <p className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">{cameraError}</p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {cameraActive ? (
              <>
                <Button variant="outline" onClick={() => void capturePhoto()}>
                  <Camera size={16} /> Capture photo
                </Button>
                <Button
                  variant="secondary"
                  disabled={scanning}
                  onClick={() => void scanLiveFrame()}
                >
                  <ScanBarcode size={16} /> {scanning ? "Scanning…" : "Scan frame now"}
                </Button>
                <Button variant="ghost" onClick={stopCamera}>
                  <CameraOff size={16} /> Stop camera
                </Button>
              </>
            ) : (
              <Button onClick={() => void startCamera()}>
                <Camera size={16} /> Start camera
              </Button>
            )}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Universal live EAN-13, UPC-A, Code-128 &amp; QR decoding works on Windows, macOS,
            Android, and iOS — hold a complete, valid code inside the frame guide. Frame scanning
            retries both the full image and the guide area.
          </p>
          {capturedFile && (
            <div className="mt-4 rounded-xl border border-primary/20 bg-brand-soft/45 p-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-brand-ink">ShelfGuard image check</h3>
                  <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">
                    The photo stays in this browser while GROZI estimates large low-detail shelf
                    regions. A registered product is recognised only when its barcode or SKU is
                    matched; neither result changes stock automatically.
                  </p>
                </div>
                <span className="rounded-full bg-card px-2.5 py-1 text-[11px] font-bold text-primary">
                  {analysingShelf ? "Analysing locally…" : "Human review required"}
                </span>
              </div>
              {!analysingShelf && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {shelfGaps.length ? (
                    shelfGaps.map((gap) => (
                      <span
                        key={gap.band}
                        className="rounded-full bg-card px-2.5 py-1 text-[11px] font-semibold text-brand-deep"
                      >
                        Shelf band {gap.band}: ~{Math.round(gap.emptyFraction * 100)}% open ·{" "}
                        {gap.confidence}% confidence
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      No clear empty shelf band was estimated. This is not proof that the shelf is
                      full.
                    </span>
                  )}
                </div>
              )}
              {selectedProduct && (
                <p className="mt-3 rounded-lg bg-card/70 p-2.5 text-xs text-muted-foreground">
                  Inventory expectation for <b className="text-brand-ink">{selectedProduct.name}</b>
                  : {selectedProduct.stock} {selectedProduct.unit} on record (minimum{" "}
                  {selectedProduct.minStock}).{" "}
                  {shelfGaps.length && selectedProduct.stock > selectedProduct.minStock
                    ? "A visible-gap signal with stock on record may indicate a shelf-replenishment task; verify before adjusting."
                    : "Compare this observation with a physical count before any update."}
                </p>
              )}
            </div>
          )}
        </Card>

        <div className="space-y-5">
          <Card>
            <h2 className="font-bold text-brand-ink">Find inventory record</h2>
            <div className="mt-4 flex gap-2">
              <Input
                value={manualCode}
                onChange={(event) => setManualCode(event.target.value)}
                placeholder="Barcode, QR value or SKU"
                aria-label="Barcode, QR value or SKU"
              />
              <Button onClick={() => findProduct(manualCode)} disabled={!manualCode.trim()}>
                Find
              </Button>
            </div>
            {sampleCodes.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-muted-foreground">Try code:</span>
                {sampleCodes.map((sample) => (
                  <button
                    key={sample.code}
                    type="button"
                    onClick={() => findProduct(sample.code)}
                    className="rounded-md bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-deep hover:bg-primary hover:text-primary-foreground"
                  >
                    {sample.label} ({sample.code})
                  </button>
                ))}
              </div>
            )}
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-semibold text-primary">
              <ImageUp size={15} /> Scan barcode from an uploaded image
              <input
                id="vision-upload"
                name="visionUpload"
                aria-label="Upload barcode or QR image"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(event) => void inspectUpload(event.target.files?.[0])}
              />
            </label>
          </Card>

          <Card>
            <h2 className="font-bold text-brand-ink">Confirmation required</h2>
            {selectedProduct ? (
              <div className="mt-3 space-y-4">
                <div className="rounded-xl bg-brand-soft/65 p-3">
                  <p className="font-semibold text-brand-ink">{selectedProduct.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {selectedProduct.stock} {selectedProduct.unit} in stock ·{" "}
                    {selectedProduct.barcode ?? selectedProduct.sku}
                  </p>
                </div>
                <div>
                  <Label htmlFor="vision-quantity">Confirmed stock adjustment</Label>
                  <Input
                    id="vision-quantity"
                    type="number"
                    min={-9999}
                    value={quantity}
                    onChange={(event) => setQuantity(Number(event.target.value))}
                    className="mt-1"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Use a positive number to add stock, negative to remove stock.
                  </p>
                </div>
                <Button
                  className="w-full"
                  disabled={saving || quantity === 0}
                  onClick={() => void confirmStockAdjustment()}
                >
                  <CheckCircle2 size={16} /> Confirm stock update
                </Button>
                {capturedFile && (
                  <Button
                    className="w-full"
                    variant="outline"
                    disabled={saving}
                    onClick={() => void confirmImageUpload()}
                  >
                    <ImageUp size={16} /> Save captured image to this product
                  </Button>
                )}
              </div>
            ) : scannedCode ? (
              <div className="mt-3 space-y-3 rounded-xl bg-muted/45 p-3.5 text-xs">
                <p className="font-semibold text-brand-ink">
                  Decoded code: <span className="font-mono text-primary">{scannedCode}</span>
                </p>
                <p className="leading-5 text-muted-foreground">
                  This code is not yet mapped in your catalog. Unknown codes are never added
                  automatically.
                </p>
                {getBarcodeCheck(scannedCode) === "invalid" && (
                  <p className="rounded-lg bg-amber-50 p-2 text-amber-900">
                    This numeric code has an invalid EAN/UPC check digit. Verify the full label
                    before creating a catalog record.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard?.writeText(scannedCode);
                      toast.success("Scanned barcode copied");
                    }}
                  >
                    <Copy size={13} /> Copy barcode
                  </Button>
                  <Button asChild size="sm" variant="secondary">
                    <Link to="/workspace/inventory">Add in Inventory</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Scan a barcode with your camera, upload a label photo, or enter a SKU/barcode to
                match a product.
              </p>
            )}
          </Card>

          <Card className="border-dashed">
            <h2 className="font-bold text-brand-ink">Invoice &amp; stock lookup</h2>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Need to import multi-line supplier invoices or bulk product barcodes? Use AI Invoice
              extraction in Inventory or Suppliers.
            </p>
            <Button asChild variant="outline" size="sm" className="mt-3 rounded-lg">
              <Link to="/workspace/inventory">Open Inventory importer</Link>
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
