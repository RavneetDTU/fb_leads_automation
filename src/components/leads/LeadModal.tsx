import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { get, patch, post } from '../../lib/api';
import { ALL_LEAD_STATUSES } from '../../lib/leadStatuses';
import {
  HEARING_LOSS_STAGES,
  STAFF_SERVICES,
  formatAppointmentSlot,
  formatTimestamp,
  matchStoreCalendars,
} from '../../lib/patient';
import type { CalendarResponse, LeadDetail, Note, LeadUpdate } from '../../types';
import { Modal } from '../ui/Modal';

import { Spinner, Skeleton } from '../ui/Spinner';
import { ErrorState, EmptyState } from '../ui/States';
import { LeadChatThread } from '../chat/LeadChatThread';

interface LeadModalProps {
  leadId: string;
  open: boolean;
  onClose: () => void;
}

const TABS = [
  { id: 'info', label: 'Basic Info' },
  { id: 'patient', label: 'Patient' },
  { id: 'notes', label: 'Notes' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'book', label: 'Book Appointment' },
] as const;

type LeadTab = (typeof TABS)[number]['id'];

export function LeadModal({ leadId, open, onClose }: LeadModalProps) {
  const [tab, setTab] = useState<LeadTab>('info');

  return (
    <Modal open={open} onClose={onClose} title="Edit Lead" subtitle="Update lead details" maxWidth="3xl" fill>
      <div className="flex border-b border-slate-200 px-6 shrink-0 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'border-brand-500 text-brand-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className={`flex-1 min-h-0 ${tab === 'whatsapp' ? 'flex flex-col' : 'overflow-y-auto px-6 py-4'}`}>
        {tab === 'info' && <BasicInfoTab leadId={leadId} />}
        {tab === 'patient' && <PatientTab leadId={leadId} />}
        {tab === 'notes' && <NotesTab leadId={leadId} />}
        {tab === 'whatsapp' && <LeadChatThread leadId={leadId} showIdentity={false} />}
        {tab === 'book' && <BookAppointmentTab leadId={leadId} />}
      </div>
    </Modal>
  );
}

// ── Tab 1: Basic Info ────────────────────────────────────────────────────────

