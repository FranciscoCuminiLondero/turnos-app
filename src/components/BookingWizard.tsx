import { useMemo, useState } from 'react';

// Flujo de reserva progresiva de 4 pasos — docs/USER-FLOWS.md "C. Reserva
// progresiva de cuatro pasos" y docs/UX-UI.md (indicador de ficha 01→04,
// la confirmación final "es" el ticket). Vuelve a montarse después de un
// ida y vuelta a /login o /registro con la selección ya hecha codificada
// en la URL (ver [slug]/reservar.astro), así nunca se pierde lo elegido.

interface Service {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  price_amount: number | null;
  price_currency: string | null;
}

interface Professional {
  id: string;
  display_name: string;
  service_ids: string[];
}

interface Props {
  slug: string;
  services: Service[];
  professionals: Professional[];
  isLoggedIn: boolean;
  prefillName: string;
  prefillPhone: string;
  initialServiceId?: string;
  initialProfessionalId?: string; // id puntual o "cualquiera"
  initialStartsAt?: string;
}

type Resultado = {
  booking_id: string;
  ticket_number: number;
  starts_at: string;
  ends_at: string;
  service_name: string;
  price_amount: number | null;
  price_currency: string | null;
};

function money(amount: number | null, currency: string | null) {
  if (amount == null) return null;
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: currency || 'ARS', maximumFractionDigits: 0 }).format(amount);
}

function buildReturnUrl(slug: string, serviceId: string, professionalId: string, startsAt: string) {
  const params = new URLSearchParams({ service: serviceId, professional: professionalId, start: startsAt });
  return `/${slug}/reservar?${params.toString()}`;
}

