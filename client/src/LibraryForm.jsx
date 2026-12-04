import React, { useState } from 'react';
import { api } from './api.js';

export const statuses = ['Pendiente', 'Jugando', 'Terminado'];

export function LibraryForm({ resource, entry, platforms, back, onSaved, onActivityWarning }) {
  const isGame = resource === 'games';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (isGame) fields.release_year = fields.release_year ? Number(fields.release_year) : null;

    setBusy(true);
    setError('');
    try {
      const path = entry ? `${resource}/${entry.id}` : resource;
      const saved = await api(path, { method: entry ? 'PUT' : 'POST', body: fields, onActivityWarning });
      onSaved(saved);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="surface edit-form" onSubmit={submit}>
      <fieldset disabled={busy}>
        {isGame ? (
          <>
            <label>Título<input name="title" required defaultValue={entry?.title} /></label>
            <label>Género<input name="genre" required defaultValue={entry?.genre} /></label>
            <label>Plataforma<select name="platform_id" required defaultValue={entry?.platform_id ?? ''}>
              <option value="" disabled>Selecciona una plataforma</option>
              {platforms.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select></label>
            <label>Estado<select name="status" defaultValue={entry?.status ?? 'Pendiente'}>
              {statuses.map((status) => <option key={status}>{status}</option>)}
            </select></label>
            <label>Año de lanzamiento<input name="release_year" type="number" min="1" max="9999" defaultValue={entry?.release_year ?? ''} /></label>
            <label className="full-width">Notas<textarea name="notes" rows="3" defaultValue={entry?.notes ?? ''} /></label>
          </>
        ) : <label>Nombre de la plataforma<input name="name" required defaultValue={entry?.name} /></label>}
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
      {isGame && !platforms.length && <p>Para registrar un juego, <a href="#plataformas/nueva">agrega una plataforma</a>.</p>}
      <div className="actions">
        <button className="button primary" disabled={busy || (isGame && !platforms.length)}>{busy ? 'Guardando…' : 'Guardar'}</button>
        <a className="button" href={back}>Cancelar</a>
      </div>
    </form>
  );
}

export function DeleteRecord({ resource, entry, onDeleted, onActivityWarning }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function remove() {
    setBusy(true);
    setError('');
    try {
      await api(`${resource}/${entry.id ?? entry._id}`, { method: 'DELETE', onActivityWarning });
      onDeleted();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  if (!confirm) return <button className="button danger" onClick={() => setConfirm(true)}>Eliminar</button>;
  return (
    <div className="delete-prompt">
      <p>¿Eliminar «{entry.title ?? entry.name}»?</p>
      <div className="actions">
        <button className="button danger" disabled={busy} onClick={remove}>{busy ? 'Eliminando…' : 'Confirmar eliminación'}</button>
        <button className="button" disabled={busy} onClick={() => { setConfirm(false); setError(''); }}>Cancelar</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