function BasicInfoTab({ leadId }: { leadId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [showResubs, setShowResubs] = useState(false);

  const { data, isLoading, error, refetch } = useQuery<LeadDetail>({
    queryKey: ['lead', leadId],
    queryFn: () => get<LeadDetail>(`/api/leads/${leadId}`),
  });

  const [edits, setEdits] = useState<LeadUpdate>({});
  const [dirty, setDirty] = useState(false);

  const mutation = useMutation({
    mutationFn: (payload: LeadUpdate) =>
      patch<LeadDetail>(`/api/leads/${leadId}`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lead', leadId] });
      qc.invalidateQueries({ queryKey: ['leads'] });
      toast('success', 'Lead updated.');
      setDirty(false);
      setEdits({});
    },
    onError: (err: Error) => toast('error', `Failed to update: ${err.message}`),
  });

  function setField<K extends keyof LeadUpdate>(key: K, val: LeadUpdate[K]) {
    setEdits((prev) => ({ ...prev, [key]: val }));
    setDirty(true);
  }

  if (isLoading) return <div className="flex justify-center py-10"><Spinner size="md" /></div>;
  if (error) return <ErrorState message={(error as Error).message} onRetry={refetch} />;
  if (!data) return null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Full Name</label>
          <input
            className="input"
            value={edits.full_name ?? data.full_name}
            onChange={(e) => setField('full_name', e.target.value)}
          />
        </div>
        <div>
          <label className="label">Phone</label>
          <input className="input bg-slate-50 cursor-default" value={data.phone} readOnly />
        </div>
        <div>
          <label className="label">Email</label>
          <input
            className="input"
            type="email"
            value={edits.email ?? (data.email ?? '')}
            onChange={(e) => setField('email', e.target.value || null)}
          />
        </div>
        <div>
          <label className="label">Campaign</label>
          <input className="input bg-slate-50 cursor-default" value={data.campaign_name ?? '—'} readOnly />
        </div>
        <div>
          <label className="label">Branch</label>
          <input className="input bg-slate-50 cursor-default" value={data.branch ?? '—'} readOnly />
        </div>
        <div>
          <label className="label">City</label>
          <input className="input bg-slate-50 cursor-default" value={data.city ?? '—'} readOnly />
        </div>
        <div>
          <label className="label">Status</label>
          <select
            className="select"
            value={edits.status ?? data.status}
            onChange={(e) => setField('status', e.target.value as LeadDetail['status'])}
          >
            {ALL_LEAD_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Created</label>
          <input className="input bg-slate-50 cursor-default" value={format(new Date(data.created_at), 'MMM d, yyyy HH:mm')} readOnly />
        </div>
      </div>

      {/* Meta form fields */}
      {Object.keys(data.meta_form_fields).length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Form Responses</h3>
          <div className="bg-slate-50 rounded-xl border border-slate-200 divide-y divide-slate-200">
            {Object.entries(data.meta_form_fields).map(([key, val]) => (
              <div key={key} className="flex gap-3 px-4 py-2.5">
                <span className="text-xs text-slate-400 capitalize min-w-[120px] shrink-0">{key.replace(/_/g, ' ')}</span>
                <span className="text-xs text-slate-700 font-medium">{String(val)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Resubmission history */}
      {data.resubmission_history.length > 0 && (
        <div>
          <button
            onClick={() => setShowResubs((s) => !s)}
            className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wider hover:text-slate-700"
          >
            {showResubs ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            Resubmission History ({data.resubmission_history.length})
          </button>
          {showResubs && (
            <div className="mt-2 space-y-2">
              {data.resubmission_history.map((r) => (
                <div key={r.id} className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                  <div className="flex justify-between text-xs text-slate-600 mb-1">
                    <span className="font-medium">{r.meta_ad_name ?? 'Unknown Ad'}</span>
                    <span className="text-slate-400">{format(new Date(r.created_at), 'MMM d, yyyy HH:mm')}</span>
                  </div>
                  {Object.entries(r.meta_form_fields).map(([k, v]) => (
                    <div key={k} className="text-xs text-slate-500">
                      <span className="capitalize">{k.replace(/_/g, ' ')}</span>: <span className="text-slate-700">{String(v)}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Save */}
      {dirty && (
        <div className="flex justify-end pt-2">
          <button
            onClick={() => mutation.mutate(edits)}
            disabled={mutation.isPending}
            className="btn-primary"
          >
            {mutation.isPending ? <Spinner size="sm" /> : null}
            Save Changes
          </button>
        </div>
      )}
    </div>
  );
}

// ── Tab 2: Patient ───────────────────────────────────────────────────────────

function PatientTab({ leadId }: { leadId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery<LeadDetail>({
    queryKey: ['lead', leadId],
    queryFn: () => get<LeadDetail>(`/api/leads/${leadId}`),
  });
  const [edits, setEdits] = useState<Pick<LeadUpdate, 'age' | 'hearing_loss_stage'>>({});
  const [dirty, setDirty] = useState(false);

  const mutation = useMutation({
    mutationFn: (payload: LeadUpdate) => patch<LeadDetail>(`/api/leads/${leadId}`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lead', leadId] });
      qc.invalidateQueries({ queryKey: ['leads'] });
      qc.invalidateQueries({ queryKey: ['campaign-leads'] });
      toast('success', 'Lead updated.');
      setDirty(false);
      setEdits({});
    },
    onError: (err: Error) => toast('error', `Failed to update: ${err.message}`),
  });

  if (isLoading) return <div className="flex justify-center py-10"><Spinner size="md" /></div>;
  if (error) return <ErrorState message={(error as Error).message} onRetry={refetch} />;
  if (!data) return null;

  const ageValue = edits.age !== undefined ? edits.age : data.age;
  const stageValue = edits.hearing_loss_stage !== undefined ? edits.hearing_loss_stage : data.hearing_loss_stage;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Age</label>
          <input
            className="input"
            type="number"
            min={0}
            max={120}
            value={ageValue ?? ''}
            onChange={(e) => {
              const raw = e.target.value;
              setEdits((prev) => ({ ...prev, age: raw === '' ? null : Number(raw) }));
              setDirty(true);
            }}
          />
        </div>
        <div>
          <label className="label">Hearing Loss Stage</label>
          <select
            className="select"
            value={stageValue ?? ''}
            onChange={(e) => {
              setEdits((prev) => ({ ...prev, hearing_loss_stage: e.target.value || null }));
              setDirty(true);
            }}
          >
            <option value="">Select stage</option>
            {HEARING_LOSS_STAGES.map((stage) => (
              <option key={stage} value={stage}>{stage}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Booked at</label>
          <input
            className="input bg-slate-50 cursor-default"
            value={formatTimestamp(data.booked_at, '—')}
            readOnly
          />
        </div>
        <div>
          <label className="label">Appointment</label>
          <input
            className="input bg-slate-50 cursor-default"
            value={formatAppointmentSlot(data.appointment_datetime, '—')}
            readOnly
          />
        </div>
      </div>

      {dirty && (
        <div className="flex justify-end pt-2">
          <button
            onClick={() => mutation.mutate(edits)}
            disabled={mutation.isPending}
            className="btn-primary"
          >
            {mutation.isPending ? <Spinner size="sm" /> : null}
            Save Changes
          </button>
        </div>
      )}
    </div>
  );
}

function todayIso(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

function BookAppointmentTab({ leadId }: { leadId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery<LeadDetail>({
    queryKey: ['lead', leadId],
    queryFn: () => get<LeadDetail>(`/api/leads/${leadId}`),
  });
  const calendarsQuery = useQuery<CalendarResponse[]>({
    queryKey: ['calendars'],
    queryFn: () => get<CalendarResponse[]>('/api/calendars'),
  });
  const [storeId, setStoreId] = useState<number | ''>('');
  const [storeTouched, setStoreTouched] = useState(false);
  const [service, setService] = useState<string>(STAFF_SERVICES[0].key);
  const [date, setDate] = useState(todayIso);
  const [time, setTime] = useState('10:00');

  const connected = (calendarsQuery.data ?? []).filter((calendar) => calendar.is_connected);

  useEffect(() => {
    if (storeTouched || !data || !calendarsQuery.data) return;
    const matches = matchStoreCalendars(
      calendarsQuery.data.filter((calendar) => calendar.is_connected),
      data.branch,
    );
    if (matches.length === 1) setStoreId(matches[0].id);
  }, [calendarsQuery.data, data, storeTouched]);

  const mutation = useMutation({
    mutationFn: () =>
      post<LeadDetail>(`/api/leads/${leadId}/appointments`, {
        calendar_id: storeId,
        test_type: service,
        date,
        time,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lead', leadId] });
      qc.invalidateQueries({ queryKey: ['leads'] });
      qc.invalidateQueries({ queryKey: ['campaign-leads'] });
      const hasReminder = Boolean(data?.reminder_template_name?.trim());
      toast(
        'success',
        hasReminder
          ? 'Appointment booked.'
          : 'Appointment added to the store calendar. WhatsApp reminder will not be sent.',
      );
      setService(STAFF_SERVICES[0].key);
      setDate(todayIso());
      setTime('10:00');
    },
    onError: (err: Error) => toast('error', `Failed to book: ${err.message}`),
  });

  if (isLoading || calendarsQuery.isLoading) {
    return <div className="flex justify-center py-10"><Spinner size="md" /></div>;
  }
  if (error) return <ErrorState message={(error as Error).message} onRetry={refetch} />;
  if (calendarsQuery.error) {
    return <ErrorState message={(calendarsQuery.error as Error).message} onRetry={() => calendarsQuery.refetch()} />;
  }
  if (!data) return null;

  const hasReminder = Boolean(data.reminder_template_name?.trim());

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Full name</label>
          <input className="input bg-slate-50 cursor-default" value={data.full_name} readOnly />
        </div>
        <div>
          <label className="label">Phone</label>
          <input className="input bg-slate-50 cursor-default" value={data.phone} readOnly />
        </div>
        <div className="col-span-2">
          <label className="label">Campaign</label>
          <input className="input bg-slate-50 cursor-default" value={data.campaign_name ?? '—'} readOnly />
        </div>
        <div className="col-span-2">
          <label className="label">Store</label>
          <select
            className="select"
            value={storeId}
            onChange={(e) => {
              setStoreTouched(true);
              setStoreId(e.target.value ? Number(e.target.value) : '');
            }}
            disabled={connected.length === 0}
          >
            <option value="">Select a store</option>
            {connected.map((calendar) => (
              <option key={calendar.id} value={calendar.id}>
                {calendar.display_name}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-500 mt-1.5">
            {connected.length === 0
              ? 'Connect a store calendar before booking.'
              : "Times are in the store's local timezone (Africa/Johannesburg by default)."}
          </p>
        </div>
        <div className="col-span-2">
          <label className="label">Service</label>
          <select className="select" value={service} onChange={(e) => setService(e.target.value)}>
            {STAFF_SERVICES.map((item) => (
              <option key={item.key} value={item.key}>{item.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Date</label>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="label">Time</label>
          <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      </div>

      {!hasReminder && (
        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          This campaign has no reminder template. The appointment will still be added to the store calendar, and the day-before WhatsApp reminder will not be sent.
        </p>
      )}

      <div className="flex justify-end pt-2">
        <button
          onClick={() => mutation.mutate()}
          disabled={!storeId || !date || !time || mutation.isPending}
          className="btn-primary"
        >
          {mutation.isPending ? <Spinner size="sm" /> : null}
          Book appointment
        </button>
      </div>
    </div>
  );
}

// ── Tab 3: Notes ─────────────────────────────────────────────────────────────

function NotesTab({ leadId }: { leadId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [author, setAuthor] = useState('');
  const [body, setBody] = useState('');

  const { data: notes, isLoading, error, refetch } = useQuery<Note[]>({
    queryKey: ['notes', leadId],
    queryFn: () => get<Note[]>(`/api/leads/${leadId}/notes`),
  });

  const mutation = useMutation({
    mutationFn: () => post<Note>(`/api/leads/${leadId}/notes`, { author, body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notes', leadId] });
      setBody('');
      toast('success', 'Note saved.');
    },
    onError: (err: Error) => toast('error', `Failed to save note: ${err.message}`),
  });

  return (
    <div className="space-y-4">
      {/* Add note */}
      <div className="space-y-2">
        <input
          className="input"
          placeholder="Your name / email"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
        />
        <textarea
          className="input resize-none h-24"
          placeholder="Add a note…"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <div className="flex justify-end">
          <button
            onClick={() => mutation.mutate()}
            disabled={!author.trim() || !body.trim() || mutation.isPending}
            className="btn-primary"
          >
            {mutation.isPending ? <Spinner size="sm" /> : null}
            Save Note
          </button>
        </div>
      </div>

      {/* Notes list */}
      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}</div>
      ) : error ? (
        <ErrorState message={(error as Error).message} onRetry={refetch} />
      ) : (notes ?? []).length === 0 ? (
        <EmptyState title="No notes yet" description="Add the first note above." />
      ) : (
        <div className="space-y-3">
          {[...(notes ?? [])].reverse().map((note) => (
            <div key={note.id} className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="flex justify-between mb-1">
                <span className="text-xs font-medium text-slate-600">{note.author}</span>
                <span className="text-xs text-slate-400">{format(new Date(note.created_at), 'MMM d, yyyy HH:mm')}</span>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">{note.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

