import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import { DeleteRecord } from './LibraryForm.jsx';
import { EmptyState, LoadingState } from './Feedback.jsx';

export function useRead(path) {
  const [result, setResult] = useState({ data: null, error: '' });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
    api(path, { signal }).then((data) => {
      if (!controller.signal.aborted) setResult({ data, error: '' });
    }).catch((error) => {
      if (!controller.signal.aborted) setResult({ data: null, error: error.message });
    });
    return () => controller.abort();
  }, [path, version]);

  function reload() {
    setResult({ data: null, error: '' });
    setVersion((value) => value + 1);
  }

  return { ...result, reload };
}

export function ReadStatus({ error, reload }) {
  if (!error) return <LoadingState label="Cargando actividad y reseñas…" />;
  return (
    <div className="empty" role="alert">
      <p>{error}</p>
      <button className="button" onClick={reload}>Reintentar</button>
    </div>
  );
}

const dateFormat = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
const activityLabels = new Map([
  ['GAME_CREATED', 'Juego agregado'],
  ['GAME_UPDATED', 'Juego editado'],
  ['GAME_DELETED', 'Juego eliminado'],
  ['STATUS_CHANGED', 'Cambio de estado'],
]);

export function DocumentList({ resource, entries, games, onEdit, onDeleted }) {
  const isReview = resource === 'reviews';
  if (!entries.length) return <EmptyState icon={isReview ? 'reviews' : 'history'}
    title={isReview ? 'Todavía no hay reseñas' : 'Todavía no hay actividad registrada'} />;
  return (
    <ul className={isReview ? 'records reviews' : 'records reviews timeline'}>
      {entries.map((entry) => {
        const game = games?.find(({ id }) => String(id) === entry.gameId);
        return (
          <li key={entry._id}>
            <div className="document-summary">
              {isReview ? (
                <strong className="rating rating-display">
                  <span aria-hidden="true">{'★'.repeat(entry.rating)}{'☆'.repeat(5 - entry.rating)}</span>
                  <span>{entry.rating} de 5</span>
                </strong>
              ) : <strong>{activityLabels.get(entry.action) ?? entry.action}</strong>}
              {game && <a href={`#biblioteca/${game.id}`}>{game.title}</a>}
              {games && !game && entry.gameId && <span>Juego #{entry.gameId}</span>}
              <time dateTime={entry.createdAt}>{dateFormat.format(new Date(entry.createdAt))}</time>
            </div>
            <p>{isReview ? entry.comment : entry.description}</p>
            {onEdit && <div className="actions">
              <button className="button" onClick={() => onEdit(entry)}>Editar</button>
              <DeleteRecord resource={resource} entry={{ ...entry, title: isReview ? 'Reseña' : entry.action }} onDeleted={onDeleted} />
            </div>}
          </li>
        );
      })}
    </ul>
  );
}

function DocumentForm({ resource, entry, games, onClose, onSaved }) {
  const isReview = resource === 'reviews';
  const [rating, setRating] = useState(entry?.rating ?? 5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const gameUnavailable = entry?.gameId && !games.some(({ id }) => String(id) === entry.gameId);

  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (isReview) fields.rating = Number(fields.rating);
    else if (entry?.metadata) fields.metadata = entry.metadata;

    setBusy(true);
    setError('');
    try {
      await api(entry ? `${resource}/${entry._id}` : resource, { method: entry ? 'PUT' : 'POST', body: fields });
      onSaved();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="surface edit-form" onSubmit={submit}>
      <h2>{entry ? 'Editar' : 'Registrar'} {isReview ? 'reseña' : 'actividad'}</h2>
      <fieldset disabled={busy}>
        <label>Videojuego<select name="gameId" required={isReview} defaultValue={isReview && gameUnavailable ? '' : entry?.gameId ?? ''}>
          <option value="">{isReview ? 'Selecciona un juego' : 'Sin juego asociado'}</option>
          {!isReview && gameUnavailable && <option value={entry.gameId}>Juego #{entry.gameId}</option>}
          {games.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
        </select></label>
        {isReview ? (
          <>
            <div className="rating-picker">
              <span id="rating-label">Calificación (1 a 5 estrellas)</span>
              <div className="rating-options" role="radiogroup" aria-labelledby="rating-label">
                {[1, 2, 3, 4, 5].map((value) => (
                  <label key={value} className={value <= rating ? 'filled' : ''}>
                    <input type="radio" name="rating" value={value} checked={rating === value}
                      onChange={() => setRating(value)} aria-label={`${value} de 5 estrellas`} required />
                    <span aria-hidden="true">{value <= rating ? '★' : '☆'}</span>
                  </label>
                ))}
              </div>
              <span className="rating">{rating} de 5</span>
            </div>
            <label className="full-width">Reseña<textarea name="comment" required rows="4" defaultValue={entry?.comment} /></label>
          </>
        ) : (
          <>
            <label>Tipo de actividad<input name="action" required defaultValue={entry?.action} /></label>
            <label className="full-width">Descripción<textarea name="description" required rows="4" defaultValue={entry?.description} /></label>
          </>
        )}
      </fieldset>
      {isReview && !games.length && <p>Primero <a href="#biblioteca/nuevo">registra un videojuego</a>.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button className="button primary" disabled={busy || (isReview && !games.length)}>{busy ? 'Guardando…' : 'Guardar'}</button>
        <button className="button" type="button" disabled={busy} onClick={onClose}>Cancelar</button>
      </div>
    </form>
  );
}

export function DocumentSection({ resource, games }) {
  const { data, error, reload } = useRead(resource);
  const [form, setForm] = useState(null);
  const isReview = resource === 'reviews';

  if (form) return (
    <DocumentForm key={form._id ?? 'new'} resource={resource} entry={form._id ? form : undefined} games={games}
      onClose={() => setForm(null)} onSaved={() => { setForm(null); reload(); }} />
  );
  return (
    <section className="surface">
      <div className="section-head">
        <h2>MongoDB Atlas</h2>
        {data?.length > 0 && <button className="button primary" onClick={() => setForm({})}>{isReview ? 'Nueva reseña' : 'Registrar actividad'}</button>}
      </div>
      {data?.length === 0 ? <EmptyState icon={isReview ? 'reviews' : 'history'}
        title={isReview ? 'Todavía no hay reseñas' : 'Todavía no hay actividad registrada'}
        action={<button className="button primary" onClick={() => setForm({})}>{isReview ? 'Escribir mi primera reseña' : 'Registrar actividad'}</button>} />
        : data ? <DocumentList resource={resource} entries={data} games={games} onEdit={setForm} onDeleted={reload} /> : <ReadStatus error={error} reload={reload} />}
    </section>
  );
}
