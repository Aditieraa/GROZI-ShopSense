import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, CheckCircle2, ImageUp, ScanBarcode, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, PageHead } from "@/components/grozi/shared-ui";
import { useWorkspace } from "@/lib/grozi-state";
import { estimateShelfGaps, type ShelfBand } from "@/lib/retail-intelligence";

type BarcodeDetection = { rawValue: string; format: string };
type BrowserBarcodeDetector = {
  detect: (source: ImageBitmap | HTMLVideoElement) => Promise<BarcodeDetection[]>;
};
type BrowserBarcodeDetectorConstructor = new (options?: {
  formats?: string[];
}) => BrowserBarcodeDetector;

const supportedFormats = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "qr_code"];

function getBarcodeDetector(): BrowserBarcodeDetectorConstructor | undefined {
  return (window as typeof window & { BarcodeDetector?: BrowserBarcodeDetectorConstructor })
    .BarcodeDetector;
}

/**
 * Uses browser camera and BarcodeDetector only after an explicit merchant action. It never writes
 * inventory or uploads an image until the merchant confirms the selected record and action.
 */
export function GroziVisionPage() {
  const { products, adjustStock, uploadProductImage, saveProduct } = useWorkspace();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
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
  const detectorAvailable = typeof window !== "undefined" && Boolean(getBarcodeDetector());

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
    setScanning(false);
  };

  useEffect(() => stopCamera, []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "This browser does not provide camera access. Upload a photo or enter a barcode instead.",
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
    } catch (error) {
      setCameraError(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Camera permission was denied. You can upload an image or enter a barcode manually."
          : "The camera could not be opened. Check that another app is not using it.",
      );
    }
  };

  const findProduct = (code: string) => {
    const cleaned = code.trim();
    setScannedCode(cleaned);
    const match = products.find(
      (product) => product.barcode === cleaned || product.sku === cleaned,
    );
    setSelectedProductId(match?.id ?? null);
    if (match) {
      toast.success(`Matched ${match.name}. Confirm any stock change below.`);
    } else if (cleaned) {
      toast.info(
        "This code is not in this store's inventory. Add the product manually from Inventory.",
      );
    }
  };

  const scanLiveFrame = async () => {
    const detectorConstructor = getBarcodeDetector();
    if (!detectorConstructor || !videoRef.current) {
      toast.info(
        "Live barcode scanning is not supported in this browser. Enter the barcode or upload an image.",
      );
      return;
    }
    setScanning(true);
    try {
      const detections = await new detectorConstructor({ formats: supportedFormats }).detect(
        videoRef.current,
      );
      const code = detections[0]?.rawValue;
      if (code) findProduct(code);
      else
        toast.info(
          "No supported barcode or QR code was detected. Hold the code steady and try again.",
        );
    } catch {
      toast.error(
        "The camera frame could not be scanned. Try a clearer frame or enter the code manually.",
      );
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
    toast.success("Photo captured locally. It has not been uploaded.");
  };

  const inspectUpload = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 8 * 1024 * 1024) {
      toast.error("Choose a PNG, JPEG, or WebP image smaller than 8 MB.");
      return;
    }
    setCapturedFile(file);
    void analyseShelfImage(file);
    const detectorConstructor = getBarcodeDetector();
    if (!detectorConstructor || !("createImageBitmap" in window)) {
      toast.info(
        "Photo ready for a confirmed product upload. Barcode detection is unavailable in this browser.",
      );
      return;
    }
    try {
      const image = await createImageBitmap(file);
      const detections = await new detectorConstructor({ formats: supportedFormats }).detect(image);
      image.close();
      if (detections[0]?.rawValue) findProduct(detections[0].rawValue);
      else toast.info("No supported barcode or QR code was found in this image.");
    } catch {
      toast.info("Photo ready for upload. Barcode detection could not read this image.");
    }
  };

  const analyseShelfImage = async (file: File) => {
    setAnalysingShelf(true);
    try {
      const url = URL.createObjectURL(file);
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("The selected image could not be decoded."));
        image.src = url;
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
      URL.revokeObjectURL(url);
    } catch (error) {
      setShelfGaps([]);
      toast.info(error instanceof Error ? error.message : "Shelf image could not be analysed.");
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
              <h2 className="font-bold text-brand-ink">Camera & barcode scanner</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Scan a registered barcode or QR code, then confirm the product and stock action.
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${cameraActive ? "bg-brand-mint text-brand-green" : "bg-muted text-muted-foreground"}`}
            >
              {cameraActive ? "● Camera active" : "Camera off"}
            </span>
          </div>

          <div className="relative mt-5 aspect-video overflow-hidden rounded-2xl bg-brand-ink">
            <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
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
                <Button variant="outline" onClick={capturePhoto}>
                  <Camera size={16} /> Capture photo
                </Button>
                <Button variant="outline" disabled={scanning} onClick={() => void scanLiveFrame()}>
                  <ScanBarcode size={16} /> {scanning ? "Scanning…" : "Scan code"}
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
          {!detectorAvailable && (
            <p className="mt-3 text-xs text-muted-foreground">
              Live barcode detection is not supplied by this browser. Camera capture and manual
              barcode lookup still work.
            </p>
          )}
          {capturedFile && (
            <div className="mt-4 rounded-xl border border-primary/20 bg-brand-soft/45 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-brand-ink">ShelfGuard local inspection</h3>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    A conservative image heuristic looks for large low-detail shelf regions. It is
                    not product recognition and does not update inventory.
                  </p>
                </div>
                <span className="shrink-0 text-xs font-bold text-primary">
                  {analysingShelf ? "Analysing…" : "Local only"}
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
                      No sufficiently clear empty shelf band was detected. Reframe and verify
                      visually.
                    </span>
                  )}
                </div>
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
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-semibold text-primary">
              <ImageUp size={15} /> Scan barcode from an image
              <input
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
                    {selectedProduct.barcode ?? "No barcode stored"}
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
            ) : (
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Scan or enter a code to find a product. Unknown codes are never guessed or added
                automatically.
              </p>
            )}
          </Card>

          <Card className="border-dashed">
            <h2 className="font-bold text-brand-ink">Invoice & expiry-label recognition</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              OCR and visual product recognition need an authorised server-side provider and secure
              image-retention policy. They are intentionally unavailable here until configured;
              GROZI will not invent extracted values.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
