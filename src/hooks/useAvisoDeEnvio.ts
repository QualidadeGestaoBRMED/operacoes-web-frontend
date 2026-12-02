import { useEffect } from "react";

/**
 * Avisa quem abriu o formulário (o modal) se ele está enviando, para o modal
 * não fechar no meio do envio (STC-1180): fechado, o erro de um envio que
 * falha (o 4G caiu no meio das fotos) não teria onde aparecer, e a pessoa
 * acharia que deu certo. Ao desmontar, o aviso volta para "não enviando".
 */
export function useAvisoDeEnvio(enviando: boolean, onEnviando?: (enviando: boolean) => void) {
  useEffect(() => {
    onEnviando?.(enviando);
  }, [enviando, onEnviando]);
  useEffect(() => () => onEnviando?.(false), [onEnviando]);
}
