import { useEffect, useState } from 'react';
import { whatsappUpdateSchema, type WhatsappConfig } from '@fa/shared';
import { useWhatsappConfig } from '../hooks/useCmsData';
import { useMutation } from '../hooks/useMutation';
import { whatsappApi } from '../lib/adminApi';
import { fieldError, parseWith, type FieldErrors } from '../lib/zodForm';
import { toastSuccess } from '../store/toastStore';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/ErrorState';
import { TextAreaField, TextField } from '../components/ui/FormField';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';

const SAMPLE_NAME = 'María Pérez';
const SAMPLE_CODE = 'K7M2QX';

/** Vista previa del encabezado con datos de ejemplo (misma sustitución que hace `buildQuoteMessage`). */
function previewHeader(template: string): string {
  return template.replaceAll('[cliente]', SAMPLE_NAME).replaceAll('[codigo]', SAMPLE_CODE).trim();
}

function WhatsappForm({ config, onSaved }: { config: WhatsappConfig; onSaved: () => void }) {
  const [phoneNumber, setPhoneNumber] = useState(config.phoneNumber);
  const [messageTemplate, setMessageTemplate] = useState(config.messageTemplate);
  const [errors, setErrors] = useState<FieldErrors>({});
  const { mutate, loading } = useMutation(whatsappApi.update);

  useEffect(() => {
    setPhoneNumber(config.phoneNumber);
    setMessageTemplate(config.messageTemplate);
  }, [config]);

  async function handleSave() {
    const parsed = parseWith(whatsappUpdateSchema, { phoneNumber: phoneNumber.replace(/\D/g, ''), messageTemplate });
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    if ((await mutate(parsed.data)) !== undefined) {
      toastSuccess('Configuración guardada');
      onSaved();
    }
  }

  return (
    <Section title="Mensaje de cotización" description="Lo que ve el cliente cuando envía su cotización por WhatsApp.">
      <TextField
        id="wa-phone"
        label="Número de WhatsApp"
        type="tel"
        inputMode="tel"
        placeholder="51987654321"
        hint="Solo dígitos, con el código de país (51 para Perú), sin +."
        value={phoneNumber}
        error={fieldError(errors, 'phoneNumber')}
        onChange={(e) => setPhoneNumber(e.target.value)}
      />
      <TextAreaField
        id="wa-template"
        label="Encabezado del mensaje"
        rows={3}
        maxLength={300}
        hint="Puedes usar [cliente] y [codigo]. Evita emojis: algunos celulares los muestran como “?”."
        value={messageTemplate}
        error={fieldError(errors, 'messageTemplate')}
        onChange={(e) => setMessageTemplate(e.target.value)}
      />
      <div className="rounded-md border border-dashed border-input bg-info-bg/60 p-3">
        <p className="text-xs font-bold uppercase tracking-wider text-info-fg">Así se verá (con datos de ejemplo)</p>
        <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{previewHeader(messageTemplate) || '—'}</p>
      </div>
      <Button variant="success" className="self-start" loading={loading} onClick={() => void handleSave()}>
        Guardar
      </Button>
    </Section>
  );
}

export default function WhatsappConfigPage() {
  const { data: config, loading, error, refetch } = useWhatsappConfig();
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title="WhatsApp" description="Número y mensaje con el que llegan las cotizaciones de la web." />
      {loading && !config && <Skeleton className="h-72 w-full" />}
      {error && <ErrorState message={error} onRetry={refetch} />}
      {config && <WhatsappForm config={config} onSaved={refetch} />}
    </div>
  );
}
