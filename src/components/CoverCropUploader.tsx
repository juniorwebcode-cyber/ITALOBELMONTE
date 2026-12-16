import { ChangeEvent, PointerEvent, useEffect, useRef, useState } from 'react';
import { Check, Loader2, Move, Upload, X, ZoomIn, ZoomOut } from 'lucide-react';
import { uploadImageWithResilience } from '../lib/storage';

interface CoverCropUploaderProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder: 'covers' | 'posts' | 'settings' | 'uploads';
  aspectRatio?: number; // e.g. 3/4 = 0.75 for covers, 16/9 = 1.777 for banners, 1 for logo
  aspectLabel?: string;
  cloudActive: boolean;
  helperText?: string;
}

export function CoverCropUploader({
  label,
  value,
  onChange,
  folder,
  aspectRatio = 3 / 4,
  aspectLabel = '3:4 (Capa)',
  cloudActive,
  helperText,
}: CoverCropUploaderProps) {
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState('imagem.jpg');
  const [naturalSize, setNaturalSize] = useState({ width: 1, height: 1 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  const handleFilePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setInfoMsg('');

    if (!file.type.startsWith('image/') && !/\.(jpe?g|png|webp|gif|avif)$/i.test(file.name)) {
      setErrorMsg('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const probe = new Image();
    probe.onload = () => {
      setNaturalSize({ width: probe.naturalWidth || 800, height: probe.naturalHeight || 1000 });
      setFileName(file.name.replace(/\.[^.]+$/, '') + '.jpg');
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setSourceUrl(objectUrl);
    };
    probe.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setErrorMsg('Não foi possível abrir esta imagem no navegador.');
    };
    probe.src = objectUrl;
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: offset.x,
      oy: offset.y,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset({
      x: Math.max(-240, Math.min(240, dragStartRef.current.ox + dx)),
      y: Math.max(-240, Math.min(240, dragStartRef.current.oy + dy)),
    });
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const handleConfirmCropAndUpload = async () => {
    if (!sourceUrl || !frameRef.current) return;
    setUploading(true);
    setProgress(5);
    setErrorMsg('');

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Falha ao processar recorte.'));
        el.src = sourceUrl;
      });

      const outWidth = aspectRatio >= 1 ? 1200 : 900;
      const outHeight = Math.round(outWidth / aspectRatio);

      const canvas = document.createElement('canvas');
      canvas.width = outWidth;
      canvas.height = outHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas indisponível.');

      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, outWidth, outHeight);

      // Cover scale matching preview container
      const previewRect = frameRef.current.getBoundingClientRect();
      const baseScale = Math.max(outWidth / img.width, outHeight / img.height);
      const effectiveScale = baseScale * zoom;

      const drawW = img.width * effectiveScale;
      const drawH = img.height * effectiveScale;

      const ratioToCanvas = outWidth / Math.max(1, previewRect.width);
      const drawX = (outWidth - drawW) / 2 + offset.x * ratioToCanvas;
      const drawY = (outHeight - drawH) / 2 + offset.y * ratioToCanvas;

      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Falha ao gerar imagem recortada.'))),
          'image/jpeg',
          0.88
        );
      });

      const result = await uploadImageWithResilience(
        blob,
        folder,
        fileName,
        cloudActive,
        (pct) => setProgress(pct)
      );

      onChange(result.url);
      setInfoMsg(
        result.usedFallback
          ? 'Imagem recortada, comprimida e salva diretamente com segurança.'
          : result.provider === 'vercel-blob'
          ? 'Imagem recortada, comprimida e enviada ao Vercel Blob.'
          : 'Imagem recortada, comprimida e salva no Storage.'
      );
      setSourceUrl(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao processar a imagem.');
    } finally {
      setUploading(false);
      setProgress(null);
    }
  };

  // Compute preview base scale ratio so image always covers the crop box at zoom=1
  const frameAspect = aspectRatio;
  const imgAspect = naturalSize.width / Math.max(1, naturalSize.height);
  const coverStyle =
    imgAspect > frameAspect
      ? { height: '100%', width: 'auto', maxWidth: 'none' }
      : { width: '100%', height: 'auto', maxWidth: 'none' };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-medium text-[#D6D3CD]">{label}</label>
        <label className="btn-obsidian inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#F2EFE9] cursor-pointer">
          <Upload className="w-3.5 h-3.5 text-[#D4404A]" />
          <span>Subir e recortar ({aspectLabel})</span>
          <input
            type="file"
            accept="image/*"
            onChange={handleFilePick}
            className="sr-only"
          />
        </label>
      </div>

      {helperText && <p className="text-[11px] text-[#A6A39B]">{helperText}</p>}

      <div className="flex items-start gap-3">
        {value ? (
          <div
            className="w-16 shrink-0 rounded-lg border border-[#242632] bg-[#050507] overflow-hidden"
            style={{ aspectRatio: String(aspectRatio) }}
          >
            <img
              src={value}
              alt={label}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        ) : null}

        <input
          type="text"
          maxLength={450000}
          value={value.startsWith('data:image/') ? '[Imagem carregada do dispositivo]' : value}
          onChange={(e) => {
            if (!e.target.value.startsWith('[Imagem')) {
              onChange(e.target.value);
            }
          }}
          className="flex-1 h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-xs text-[#F2EFE9] placeholder:text-[#7D7A72]"
          placeholder="URL da imagem ou suba pelo dispositivo acima"
        />

        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Limpar imagem"
            className="btn-obsidian h-10 px-3 text-xs text-[#B8B4AC] hover:text-[#F87171] cursor-pointer"
          >
            Limpar
          </button>
        )}
      </div>

      {infoMsg && <p className="text-xs text-[#4ADE80]">{infoMsg}</p>}
      {errorMsg && <p className="text-xs text-[#F87171]">{errorMsg}</p>}

      {/* Interactive Touch + Mouse Cropper Modal */}
      {sourceUrl && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/88 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#262832] bg-[#0B0C10] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-2xl text-[#F2EFE9]">Ajustar Enquadramento</h3>
                <p className="text-xs text-[#B5B2AA]">
                  Arraste a imagem e ajuste o zoom na proporção {aspectLabel}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSourceUrl(null)}
                aria-label="Cancelar recorte"
                className="btn-obsidian w-9 h-9 flex items-center justify-center text-[#D6D3CD] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex justify-center">
              <div
                ref={frameRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{ aspectRatio: String(aspectRatio) }}
                className="relative w-full max-w-[260px] max-h-[340px] rounded-xl border-2 border-[#9E1B24] bg-[#050507] overflow-hidden touch-none cursor-grab active:cursor-grabbing select-none flex items-center justify-center"
              >
                <img
                  src={sourceUrl}
                  alt="Prévia de recorte"
                  draggable={false}
                  style={{
                    ...coverStyle,
                    transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                  }}
                  className="pointer-events-none select-none"
                />
                <div className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 px-2 py-1 rounded bg-black/75 text-[10px] text-[#E5E2DC]">
                  <Move className="w-3 h-3" />
                  <span>Arraste</span>
                </div>
              </div>
            </div>

            {/* Zoom slider */}
            <div className="flex items-center gap-3 px-1">
              <ZoomOut className="w-4 h-4 text-[#A6A39B] shrink-0" />
              <input
                type="range"
                min={1}
                max={2.8}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                aria-label="Zoom da imagem"
                className="w-full accent-[#9E1B24]"
              />
              <ZoomIn className="w-4 h-4 text-[#A6A39B] shrink-0" />
            </div>

            {progress !== null && (
              <div className="h-1.5 w-full rounded bg-[#181920] overflow-hidden">
                <div
                  className="h-full bg-[#9E1B24] transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSourceUrl(null)}
                disabled={uploading}
                className="btn-obsidian px-4 py-2.5 text-xs text-[#D6D3CD] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCropAndUpload()}
                disabled={uploading}
                className="btn-crimson inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-[#F2EFE9] cursor-pointer disabled:opacity-60"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Aplicando...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Aplicar corte e salvar</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
