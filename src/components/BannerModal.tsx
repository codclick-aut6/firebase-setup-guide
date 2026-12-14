import React, { useEffect, useState } from 'react';
import { useLayoutSettings } from '@/hooks/useLayoutSettings';
import { Button } from '@/components/ui/button';
import { ExternalLink } from 'lucide-react';
import { type BannerModalPayload, safeBannerUrl, splitBannerLinks } from '@/utils/bannerModalContent';
export type { BannerModalPayload } from '@/utils/bannerModalContent';

export const BANNER_MODAL_EVENT = 'banner-modal-open';

export const openBannerModal = (payload: BannerModalPayload) => {
  window.dispatchEvent(new CustomEvent<BannerModalPayload>(BANNER_MODAL_EVENT, { detail: payload }));
};

const BannerModal: React.FC = () => {
  const { settings } = useLayoutSettings();
  const [payload, setPayload] = useState<BannerModalPayload | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<BannerModalPayload>).detail || {};
      setPayload(detail);
    };
    window.addEventListener(BANNER_MODAL_EVENT, handler as EventListener);
    return () => window.removeEventListener(BANNER_MODAL_EVENT, handler as EventListener);
  }, []);

  useEffect(() => {
    if (payload) {
      const original = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = original;
      };
    }
  }, [payload]);

  if (!payload) return null;

  const close = () => setPayload(null);
  const actionUrl = safeBannerUrl(payload.botaoUrl || '');
  const newPage = payload.botaoDestino !== 'same_page';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-foreground/70 p-0 sm:p-6">
      <div role="dialog" aria-modal="true" aria-label="Promoção" className="relative flex h-full w-full max-w-lg flex-col overflow-hidden bg-background sm:h-auto sm:max-h-[90vh] sm:rounded-lg sm:shadow-xl">
        <div className="flex-1 overflow-y-auto">
          {payload.imagem && (
            <img
              src={payload.imagem}
              alt="Imagem promocional"
              className="w-full object-cover"
              style={{ aspectRatio: '2 / 1' }}
            />
          )}
          {payload.texto && (
            <div className="whitespace-pre-wrap break-words p-5 text-sm leading-relaxed text-foreground">
              {splitBannerLinks(payload.texto).map((part, index) => part.href ? (
                <a key={index} href={part.href} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4 hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                  {part.text}
                </a>
              ) : <React.Fragment key={index}>{part.text}</React.Fragment>)}
            </div>
          )}
        </div>
        <div className="space-y-3 border-t p-4">
          {actionUrl && (
            <Button asChild className="h-auto min-h-11 w-full whitespace-normal break-words py-3 text-base" style={{ backgroundColor: settings.cor_botoes, color: settings.cor_fonte_botoes }}>
              <a href={actionUrl} target={newPage ? '_blank' : undefined} rel={newPage ? 'noopener noreferrer' : undefined}>
                <span className="min-w-0">{payload.botaoTexto?.trim() || 'Acessar'}</span>
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            </Button>
          )}
          <Button
            type="button"
            onClick={close}
            variant={actionUrl ? 'outline' : 'default'}
            className="h-auto min-h-11 w-full py-3 text-base font-semibold transition-opacity hover:opacity-90"
            style={actionUrl ? undefined : { backgroundColor: settings.cor_botoes, color: settings.cor_fonte_botoes }}
          >
            Fechar
          </Button>
        </div>
      </div>
    </div>
  );
};

export default BannerModal;