export default function BookingWizard({
  slug,
  services,
  professionals,
  isLoggedIn,
  prefillName,
  prefillPhone,
  initialServiceId,
  initialProfessionalId,
  initialStartsAt,
}: Props) {
  const servicioInicialValido = !!initialServiceId && services.some((s) => s.id === initialServiceId);
  const initialStep = servicioInicialValido && initialProfessionalId && initialStartsAt ? 4 : servicioInicialValido ? 2 : 1;
  const [step, setStep] = useState(initialStep);
  const [serviceId, setServiceId] = useState(initialServiceId ?? '');
  const [professionalId, setProfessionalId] = useState(initialProfessionalId ?? ''); // '' = sin elegir, 'cualquiera' = cualquiera
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [slots, setSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [startsAt, setStartsAt] = useState(initialStartsAt ?? '');
  const [fullName, setFullName] = useState(prefillName);
  const [phone, setPhone] = useState(prefillPhone);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);

  const selectedService = services.find((s) => s.id === serviceId) ?? null;
  const professionalesElegibles = useMemo(
    () => professionals.filter((p) => p.service_ids.includes(serviceId)),
    [professionals, serviceId]
  );
  const selectedProfessionalName =
    professionalId === 'cualquiera' ? 'Cualquier profesional disponible' : professionalesElegibles.find((p) => p.id === professionalId)?.display_name ?? '';

  async function cargarHorarios(nuevaFecha: string) {
    setLoadingSlots(true);
    setError(null);
    try {
      const params = new URLSearchParams({ service: serviceId, date: nuevaFecha });
      if (professionalId) params.set('professional', professionalId);
      const res = await fetch(`/api/public/${slug}/disponibilidad?${params.toString()}`);
      const data = await res.json();
      setSlots(data.slots ?? []);
    } catch {
      setError('No pudimos cargar los horarios. Probá de nuevo.');
    } finally {
      setLoadingSlots(false);
    }
  }

  function irAPaso3() {
    setStep(3);
    cargarHorarios(date);
  }

  function elegirFecha(nuevaFecha: string) {
    setDate(nuevaFecha);
    setStartsAt('');
    cargarHorarios(nuevaFecha);
  }

  async function confirmar() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/public/${slug}/reservar`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          service_id: serviceId,
          professional_id: professionalId === 'cualquiera' ? null : professionalId,
          starts_at: startsAt,
          customer_full_name: fullName,
          customer_phone: phone || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'No se pudo confirmar la reserva');
        if (res.status === 409) {
          // el horario se ocupó justo antes: volvemos al paso 3 a elegir otro
          setStep(3);
          cargarHorarios(date);
        }
        return;
      }
      setResultado(data);
    } catch {
      setError('No pudimos confirmar la reserva. Probá de nuevo.');
    } finally {
      setSubmitting(false);
    }
  }

  if (resultado) {
    return (
      <div className="hero-sello p-6 text-center space-y-4">
        <p className="font-ficha text-xs uppercase tracking-wide text-white/70">Turno confirmado</p>
        <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-white/15 text-white font-ficha text-4xl font-bold">
          {resultado.ticket_number}
        </div>
        <div className="font-ficha text-sm space-y-1 text-white/90">
          <p>{resultado.service_name}</p>
          <p>{new Date(resultado.starts_at).toLocaleString('es-AR', { dateStyle: 'full', timeStyle: 'short' })}</p>
          {money(resultado.price_amount, resultado.price_currency) && <p>{money(resultado.price_amount, resultado.price_currency)}</p>}
        </div>
        <p className="text-sm text-white/70">Te enviamos los detalles y el enlace de cancelación por email.</p>
        <a href={`/${slug}`} className="inline-block bg-white text-tinta font-semibold rounded-full px-6 py-3">Volver al inicio</a>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 font-ficha text-xs">
        {[1, 2, 3, 4].map((n) => (
          <span
            key={n}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
              n <= step ? 'bg-sello text-white' : 'bg-carbonico/60 text-tinta/50'
            }`}
          >
            {String(n).padStart(2, '0')}
          </span>
        ))}
      </div>

      {error && <p className="text-sm text-sello bg-[#F7E9E6] rounded-2xl px-4 py-3">{error}</p>}

      {step === 1 && (
        <section className="space-y-3">
          <h2 className="text-lg">Elegí un servicio</h2>
          <ul className="space-y-2">
            {services.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="w-full text-left card px-4 py-4 hover:shadow-md transition-shadow"
                  onClick={() => {
                    setServiceId(s.id);
                    setProfessionalId('');
                    setStep(2);
                  }}
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0 break-words">{s.name}</span>
                    <span className="font-ficha text-sm whitespace-nowrap shrink-0">
                      {s.duration_minutes}min{money(s.price_amount, s.price_currency) && ` · ${money(s.price_amount, s.price_currency)}`}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {step === 2 && (
        <section className="space-y-3">
          <h2 className="text-lg">Elegí un profesional</h2>
          <ul className="space-y-2">
            <li>
              <button
                type="button"
                className="w-full text-left card px-4 py-4 hover:shadow-md transition-shadow"
                onClick={() => {
                  setProfessionalId('cualquiera');
                  irAPaso3();
                }}
              >
                Cualquier profesional disponible
              </button>
            </li>
            {professionalesElegibles.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="w-full text-left card px-4 py-4 hover:shadow-md transition-shadow"
                  onClick={() => {
                    setProfessionalId(p.id);
                    irAPaso3();
                  }}
                >
                  {p.display_name}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="text-sm underline" onClick={() => setStep(1)}>Atrás</button>
        </section>
      )}

      {step === 3 && (
        <section className="space-y-3">
          <h2 className="text-lg">Elegí fecha y horario</h2>
          <input
            type="date"
            value={date}
            min={new Date().toISOString().slice(0, 10)}
            className="border border-kraft/70 rounded-2xl px-4 py-3 bg-white"
            onChange={(e) => elegirFecha(e.target.value)}
          />
          {loadingSlots ? (
            <p className="text-sm text-tinta/60">Buscando horarios…</p>
          ) : slots.length === 0 ? (
            <p className="text-sm text-tinta/60">No hay horarios disponibles ese día. Probá otra fecha.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {slots.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`font-ficha text-sm rounded-full px-4 py-3 min-w-[4.5rem] text-center transition-colors ${
                    startsAt === s ? 'bg-tinta text-papel' : 'bg-carbonico/50 text-tinta hover:bg-carbonico'
                  }`}
                  onClick={() => {
                    setStartsAt(s);
                    setStep(4);
                  }}
                >
                  {new Date(s).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}
                </button>
              ))}
            </div>
          )}
          <button type="button" className="text-sm underline" onClick={() => setStep(2)}>Atrás</button>
        </section>
      )}

      {step === 4 && selectedService && startsAt && (
        <section className="space-y-4">
          <h2 className="text-lg">Confirmá tu turno</h2>
          <div className="font-ficha text-sm card px-4 py-4 space-y-1">
            <p>{selectedService.name}</p>
            <p>{selectedProfessionalName}</p>
            <p>{new Date(startsAt).toLocaleString('es-AR', { dateStyle: 'full', timeStyle: 'short' })}</p>
            {money(selectedService.price_amount, selectedService.price_currency) && <p>{money(selectedService.price_amount, selectedService.price_currency)}</p>}
          </div>

          {isLoggedIn ? (
            <div className="space-y-3">
              <div>
                <label className="block text-sm mb-1">Nombre</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  minLength={2}
                  className="w-full border border-kraft/70 rounded-2xl px-4 py-3 bg-white"
                />
              </div>
              <div>
                <label className="block text-sm mb-1">Teléfono (opcional)</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full border border-kraft/70 rounded-2xl px-4 py-3 bg-white" />
              </div>
              <button type="button" className="btn-sello w-full" disabled={submitting || fullName.trim().length < 2} onClick={confirmar}>
                {submitting ? 'Confirmando…' : 'Confirmar turno'}
              </button>
            </div>
          ) : (
            <div className="space-y-3 text-sm">
              <p className="text-tinta/70">Para confirmar necesitás una cuenta en Tu Turno — es la misma que usás para ver y cancelar tus turnos después.</p>
              <div className="flex gap-3">
                <a className="btn-tinta flex-1 text-center" href={`/login?next=${encodeURIComponent(buildReturnUrl(slug, serviceId, professionalId, startsAt))}`}>
                  Ya tengo cuenta
                </a>
                <a className="btn-sello flex-1 text-center" href={`/registro?next=${encodeURIComponent(buildReturnUrl(slug, serviceId, professionalId, startsAt))}`}>
                  Crear cuenta
                </a>
              </div>
            </div>
          )}

          <button type="button" className="text-sm underline" onClick={() => setStep(3)}>Atrás</button>
        </section>
      )}
    </div>
  );
}
