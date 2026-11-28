import { useState } from 'react';
import {
  CUSTOMER_TYPES,
  customerSchema,
  customerUpdateSchema,
  type Customer,
  type CustomerInput,
  type CustomerType,
  type CustomerUpdateInput,
} from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { customersApi } from '../../lib/customersApi';
import { fieldError, parseWith, type FieldErrors } from '../../lib/zodForm';
import { toastSuccess } from '../../store/toastStore';
import { FormDialog } from '../ui/FormDialog';
import { TextAreaField, TextField } from '../ui/FormField';
import { Select } from '../ui/Select';

export const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = {
  persona: 'Persona',
  empresa: 'Empresa',
  colegio: 'Colegio',
  equipo: 'Equipo deportivo',
};

const TYPE_OPTIONS = CUSTOMER_TYPES.map((value) => ({ value, label: CUSTOMER_TYPE_LABELS[value] }));

interface CustomerFormDialogProps {
  /** `null` = cliente nuevo. */
  customer: Customer | null;
  onClose: () => void;
  onSaved: (customer: Customer) => void;
}

/** Alta/edición de un cliente (CRM básico). */
export function CustomerFormDialog({ customer, onClose, onSaved }: CustomerFormDialogProps) {
  const [name, setName] = useState(customer?.name ?? '');
  const [type, setType] = useState<CustomerType>(customer?.type ?? 'persona');
  const [phone, setPhone] = useState(customer?.phone ?? '');
  const [documentNumber, setDocumentNumber] = useState(customer?.documentNumber ?? '');
  const [organization, setOrganization] = useState(customer?.organization ?? '');
  const [notes, setNotes] = useState(customer?.notes ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});

  const { mutate, loading } = useMutation((body: CustomerInput | CustomerUpdateInput) =>
    customer ? customersApi.update(customer.id, body as CustomerUpdateInput) : customersApi.create(body as CustomerInput),
  );

  async function handleSubmit() {
    const raw = { name, type, phone, documentNumber, organization, notes };
    const parsed = customer ? parseWith(customerUpdateSchema, raw) : parseWith(customerSchema, raw);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    const saved = await mutate(parsed.data);
    if (saved) {
      toastSuccess(customer ? 'Cliente actualizado' : 'Cliente creado');
      onSaved(saved);
      onClose();
    }
  }

  return (
    <FormDialog
      open
      title={customer ? 'Editar cliente' : 'Nuevo cliente'}
      submitLabel={customer ? 'Guardar cambios' : 'Crear cliente'}
      saving={loading}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <TextField id="cust-name" label="Nombre" required autoComplete="off" value={name} error={fieldError(errors, 'name')} onChange={(e) => setName(e.target.value)} />
      <Select label="Tipo" value={type} onValueChange={(v) => setType(v as CustomerType)} options={TYPE_OPTIONS} />
      <TextField id="cust-phone" label="Teléfono / WhatsApp" type="tel" inputMode="tel" autoComplete="off" value={phone} error={fieldError(errors, 'phone')} onChange={(e) => setPhone(e.target.value)} />
      <TextField
        id="cust-doc"
        label="DNI o RUC"
        inputMode="numeric"
        maxLength={11}
        hint="8 dígitos (DNI) o 11 (RUC). Sale en la nota de venta."
        value={documentNumber}
        error={fieldError(errors, 'documentNumber')}
        onChange={(e) => setDocumentNumber(e.target.value.replace(/\D/g, ''))}
      />
      <TextField id="cust-org" label="Empresa, colegio o equipo" value={organization} error={fieldError(errors, 'organization')} onChange={(e) => setOrganization(e.target.value)} />
      <TextAreaField id="cust-notes" label="Notas" rows={3} value={notes} error={fieldError(errors, 'notes')} onChange={(e) => setNotes(e.target.value)} />
    </FormDialog>
  );
}
