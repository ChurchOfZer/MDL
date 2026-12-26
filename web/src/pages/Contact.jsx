import { useState } from 'react';
import { api } from '../lib/api.js';
import { useForm, useTitle } from '../lib/hooks.js';
import { useSession } from '../lib/session.jsx';
import { Button, Field, Notice, PageHeader } from '../components/ui.jsx';
import { PageSpinner } from '../components/Layout.jsx';
import { Icon } from '../components/Icon.jsx';

/** The contact form, linked from the footer: the message is emailed to the administrators. */
export default function Contact() {
  const { user, loading } = useSession();
  useTitle('Contact');
  if (loading) return <PageSpinner />;
  return (
    <div className="page max-w-3xl">
      <PageHeader eyebrow="Nous écrire" title="Contact">
        Une question, une remarque, une proposition ? Votre message arrive directement aux administrateurs du site.
      </PageHeader>
      <div className="card p-6 sm:p-8"><ContactForm user={user} /></div>
    </div>
  );
}

function ContactForm({ user }) {
  const [sentTo, setSentTo] = useState('');
  const { field, errors, busy, message, submit, values, setValues } = useForm({
    name: user ? `${user.first_name} ${user.last_name}` : '', email: user?.email || '', message: '', leave_empty: '',
  });
  const send = submit(async (v) => {
    await api('/contact', { method: 'POST', body: v });
    setSentTo(v.email.trim());
    setValues((s) => ({ ...s, message: '' }));
  });

  if (sentTo) {
    return (
      <div className="rise flex flex-col items-start" role="status">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success"><Icon name="check" size={24} /></span>
        <h2 className="mt-5 text-2xl font-bold">Message envoyé</h2>
        <p className="mt-2 max-w-lg break-words text-muted">Merci ! Si votre message appelle une réponse, elle vous parviendra à {sentTo}.</p>
        <Button variant="secondary" className="mt-6" onClick={() => setSentTo('')}>Écrire un autre message</Button>
      </div>
    );
  }
  return (
    <form onSubmit={send} className="space-y-5" noValidate>
      {message && <Notice tone="error">{message}</Notice>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Votre nom" error={errors.name} htmlFor="name"><input className="input" autoComplete="name" maxLength={100} {...field('name')} /></Field>
        <Field label="Votre adresse email" error={errors.email} htmlFor="email" hint="Pour vous répondre, rien d'autre."><input className="input" type="email" autoComplete="email" {...field('email')} /></Field>
      </div>
      <Field label="Votre message" error={errors.message} htmlFor="message" hint={values.message.length > 4500 ? `${values.message.length} caractères sur 5000` : null}>
        <textarea className="input min-h-48" maxLength={5000} {...field('message')} />
      </Field>
      {/* Out of sight: filled in only by spam programs. */}
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label htmlFor="leave_empty">Laissez ce champ vide</label>
        <input tabIndex={-1} autoComplete="off" {...field('leave_empty')} />
      </div>
      <Button type="submit" size="lg" busy={busy} iconRight={busy ? undefined : 'send'}>Envoyer</Button>
    </form>
  );
}
