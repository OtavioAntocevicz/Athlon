import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Copy, QrCode } from "lucide-react";
import { gerarPixCopiaECola } from "@/lib/pix";
import { copyTextWithToast } from "@/lib/copy-with-toast";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

type PixPagamentoProps = {
  chave: string;
  valorCentavos: number;
  recebedor: string | null;
  txid?: string;
};

/**
 * Pagamento por Pix: "copia e cola" já com o valor (o aluno cola no banco),
 * QR Code para pagar de outro aparelho e a chave pura como alternativa.
 */
export function PixPagamento({ chave, valorCentavos, recebedor, txid }: PixPagamentoProps) {
  const { toast } = useToast();
  const [mostrarQr, setMostrarQr] = useState(false);
  const [qr, setQr] = useState<string | null>(null);

  const codigo = useMemo(
    () => gerarPixCopiaECola({ chave, valorCentavos, recebedor: recebedor ?? "ATHLON", txid }),
    [chave, valorCentavos, recebedor, txid],
  );

  useEffect(() => {
    if (!mostrarQr || qr) return;
    QRCode.toDataURL(codigo, { margin: 1, width: 240, color: { dark: "#24160F", light: "#FFFFFF" } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [mostrarQr, qr, codigo]);

  return (
    <div className="space-y-2.5">
      <Button
        variant="accent"
        size="lg"
        onClick={() => void copyTextWithToast(codigo, toast, "Pix copia e cola copiado. Cole no app do banco.")}
      >
        <Copy className="h-[18px] w-[18px]" strokeWidth={2.4} /> Copiar Pix copia e cola
      </Button>
      <div className="grid grid-cols-2 gap-2.5">
        <Button variant="secondary" onClick={() => setMostrarQr((v) => !v)} aria-expanded={mostrarQr}>
          <QrCode className="h-4 w-4" /> {mostrarQr ? "Esconder QR" : "Ver QR Code"}
        </Button>
        <Button
          variant="secondary"
          onClick={() => void copyTextWithToast(chave, toast, "Chave Pix copiada")}
        >
          Copiar só a chave
        </Button>
      </div>
      {mostrarQr && (
        <div className="flex flex-col items-center gap-2 rounded-[18px] bg-background p-4">
          {qr ? (
            <img src={qr} alt="QR Code do Pix com o valor da mensalidade" className="h-52 w-52 rounded-lg bg-white" />
          ) : (
            <div className="h-52 w-52 animate-pulse rounded-lg bg-muted" />
          )}
          <p className="text-center text-xs text-muted-foreground">
            Escaneie com o app do banco em outro aparelho. O valor já vem preenchido.
          </p>
        </div>
      )}
    </div>
  );
}
